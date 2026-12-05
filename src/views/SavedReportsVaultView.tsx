import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileSpreadsheet,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  deleteSavedWorkbook,
  downloadSavedWorkbook,
  duplicateSavedWorkbook,
  fetchSavedReportsList,
  restoreTrashedWorkbook,
  uploadXlsxReport,
} from '../api/savedReports';
import { ShareWorkbookModal } from '../components/ShareWorkbookModal';
import { VersionAuditDrawer } from '../components/VersionAuditDrawer';
import type { HubMetaResponse, SavedReportDetail, SavedReportSummary } from '../types/reports';

const DOMAIN_OPTIONS = [
  { value: '', label: 'All Report Domains' },
  { value: 'dynamic_work', label: 'Work, Tasks & Quality' },
  { value: 'attendance', label: 'Check-In / Out Attendance' },
  { value: 'hrms_attendance_suite', label: 'Leave / CR / OD / Penalty' },
  { value: 'timesheet', label: 'Timesheet & Defaulters' },
  { value: 'pipeline_release', label: 'Pipeline & Env' },
  { value: 'bug_movement', label: 'Bug Push Audit' },
  { value: 'employee_360', label: 'Employee 360°' },
  { value: 'sprint_story', label: 'Sprint & Story' },
  { value: 'custom', label: 'Uploaded .xlsx' },
];

export const SavedReportsVaultView: React.FC<{
  meta: HubMetaResponse | null;
  onOpenWorkbook: (wb: SavedReportDetail | SavedReportSummary) => void;
}> = ({ meta, onOpenWorkbook }) => {
  const [scope, setScope] = useState<'all' | 'mine' | 'shared' | 'trash'>('all');
  const [searchQ, setSearchQ] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [items, setItems] = useState<SavedReportSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [shareTarget, setShareTarget] = useState<SavedReportSummary | null>(null);
  const [historyTarget, setHistoryTarget] = useState<SavedReportSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadList = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchSavedReportsList({
        scope,
        q: searchQ.trim() || undefined,
        report_domain: domainFilter || undefined,
        org_id: orgFilter || undefined,
        limit: 50,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load S3 Saved Reports Vault.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, [scope, domainFilter, orgFilter]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const res = await uploadXlsxReport(file, undefined, 3, orgFilter || undefined);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onOpenWorkbook(res.workbook);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload .xlsx file to S3.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (item: SavedReportSummary) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      await downloadSavedWorkbook(item.id, item.file_name);
    } catch (err: any) {
      setErrorMsg(err?.message || 'S3 download failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (item: SavedReportSummary) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await duplicateSavedWorkbook(item.id);
      onOpenWorkbook(res.workbook);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not duplicate report.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: SavedReportSummary) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      await deleteSavedWorkbook(item.id);
      await loadList();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not move report to Trash.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreTrash = async (item: SavedReportSummary) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      await restoreTrashedWorkbook(item.id);
      await loadList();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not restore report.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Scope Switcher + Upload */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Accessible Reports' },
            { id: 'mine', label: 'My S3 Exports' },
            { id: 'shared', label: 'Shared & Other Employees' },
            { id: 'trash', label: 'Trash' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setScope(t.id as typeof scope)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                scope === t.id
                  ? 'bg-navy-800 text-white border-navy-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition shadow-sm"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading .xlsx to S3...' : 'Upload .xlsx to Sheet'}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadList();
        }}
        className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-end gap-3 text-xs"
      >
        <div className="flex-1 min-w-[200px]">
          <label className="block font-semibold text-slate-600 mb-1">Search Saved S3 Reports</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search title, query, filename, or employee name..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Report Domain</label>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[170px]"
          >
            {DOMAIN_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Client Site / Org</label>
          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px]"
          >
            <option value="">All Orgs</option>
            {meta?.orgs?.map((o) => (
              <option key={o.id} value={o.id}>{o.name} ({o.code})</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh ({total})
        </button>
      </form>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-lg px-4 py-2.5 text-xs">
          {errorMsg}
        </div>
      )}

      {/* Saved Reports Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Report Sheet</th>
                <th className="px-3 py-3">Domain / Org</th>
                <th className="px-3 py-3">Generated By</th>
                <th className="px-3 py-3">Last Updated</th>
                <th className="px-3 py-3 text-center">Version &amp; Rows</th>
                <th className="px-3 py-3 text-center">Access</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    {loading
                      ? 'Loading saved S3 reports from DO Vault...'
                      : 'No saved reports here yet. Run any report and click "Save to S3 & Sheet", or upload an .xlsx file above.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => scope !== 'trash' && onOpenWorkbook(item)}
                        className="text-left group"
                      >
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-bold text-slate-900 group-hover:text-navy-800 group-hover:underline">
                            {item.title}
                          </span>
                          {item.is_locked && (
                            <span title="Locked by Owner">
                              <Lock className="w-3.5 h-3.5 text-amber-600" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate max-w-[300px]">
                          {item.file_name} · {Math.max(1, Math.round(item.file_size_bytes / 1024))} KB
                        </div>
                      </button>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {item.report_domain.replace(/_/g, ' ')}
                        </span>
                        {item.org_name && (
                          <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-semibold text-[11px]">
                            {item.org_name}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-800">{item.created_by_name}</div>
                      {item.created_by_code && (
                        <div className="font-mono text-[10px] text-slate-500">{item.created_by_code}</div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-slate-600">
                      <div>{item.updated_date || item.created_date || '-'}</div>
                      <div className="text-[10px] text-slate-400">by {item.updated_by_name}</div>
                    </td>

                    <td className="px-3 py-3 text-center font-mono">
                      <div className="inline-flex items-center gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-navy-800/10 text-navy-900 font-bold">
                          v{item.current_version}
                        </span>
                        {item.has_unsaved_s3_changes && (
                          <span
                            title={`S3 snapshot at v${item.latest_s3_version}; newer edits live in sheet`}
                            className="w-2 h-2 rounded-full bg-amber-500"
                          />
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {item.sheet_count} tab{item.sheet_count > 1 ? 's' : ''} · {item.row_count} rows
                      </div>
                    </td>

                    <td className="px-3 py-3 text-center">
                      <div className="inline-flex flex-col items-center gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            item.permission >= 4
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : item.permission >= 3
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {item.permission_label}
                        </span>
                        {item.active_collaborators > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                            <Users className="w-3 h-3" />
                            {item.active_collaborators} live
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {scope !== 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenWorkbook(item)}
                              className="px-2.5 py-1 rounded bg-navy-800 hover:bg-navy-900 text-white font-semibold"
                            >
                              Open Sheet
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDownload(item)}
                              title="Download .xlsx from S3"
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareTarget(item)}
                              title="Share & Permissions"
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryTarget(item)}
                              title="S3 Versions & Cell Audit"
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleDuplicate(item)}
                              title="Make My Copy"
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {item.permission >= 4 && (
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleDelete(item)}
                                title="Move to Trash"
                                className="p-1.5 rounded border border-rose-200 hover:bg-rose-50 text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        ) : (
                          item.permission >= 4 && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleRestoreTrash(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Restore
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {shareTarget && (
        <ShareWorkbookModal
          workbook={shareTarget}
          onClose={() => setShareTarget(null)}
          onVisibilityUpdated={() => loadList()}
        />
      )}

      {historyTarget && (
        <VersionAuditDrawer
          workbook={historyTarget}
          onClose={() => setHistoryTarget(null)}
          onRestored={(updatedWb) => onOpenWorkbook(updatedWb)}
        />
      )}
    </div>
  );
};
