import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  History,
  Mail,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  downloadGuestWorkbook,
  downloadSavedWorkbook,
  fetchGuestAudit,
  fetchGuestVersions,
  fetchWorkbookAudit,
  fetchWorkbookVersions,
  restoreWorkbookVersion,
} from '../api/savedReports';
import type {
  GuestCollaboratorContext,
  SavedReportAuditItem,
  SavedReportDetail,
  SavedReportSummary,
  SavedReportVersionItem,
} from '../types/reports';

export interface LocalCellEditRecord {
  id: string;
  version: number;
  sheet_id: string;
  sheet_name: string;
  cell_ref: string;
  old_value: string | null;
  new_value: string | null;
  op_type: string;
  actor_name: string;
  created_date: string;
}

type NormalizedEditEntry = {
  key: string;
  version: number;
  sheet_id: string;
  sheet_name: string;
  op_type: string;
  cell_ref: string;
  old_value: string | null;
  new_value: string | null;
  actor_name: string;
  actor_code?: string;
  actor_email?: string | null;
  sender_email?: string | null;
  receiver_email?: string | null;
  created_date: string;
  isLocalOnly?: boolean;
};

interface CellHistoryGroup {
  groupKey: string;
  sheetId: string;
  sheetName: string;
  cellRef: string;
  latestValue: string | null;
  latestActor: string;
  latestDate: string;
  latestVersion: number;
  edits: NormalizedEditEntry[];
}

export const VersionAuditDrawer: React.FC<{
  workbook: SavedReportSummary;
  guestContext?: GuestCollaboratorContext | null;
  initialTab?: 'versions' | 'cell_history' | 'audit';
  initialCellFilter?: { sheetName?: string; cellRef?: string } | null;
  recentLocalEdits?: LocalCellEditRecord[];
  onJumpToCell?: (sheetId: string, cellRef: string) => void;
  onClose: () => void;
  onRestored?: (nextWorkbook: SavedReportDetail) => void;
}> = ({
  workbook,
  guestContext,
  initialTab = 'versions',
  initialCellFilter = null,
  recentLocalEdits = [],
  onJumpToCell,
  onClose,
  onRestored,
}) => {
  const [tab, setTab] = useState<'versions' | 'cell_history' | 'audit'>(initialTab);
  const [auditFilter, setAuditFilter] = useState<'all' | 'shares' | 'edits'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [cellSearch, setCellSearch] = useState('');
  const [selectedCellFilter, setSelectedCellFilter] = useState<{ sheetName?: string; cellRef?: string } | null>(
    initialCellFilter,
  );
  const [expandedVersionIds, setExpandedVersionIds] = useState<Record<number, boolean>>({});
  const [versions, setVersions] = useState<SavedReportVersionItem[]>([]);
  const [auditItems, setAuditItems] = useState<SavedReportAuditItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyVer, setBusyVer] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canRestore = !guestContext && workbook.permission >= 3 && (!workbook.is_locked || workbook.permission >= 4);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSelectedCellFilter(initialCellFilter);
  }, [initialCellFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const [vRes, aRes] = guestContext
          ? await Promise.all([
              fetchGuestVersions(workbook.share_uid, guestContext.access_token),
              fetchGuestAudit(workbook.share_uid, guestContext.access_token),
            ])
          : await Promise.all([fetchWorkbookVersions(workbook.id), fetchWorkbookAudit(workbook.id)]);
        if (!active) return;
        const fetchedVersions = vRes.versions || [];
        setVersions(fetchedVersions);
        setAuditItems(aRes.audit_items || []);
        if (fetchedVersions.length > 0) {
          setExpandedVersionIds((prev) =>
            Object.keys(prev).length > 0 ? prev : { [fetchedVersions[0].version_no]: true },
          );
        }
      } catch (err: any) {
        if (active) setError(err?.message || 'Failed to load version & edit history.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [workbook.id, workbook.share_uid, workbook.current_version, workbook.latest_s3_version, guestContext]);

  const mergedEntries = useMemo<NormalizedEditEntry[]>(() => {
    const serverEntries: NormalizedEditEntry[] = auditItems.map((a) => ({
      key: `srv_${a.id}`,
      version: Number(a.version || 0),
      sheet_id: String(a.sheet_id || ''),
      sheet_name: String(a.sheet_name || a.sheet_id || 'Sheet'),
      op_type: String(a.op_type || 'cell_update'),
      cell_ref: String(a.cell_ref || '-'),
      old_value: a.old_value ?? null,
      new_value: a.new_value ?? null,
      actor_name: a.actor_name || 'User',
      actor_code: a.actor_code || '',
      actor_email: a.actor_email ?? null,
      sender_email: a.sender_email ?? null,
      receiver_email: a.receiver_email ?? null,
      created_date: a.created_date || '',
      isLocalOnly: false,
    }));

    const dedupSig = new Set(
      serverEntries.map(
        (e) =>
          `${e.sheet_id}|${e.cell_ref}|${e.old_value ?? ''}|${e.new_value ?? ''}|${e.version}`,
      ),
    );

    const extraLocals: NormalizedEditEntry[] = [];
    for (const loc of recentLocalEdits) {
      const sig = `${loc.sheet_id}|${loc.cell_ref}|${loc.old_value ?? ''}|${loc.new_value ?? ''}|${loc.version}`;
      const prevVerSig = `${loc.sheet_id}|${loc.cell_ref}|${loc.old_value ?? ''}|${loc.new_value ?? ''}|${Math.max(0, loc.version - 1)}`;
      if (dedupSig.has(sig) || dedupSig.has(prevVerSig)) continue;
      dedupSig.add(sig);
      extraLocals.push({
        key: `loc_${loc.id}`,
        version: Number(loc.version || workbook.current_version),
        sheet_id: loc.sheet_id,
        sheet_name: loc.sheet_name || loc.sheet_id,
        op_type: loc.op_type || 'cell_update',
        cell_ref: loc.cell_ref,
        old_value: loc.old_value ?? null,
        new_value: loc.new_value ?? null,
        actor_name: loc.actor_name || 'You',
        created_date: loc.created_date,
        isLocalOnly: true,
      });
    }

    return [...extraLocals, ...serverEntries];
  }, [auditItems, recentLocalEdits, workbook.current_version]);

  const cellEditEntries = useMemo(() => {
    return mergedEntries.filter(
      (e) =>
        !e.op_type.startsWith('share_') &&
        e.op_type !== 'version_restore' &&
        e.cell_ref &&
        e.cell_ref !== '-',
    );
  }, [mergedEntries]);

  const versionEditsMap = useMemo(() => {
    const sortedAsc = [...versions].sort((a, b) => a.version_no - b.version_no);
    const byVersionNo = new Map<number, NormalizedEditEntry[]>();
    for (const v of sortedAsc) {
      byVersionNo.set(v.version_no, []);
    }

    const latestVersionNo = sortedAsc.length > 0 ? sortedAsc[sortedAsc.length - 1].version_no : 0;
    const liveUnsaved: NormalizedEditEntry[] = [];

    for (const edit of cellEditEntries) {
      if (edit.version > latestVersionNo) {
        liveUnsaved.push(edit);
        continue;
      }
      let matchedVer: number | null = null;
      for (let i = 0; i < sortedAsc.length; i += 1) {
        const curNo = sortedAsc[i].version_no;
        const prevNo = i > 0 ? sortedAsc[i - 1].version_no : -1;
        if (edit.version === curNo || (edit.version > prevNo && edit.version <= curNo)) {
          matchedVer = curNo;
          break;
        }
      }
      if (matchedVer !== null) {
        byVersionNo.get(matchedVer)?.push(edit);
      }
    }

    return { liveUnsaved, byVersionNo, latestVersionNo };
  }, [versions, cellEditEntries]);

  const cellHistoryGroups = useMemo<CellHistoryGroup[]>(() => {
    const groups = new Map<string, CellHistoryGroup>();
    for (const e of cellEditEntries) {
      const sheetName = e.sheet_name || e.sheet_id || 'Sheet';
      const refUpper = e.cell_ref.toUpperCase();
      const groupKey = `${sheetName}::${refUpper}`;
      const existing = groups.get(groupKey);
      if (!existing) {
        groups.set(groupKey, {
          groupKey,
          sheetId: e.sheet_id,
          sheetName,
          cellRef: refUpper,
          latestValue: e.new_value,
          latestActor: e.actor_name,
          latestDate: e.created_date,
          latestVersion: e.version,
          edits: [e],
        });
      } else {
        existing.edits.push(e);
      }
    }
    return Array.from(groups.values());
  }, [cellEditEntries]);

  const filteredCellGroups = useMemo(() => {
    const q = cellSearch.trim().toLowerCase();
    return cellHistoryGroups.filter((g) => {
      if (selectedCellFilter?.cellRef) {
        const targetRef = selectedCellFilter.cellRef.trim().toUpperCase();
        if (g.cellRef !== targetRef) return false;
        if (
          selectedCellFilter.sheetName &&
          g.sheetName.toLowerCase() !== selectedCellFilter.sheetName.toLowerCase()
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        g.cellRef.toLowerCase().includes(q) ||
        g.sheetName.toLowerCase().includes(q) ||
        g.edits.some(
          (ed) =>
            (ed.old_value || '').toLowerCase().includes(q) ||
            (ed.new_value || '').toLowerCase().includes(q) ||
            ed.actor_name.toLowerCase().includes(q),
        )
      );
    });
  }, [cellHistoryGroups, cellSearch, selectedCellFilter]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return mergedEntries.filter((a) => {
      const isShareOp = a.op_type.startsWith('share_');
      if (auditFilter === 'shares' && !isShareOp) return false;
      if (auditFilter === 'edits' && isShareOp) return false;
      if (!q) return true;
      return (
        a.cell_ref.toLowerCase().includes(q) ||
        a.sheet_name.toLowerCase().includes(q) ||
        (a.old_value || '').toLowerCase().includes(q) ||
        (a.new_value || '').toLowerCase().includes(q) ||
        a.actor_name.toLowerCase().includes(q) ||
        (a.receiver_email || '').toLowerCase().includes(q)
      );
    });
  }, [mergedEntries, auditFilter, auditSearch]);

  const handleRestore = async (versionNo: number) => {
    setBusyVer(versionNo);
    setError(null);
    try {
      const res = await restoreWorkbookVersion(workbook.id, versionNo);
      onRestored?.(res.workbook);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to restore version.');
    } finally {
      setBusyVer(null);
    }
  };

  const handleDownloadVer = async (v: SavedReportVersionItem) => {
    if (guestContext) {
      await downloadGuestWorkbook(workbook.share_uid, guestContext.access_token, v.file_name, v.version_no);
    } else {
      await downloadSavedWorkbook(workbook.id, v.file_name, v.version_no);
    }
  };

  const toggleVersionExpand = (verNo: number) => {
    setExpandedVersionIds((prev) => ({ ...prev, [verNo]: !prev[verNo] }));
  };

  const renderCellRefBadge = (sheetId: string, sheetName: string, cellRef: string) => {
    const clickable = Boolean(onJumpToCell && cellRef && cellRef !== '-');
    return (
      <button
        type="button"
        disabled={!clickable}
        onClick={() => clickable && onJumpToCell?.(sheetId, cellRef)}
        title={clickable ? `Jump to ${sheetName}!${cellRef}` : undefined}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-[10px] ${
          clickable
            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100 cursor-pointer'
            : 'bg-slate-100 text-navy-800'
        }`}
      >
        {clickable && <MapPin className="w-2.5 h-2.5 text-emerald-700" />}
        {sheetName} ! {cellRef}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg h-full shadow-2xl border-l border-slate-200 flex flex-col text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-navy-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 text-sky-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold">Versions, Cell Changes &amp; Edit History</h3>
              <p className="text-[11px] text-slate-300 truncate max-w-[330px]">{workbook.title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setTab('versions')}
            className={`flex-1 py-2.5 font-semibold border-b-2 text-[11px] ${
              tab === 'versions' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
            }`}
          >
            Versions &amp; Changes ({versions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cell_history')}
            className={`flex-1 py-2.5 font-semibold border-b-2 text-[11px] ${
              tab === 'cell_history' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
            }`}
          >
            Cell History ({cellHistoryGroups.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`flex-1 py-2.5 font-semibold border-b-2 text-[11px] ${
              tab === 'audit' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
            }`}
          >
            Audit &amp; Share ({mergedEntries.length})
          </button>
        </div>

        {tab === 'cell_history' && (
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={cellSearch}
                onChange={(e) => setCellSearch(e.target.value)}
                placeholder="Search cell (e.g. C6), sheet, value, or editor..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 text-[11px]"
              />
            </div>
            {selectedCellFilter?.cellRef && (
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                <span>
                  Cell filter:{' '}
                  <strong>
                    {selectedCellFilter.sheetName ? `${selectedCellFilter.sheetName} ! ` : ''}
                    {selectedCellFilter.cellRef}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCellFilter(null)}
                  className="font-semibold text-emerald-800 hover:underline"
                >
                  Show All Cells
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'audit' && (
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 space-y-2">
            <div className="flex gap-1.5">
              {[
                { id: 'all', label: 'All Activity' },
                { id: 'edits', label: 'Cell Edits' },
                { id: 'shares', label: 'Share Mail Audit' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAuditFilter(f.id as typeof auditFilter)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                    auditFilter === f.id
                      ? 'bg-navy-800 text-white border-navy-800'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter audit log by cell, sheet, value, or person..."
                className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 text-[11px]"
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {error && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-slate-400 py-8 text-center">Loading version &amp; cell history from Wisefin Vault...</div>
          ) : tab === 'versions' ? (
            <>
              {versionEditsMap.liveUnsaved.length > 0 && (
                <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Latest Live Cell Changes (v{workbook.current_version})
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-semibold">
                      {versionEditsMap.liveUnsaved.length} edit{versionEditsMap.liveUnsaved.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {versionEditsMap.liveUnsaved.map((ch) => (
                      <div key={ch.key} className="p-2 rounded bg-white border border-emerald-200 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          {renderCellRefBadge(ch.sheet_id, ch.sheet_name, ch.cell_ref)}
                          <span className="text-[10px] text-slate-500">
                            {ch.actor_name} · {ch.created_date || 'Just now'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono break-all">
                          <span className="text-rose-600 line-through mr-2">{ch.old_value ?? '∅'}</span>
                          <span className="text-emerald-700 font-semibold">→ {ch.new_value ?? '∅'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {versions.length === 0 ? (
                <div className="text-slate-400 py-8 text-center">No S3 snapshots recorded yet.</div>
              ) : (
                versions.map((v) => {
                  const verEdits = versionEditsMap.byVersionNo.get(v.version_no) || [];
                  const isExpanded = Boolean(expandedVersionIds[v.version_no]);
                  return (
                    <div key={v.id} className="p-3 rounded-lg border border-slate-200 space-y-2 hover:bg-slate-50/60">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-navy-800">v{v.version_no}</span>
                        <span className="text-[11px] text-slate-500">{v.created_date || '-'}</span>
                      </div>
                      <div className="text-slate-700 font-medium">{v.change_summary}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          By {v.created_by_name} {v.created_by_code ? `(${v.created_by_code})` : ''}
                        </span>
                        <span>{Math.max(1, Math.round(v.file_size_bytes / 1024))} KB</span>
                      </div>

                      <div className="pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => toggleVersionExpand(v.version_no)}
                          className="w-full flex items-center justify-between py-1 text-[11px] font-semibold text-navy-800 hover:text-emerald-700"
                        >
                          <span className="inline-flex items-center gap-1">
                            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            Cell Changes ({verEdits.length})
                          </span>
                          {verEdits.length > 0 && (
                            <span className="text-[10px] font-normal text-slate-500">
                              {isExpanded ? 'Hide changes' : 'Show changes'}
                            </span>
                          )}
                        </button>

                        {isExpanded && (
                          <div className="mt-1.5 space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {verEdits.length === 0 ? (
                              <div className="text-[11px] text-slate-400 py-1.5 px-2 bg-slate-50 rounded">
                                Initial snapshot or no granular cell diffs recorded for v{v.version_no}.
                              </div>
                            ) : (
                              verEdits.map((ch) => (
                                <div key={ch.key} className="p-2 rounded bg-slate-50 border border-slate-200 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    {renderCellRefBadge(ch.sheet_id, ch.sheet_name, ch.cell_ref)}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedCellFilter({ sheetName: ch.sheet_name, cellRef: ch.cell_ref });
                                        setTab('cell_history');
                                      }}
                                      className="text-[10px] text-sky-700 hover:underline font-semibold"
                                    >
                                      Full cell history →
                                    </button>
                                  </div>
                                  <div className="text-[11px] font-mono break-all">
                                    <span className="text-rose-600 line-through mr-2">{ch.old_value ?? '∅'}</span>
                                    <span className="text-emerald-700 font-semibold">→ {ch.new_value ?? '∅'}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {ch.actor_name} · v{ch.version} · {ch.created_date}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadVer(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
                        >
                          <Download className="w-3 h-3" />
                          Download v{v.version_no}
                        </button>
                        {canRestore && v.version_no !== workbook.current_version && (
                          <button
                            type="button"
                            disabled={busyVer !== null}
                            onClick={() => handleRestore(v.version_no)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-navy-800 hover:bg-navy-900 disabled:opacity-40 text-white font-semibold"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {busyVer === v.version_no ? 'Restoring...' : 'Restore'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </>
          ) : tab === 'cell_history' ? (
            filteredCellGroups.length === 0 ? (
              <div className="text-center py-8 space-y-2.5">
                <div className="text-slate-500">
                  {selectedCellFilter?.cellRef
                    ? `No edit history recorded for ${selectedCellFilter.sheetName ? `${selectedCellFilter.sheetName} ! ` : ''}${selectedCellFilter.cellRef} yet.`
                    : 'No individual cell edits recorded yet. Edits appear here automatically as cells change.'}
                </div>
                {selectedCellFilter?.cellRef && (
                  <button
                    type="button"
                    onClick={() => setSelectedCellFilter(null)}
                    className="px-3 py-1.5 rounded-md bg-emerald-700 text-white font-semibold text-[11px] hover:bg-emerald-800"
                  >
                    Show All Edited Cells ({cellHistoryGroups.length})
                  </button>
                )}
              </div>
            ) : (
              filteredCellGroups.map((group) => (
                <div key={group.groupKey} className="rounded-lg border border-slate-200 overflow-hidden bg-white">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {renderCellRefBadge(group.sheetId, group.sheetName, group.cellRef)}
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[10px] font-semibold">
                        {group.edits.length} edit{group.edits.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    {onJumpToCell && (
                      <button
                        type="button"
                        onClick={() => onJumpToCell(group.sheetId, group.cellRef)}
                        className="text-[10px] font-semibold text-emerald-700 hover:underline shrink-0"
                      >
                        Go to Cell
                      </button>
                    )}
                  </div>

                  <div className="px-3 py-1.5 bg-emerald-50/40 border-b border-slate-100 text-[11px] flex items-center justify-between gap-2">
                    <span className="text-slate-600">
                      Latest value: <strong className="font-mono text-slate-900">{group.latestValue ?? '∅'}</strong>
                    </span>
                    <span className="text-[10px] text-slate-500">v{group.latestVersion}</span>
                  </div>

                  <div className="p-2.5 space-y-2 border-l-2 border-emerald-200 ml-3 my-1">
                    {group.edits.map((ed) => (
                      <div key={ed.key} className="relative pl-2 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-semibold text-slate-800">
                            {ed.actor_name} {ed.actor_code ? `(${ed.actor_code})` : ''}
                          </span>
                          <span className="font-mono text-slate-500">
                            v{ed.version} · {ed.created_date || 'Just now'}
                          </span>
                        </div>
                        <div className="text-[11px] bg-slate-50 px-2 py-1 rounded font-mono break-all">
                          <span className="text-rose-600 line-through mr-2">{ed.old_value ?? '∅'}</span>
                          <span className="text-emerald-700 font-semibold">→ {ed.new_value ?? '∅'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )
          ) : filteredAudit.length === 0 ? (
            <div className="text-slate-400 py-8 text-center">No matching audit entries recorded yet.</div>
          ) : (
            filteredAudit.map((a) => {
              const isShare = a.op_type.startsWith('share_');
              return (
                <div key={a.key} className="p-2.5 rounded-lg border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 truncate">
                      {a.actor_name} {a.actor_code ? `(${a.actor_code})` : a.actor_email ? `(${a.actor_email})` : ''}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">
                      v{a.version} · {a.created_date}
                    </span>
                  </div>
                  {isShare ? (
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-semibold">
                        <Mail className="w-2.5 h-2.5" />
                        {a.op_type.replace('_', ' ')}
                      </div>
                      <div className="text-[11px] bg-slate-50 px-2 py-1.5 rounded font-mono space-y-0.5">
                        <div>
                          <span className="text-slate-500">Sender: </span>
                          <span className="text-slate-800 font-semibold">{a.sender_email || a.actor_name}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">Receiver: </span>
                          <span className="text-emerald-700 font-semibold">{a.receiver_email || '-'}</span>
                        </div>
                        <div className="text-slate-600">{a.new_value}</div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          {renderCellRefBadge(a.sheet_id, a.sheet_name, a.cell_ref)}
                          <span className="text-slate-500">{a.op_type}</span>
                        </div>
                        {a.cell_ref !== '-' && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCellFilter({ sheetName: a.sheet_name, cellRef: a.cell_ref });
                              setTab('cell_history');
                            }}
                            className="text-[10px] font-semibold text-sky-700 hover:underline"
                          >
                            Cell history
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] bg-slate-50 px-2 py-1 rounded font-mono break-all">
                        <span className="text-rose-600 line-through mr-2">{a.old_value ?? '∅'}</span>
                        <span className="text-emerald-700 font-semibold">→ {a.new_value ?? '∅'}</span>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
