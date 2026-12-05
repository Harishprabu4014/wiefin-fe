import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Workbook, type WorkbookInstance } from '@fortune-sheet/react';
import type { Op, Range, SingleRange } from '@fortune-sheet/core';
import '@fortune-sheet/react/dist/index.css';
import {
  AlertTriangle,
  ArrowDownAZ,
  ArrowLeft,
  ArrowUpZA,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Copy,
  Download,
  Filter,
  FilterX,
  History,
  Keyboard,
  Lock,
  Redo2,
  RefreshCw,
  Save,
  Search,
  Share2,
  Trash2,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import {
  deleteSavedWorkbook,
  downloadGuestWorkbook,
  downloadSavedWorkbook,
  duplicateSavedWorkbook,
  fetchGuestAudit,
  fetchGuestWorkbook,
  fetchSavedWorkbook,
  fetchWorkbookAudit,
  publishGuestS3Version,
  publishS3Version,
  saveGuestWorkbookOps,
  saveWorkbookOps,
  syncGuestWorkbook,
  syncSavedWorkbook,
  updateSavedWorkbookMeta,
} from '../api/savedReports';
import { ColumnFilterPopover } from '../components/ColumnFilterPopover';
import { ShareWorkbookModal } from '../components/ShareWorkbookModal';
import { SheetFindReplaceModal } from '../components/SheetFindReplaceModal';
import { SheetShortcutsModal } from '../components/SheetShortcutsModal';
import { VersionAuditDrawer, type LocalCellEditRecord } from '../components/VersionAuditDrawer';
import type {
  GuestCollaboratorContext,
  SavedReportAuditItem,
  SavedReportDetail,
  SavedReportPresenceItem,
} from '../types/reports';
import {
  buildDeduplicatedMatrix,
  buildSortedRangeMatrix,
  buildTrimmedMatrix,
  cellRefToCoords,
  colIndexToLetter,
  compactSheetsForTransport,
  computeHiddenRowsForFilters,
  computeSelectionStats,
  detectTableFilterRange,
  diffCompactSheetsDetailed,
  diffCompactSheetsToOps,
  findMatchesInSheet,
  formatRangeLabel,
  getColumnUniqueValues,
  getPopulatedBounds,
  getSheetCellDisplay,
  resolveCellCoordsFromPoint,
  type ColumnFilterRule,
  type CompactSheet,
  type DetailedCellChange,
  type FindMatch,
  type SheetSelectionBox,
  type TableFilterRange,
} from '../utils/sheetEngine';

type MenuKey = 'file' | 'edit' | 'view' | 'insert' | 'format' | 'data' | 'help';

interface CellHoverEditEntry {
  key: string;
  version: number;
  sheetId: string;
  sheetName: string;
  cellRef: string;
  opType: string;
  oldValue: string | null;
  newValue: string | null;
  actorName: string;
  actorCode?: string;
  createdDate: string;
}

export const SpreadsheetWorkspaceView: React.FC<{
  initialWorkbook: SavedReportDetail;
  guestContext?: GuestCollaboratorContext | null;
  onBack?: () => void;
  onOpenDifferentWorkbook?: (nextWb: SavedReportDetail) => void;
}> = ({ initialWorkbook, guestContext, onBack, onOpenDifferentWorkbook }) => {
  const [wbMeta, setWbMeta] = useState<SavedReportDetail>(initialWorkbook);
  const [sheetData, setSheetData] = useState<any[]>(initialWorkbook.sheets || []);
  const [renderKey, setRenderKey] = useState<number>(1);
  const [presences, setPresences] = useState<SavedReportPresenceItem[]>(initialWorkbook.presences || []);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(initialWorkbook.title);
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Google Sheets UI state
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const [showToolbar, setShowToolbar] = useState(true);
  const [showFormulaBar, setShowFormulaBar] = useState(true);
  const [showShareModal, setShowShareModal] = useState(false);
  const [historyDrawerState, setHistoryDrawerState] = useState<{
    open: boolean;
    tab: 'versions' | 'cell_history' | 'audit';
    cellFilter?: { sheetName?: string; cellRef?: string } | null;
  }>({ open: false, tab: 'versions', cellFilter: null });
  const [historyCounts, setHistoryCounts] = useState<{ undo: number; redo: number }>({ undo: 0, redo: 0 });
  const [sessionCellEdits, setSessionCellEdits] = useState<LocalCellEditRecord[]>([]);
  const [serverAuditItems, setServerAuditItems] = useState<SavedReportAuditItem[]>([]);
  const [hoverHistoryCard, setHoverHistoryCard] = useState<{
    sheetId: string;
    sheetName: string;
    cellRef: string;
    edits: CellHoverEditEntry[];
    activeIndex: number;
    left: number;
    top: number;
  } | null>(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);

  // Filter & Sort state
  const [filterRange, setFilterRange] = useState<TableFilterRange | null>(null);
  const [columnFilterRules, setColumnFilterRules] = useState<Record<number, ColumnFilterRule>>({});
  const [filterPopoverCol, setFilterPopoverCol] = useState<number | null>(null);
  const [hiddenRowCount, setHiddenRowCount] = useState<number>(0);

  // Find & Replace state
  const [findModalState, setFindModalState] = useState<{ open: boolean; replaceMode: boolean }>({
    open: false,
    replaceMode: false,
  });
  const [findMatches, setFindMatches] = useState<FindMatch[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState<number>(0);

  // Live selection & status bar stats
  const [selectionBox, setSelectionBox] = useState<SheetSelectionBox>({
    row: [0, 0],
    column: [0, 0],
    row_focus: 0,
    column_focus: 0,
  });

  const wbRef = useRef<WorkbookInstance | null>(null);
  const sheetContainerRef = useRef<HTMLDivElement | null>(null);
  const menuBarRef = useRef<HTMLDivElement | null>(null);
  const versionRef = useRef<number>(initialWorkbook.current_version);
  const activeSheetIdRef = useRef<string>(initialWorkbook.sheets?.[0]?.id || 'sheet_1');
  const activeCellRef = useRef<string>('A1');
  const selectionRef = useRef<SheetSelectionBox>({ row: [0, 0], column: [0, 0], row_focus: 0, column_focus: 0 });
  const suppressChangeUntilRef = useRef<number>(Date.now() + 900);
  const expandingFilterRef = useRef<boolean>(false);
  const lastSavedCompactRef = useRef<CompactSheet[]>(compactSheetsForTransport(initialWorkbook.sheets || []));
  const lastObservedCompactRef = useRef<CompactSheet[]>(compactSheetsForTransport(initialWorkbook.sheets || []));
  const undoStackRef = useRef<Array<{ label: string; changes: DetailedCellChange[] }>>([]);
  const redoStackRef = useRef<Array<{ label: string; changes: DetailedCellChange[] }>>([]);
  const isReplayingHistoryRef = useRef<boolean>(false);
  const replayReleaseTimerRef = useRef<number | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const hoverHideTimerRef = useRef<number | null>(null);
  const hoverCandidateKeyRef = useRef<string | null>(null);
  const pointerInsideHoverCardRef = useRef<boolean>(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  const canEdit = wbMeta.permission >= 3 && (!wbMeta.is_locked || wbMeta.permission >= 4);
  const canEditRef = useRef<boolean>(canEdit);
  canEditRef.current = canEdit;
  const canRename = canEdit && !guestContext;
  const isOwner = !guestContext && wbMeta.permission >= 4;

  const focusSheetGrid = useCallback(() => {
    window.requestAnimationFrame(() => {
      const input = document.querySelector<HTMLElement>('.luckysheet-cell-input');
      if (input) {
        if (!input.getAttribute('tabindex')) input.setAttribute('tabindex', '-1');
        input.focus({ preventScroll: true });
      } else {
        document.querySelector<HTMLElement>('.fortune-container')?.focus({ preventScroll: true });
      }
    });
  }, []);

  const getActiveSheetSnapshot = useCallback((): any => {
    const all = wbRef.current?.getAllSheets() || sheetData;
    return all.find((s: any) => s?.id === activeSheetIdRef.current) || all[0] || null;
  }, [sheetData]);

  const getActiveSelection = useCallback((): SheetSelectionBox => {
    const live = wbRef.current?.getSelection()?.[0];
    const src = live || selectionRef.current || { row: [0, 0], column: [0, 0] };
    const r0 = Math.min(src.row?.[0] ?? 0, src.row?.[1] ?? 0);
    const r1 = Math.max(src.row?.[0] ?? 0, src.row?.[1] ?? 0);
    const c0 = Math.min(src.column?.[0] ?? 0, src.column?.[1] ?? 0);
    const c1 = Math.max(src.column?.[0] ?? 0, src.column?.[1] ?? 0);
    return {
      row: [r0, r1],
      column: [c0, c1],
      row_focus: (src as any).row_focus ?? r0,
      column_focus: (src as any).column_focus ?? c0,
    };
  }, []);

  // Reset state cleanly if initialWorkbook switches
  useEffect(() => {
    setWbMeta(initialWorkbook);
    setSheetData(initialWorkbook.sheets || []);
    setPresences(initialWorkbook.presences || []);
    setTitleDraft(initialWorkbook.title);
    versionRef.current = initialWorkbook.current_version;
    const initialCompact = compactSheetsForTransport(initialWorkbook.sheets || []);
    lastSavedCompactRef.current = initialCompact;
    lastObservedCompactRef.current = initialCompact;
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryCounts({ undo: 0, redo: 0 });
    setSessionCellEdits([]);
    setServerAuditItems([]);
    setHoverHistoryCard(null);
    suppressChangeUntilRef.current = Date.now() + 900;
    setFilterRange(null);
    setColumnFilterRules({});
    setHiddenRowCount(0);
    setFilterPopoverCol(null);
    setRenderKey((k) => k + 1);
    setSaveState('saved');
    setErrorMsg(null);
  }, [initialWorkbook.id]);

  // Close open dropdown menu on outside click
  useEffect(() => {
    if (!openMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [openMenu]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4000);
  }, []);

  const flushSave = useCallback(
    async (latestSheets?: any[]) => {
      if (!canEdit) return;
      const snapshot = latestSheets || wbRef.current?.getAllSheets();
      if (!snapshot || !snapshot.length) return;

      const compacted = compactSheetsForTransport(snapshot);
      const diff = diffCompactSheetsToOps(lastSavedCompactRef.current, compacted);
      if (!diff.changed) {
        setSaveState('saved');
        return;
      }

      setSaveState('saving');
      setErrorMsg(null);
      try {
        const payload: {
          base_version: number;
          sheets?: any[];
          ops?: any[];
          active_sheet_id?: string;
          active_cell?: string;
        } = {
          base_version: versionRef.current,
          active_sheet_id: activeSheetIdRef.current,
          active_cell: activeCellRef.current,
        };
        if (diff.useOps) {
          payload.ops = diff.ops;
        } else {
          payload.sheets = compacted;
        }
        const res = guestContext
          ? await saveGuestWorkbookOps(wbMeta.share_uid, guestContext.access_token, payload)
          : await saveWorkbookOps(wbMeta.id, payload);
        lastSavedCompactRef.current = compacted;
        versionRef.current = res.current_version;
        setWbMeta((prev) => ({
          ...prev,
          current_version: res.current_version,
          latest_s3_version: res.latest_s3_version,
          has_unsaved_s3_changes: res.has_unsaved_s3_changes,
          updated_date: res.updated_date || prev.updated_date,
        }));
        setSaveState('saved');
        if (res.collisions && res.collisions.length > 0) {
          const c = res.collisions[0];
          showToast(`Notice: ${c.sheet_name}!${c.cell_ref} was also edited by ${c.other_editor}. Latest kept & logged in Audit.`);
        }
      } catch (err: any) {
        setSaveState('error');
        setErrorMsg(err?.message || 'Failed to save spreadsheet changes.');
      }
    },
    [wbMeta.id, wbMeta.share_uid, guestContext, canEdit, showToast],
  );

  const scheduleDebouncedSave = useCallback(
    (nextSheets?: any[]) => {
      if (!canEdit) return;
      setSaveState('dirty');
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        flushSave(nextSheets);
      }, 1100);
    },
    [canEdit, flushSave],
  );

  // Fix FortuneSheet v1.0.4 single-row filter_select bug in real time
  const expandFilterSelectionIfNeeded = useCallback(
    (sheetObj: any, candidateFs: { row?: number[]; column?: number[] } | undefined | null, sheetId?: string) => {
      if (!candidateFs?.row || !wbRef.current) return;
      const r0 = candidateFs.row[0] ?? 0;
      const r1 = candidateFs.row[1] ?? r0;
      const c0 = candidateFs.column?.[0] ?? 0;
      const c1 = candidateFs.column?.[1] ?? c0;

      if (r1 <= r0 && !expandingFilterRef.current) {
        const range = detectTableFilterRange(sheetObj, r0);
        expandingFilterRef.current = true;
        queueMicrotask(() => {
          try {
            wbRef.current?.applyOp([
              {
                op: 'replace',
                id: sheetId || sheetObj?.id || activeSheetIdRef.current,
                path: ['filter_select'],
                value: {
                  row: [range.headerRow, range.endRow],
                  column: [range.startCol, range.endCol],
                },
              },
            ]);
            setFilterRange(range);
          } finally {
            window.setTimeout(() => {
              expandingFilterRef.current = false;
            }, 50);
          }
        });
      } else if (r1 > r0) {
        setFilterRange({
          headerRow: r0,
          endRow: r1,
          startCol: c0,
          endCol: c1,
        });
      }
    },
    [],
  );

  const handleWorkbookOp = useCallback(
    (ops: Op[]) => {
      if (!ops || ops.length === 0) return;
      const fsOp = ops.find((o) => o.path?.[0] === 'filter_select');
      if (fsOp) {
        if (!fsOp.value) {
          setFilterRange(null);
          setColumnFilterRules({});
          setHiddenRowCount(0);
          return;
        }
        const activeSheet = getActiveSheetSnapshot();
        expandFilterSelectionIfNeeded(activeSheet, fsOp.value, fsOp.id);
      }
    },
    [getActiveSheetSnapshot, expandFilterSelectionIfNeeded],
  );

  const handleWorkbookChange = useCallback(
    (nextSheets: any[]) => {
      const cur = nextSheets.find((s: any) => s?.id === activeSheetIdRef.current) || nextSheets[0];
      if (cur?.filter_select?.row && cur.filter_select.row[1] <= cur.filter_select.row[0]) {
        expandFilterSelectionIfNeeded(cur, cur.filter_select, cur.id);
      }
      if (cur) {
        const nextHiddenCount = Object.keys(cur.config?.rowhidden || {}).length;
        setHiddenRowCount((prev) => (prev === nextHiddenCount ? prev : nextHiddenCount));
      }
      if (!canEdit) return;
      const compacted = compactSheetsForTransport(nextSheets);
      if (Date.now() < suppressChangeUntilRef.current) {
        lastObservedCompactRef.current = compacted;
        return;
      }
      if (!isReplayingHistoryRef.current) {
        const detailed = diffCompactSheetsDetailed(lastObservedCompactRef.current, compacted);
        if (detailed.length > 0) {
          const stepLabel =
            detailed.length === 1
              ? `${detailed[0].sheetName}!${detailed[0].cellRef}`
              : `${detailed.length} cells`;
          undoStackRef.current = [...undoStackRef.current.slice(-99), { label: stepLabel, changes: detailed }];
          redoStackRef.current = [];
          setHistoryCounts({ undo: undoStackRef.current.length, redo: 0 });

          const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const nextVer = versionRef.current + 1;
          const actorLabel = guestContext?.name || guestContext?.email || 'You';
          const newLocalRecords: LocalCellEditRecord[] = detailed.slice(0, 60).map((ch, idx) => ({
            id: `${Date.now()}_${idx}_${ch.sheetId}_${ch.cellRef}`,
            version: nextVer,
            sheet_id: ch.sheetId,
            sheet_name: ch.sheetName,
            cell_ref: ch.cellRef,
            old_value: ch.oldDisplay || null,
            new_value: ch.newDisplay || null,
            op_type: ch.afterCell === null ? 'cell_clear' : 'cell_update',
            actor_name: actorLabel,
            created_date: timestamp,
          }));
          setSessionCellEdits((prev) => [...newLocalRecords, ...prev].slice(0, 200));
          lastObservedCompactRef.current = compacted;
        }
      }
      if (!diffCompactSheetsToOps(lastSavedCompactRef.current, compacted).changed) {
        return;
      }
      scheduleDebouncedSave(nextSheets);
    },
    [canEdit, expandFilterSelectionIfNeeded, guestContext, scheduleDebouncedSave],
  );

  // Multi-user delta sync & live cursor presence heartbeat every 3s
  useEffect(() => {
    const interval = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      if (saveState === 'dirty' || saveState === 'saving') return;
      try {
        const syncParams = {
          since_version: versionRef.current,
          active_sheet_id: activeSheetIdRef.current,
          active_cell: activeCellRef.current,
        };
        const res = guestContext
          ? await syncGuestWorkbook(wbMeta.share_uid, guestContext.access_token, syncParams)
          : await syncSavedWorkbook(wbMeta.id, syncParams);
        setPresences(res.presences || []);
        setWbMeta((prev) => ({
          ...prev,
          is_locked: res.is_locked,
          permission: res.permission,
          permission_label: res.permission_label,
          latest_s3_version: res.latest_s3_version,
        }));
        const nextPresences = res.presences || [];
        setPresences((prev) => (JSON.stringify(prev) === JSON.stringify(nextPresences) ? prev : nextPresences));
        setWbMeta((prev) => {
          if (
            prev.is_locked === res.is_locked &&
            prev.permission === res.permission &&
            prev.permission_label === res.permission_label &&
            prev.latest_s3_version === res.latest_s3_version
          ) {
            return prev;
          }
          return {
            ...prev,
            is_locked: res.is_locked,
            permission: res.permission,
            permission_label: res.permission_label,
            latest_s3_version: res.latest_s3_version,
          };
        });
        if (res.has_updates && res.sheets) {
          versionRef.current = res.current_version;
          const remoteCompact = compactSheetsForTransport(res.sheets);
          lastSavedCompactRef.current = remoteCompact;
          lastObservedCompactRef.current = remoteCompact;
          suppressChangeUntilRef.current = Date.now() + 900;
          setSheetData(res.sheets);
          setRenderKey((k) => k + 1);
          setWbMeta((prev) => ({
            ...prev,
            current_version: res.current_version,
            has_unsaved_s3_changes: res.current_version > res.latest_s3_version,
          }));
          if (res.recent_editors && res.recent_editors.length > 0) {
            showToast(`Synced live edits from ${res.recent_editors.join(', ')}`);
          }
        }
      } catch {
        // Ignore transient background sync hiccups
      }
    }, 3000);
    return () => {
      window.clearInterval(interval);
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    };
  }, [wbMeta.id, wbMeta.share_uid, guestContext, saveState, showToast]);

  // Apply filter visibility cleanly using FortuneSheet's showRowOrColumn / hideRowOrColumn APIs
  const applyVisibilityForRules = useCallback(
    (range: TableFilterRange, rules: Record<number, ColumnFilterRule>) => {
      const sheetObj = getActiveSheetSnapshot();
      if (!wbRef.current || !sheetObj) return;

      const allDataRowStrs: string[] = [];
      for (let r = range.headerRow + 1; r <= range.endRow; r += 1) {
        allDataRowStrs.push(String(r));
      }
      if (allDataRowStrs.length > 0) {
        wbRef.current.showRowOrColumn(allDataRowStrs, 'row');
      }

      const hiddenRows = computeHiddenRowsForFilters(sheetObj, range, rules);
      if (hiddenRows.length > 0) {
        wbRef.current.hideRowOrColumn(
          hiddenRows.map((r) => String(r)),
          'row',
        );
      }

      const fortuneFilterMap: Record<number, any> = {};
      for (const rule of Object.values(rules)) {
        const hasRule = rule.excludedValues.length > 0 || rule.condition !== 'none';
        if (!hasRule) continue;
        const colHiddenRows = computeHiddenRowsForFilters(sheetObj, range, { [rule.colIndex]: rule });
        const colHiddenObj: Record<number, number> = {};
        for (const hr of colHiddenRows) colHiddenObj[hr] = 0;
        fortuneFilterMap[rule.colIndex - range.startCol] = {
          optionstate: true,
          rowhidden: colHiddenObj,
          caljs: {},
          str: range.headerRow,
          edr: range.endRow,
          cindex: rule.colIndex,
          stc: range.startCol,
          edc: range.endCol,
        };
      }
      wbRef.current.applyOp([
        {
          op: 'replace',
          id: sheetObj.id || activeSheetIdRef.current,
          path: ['filter'],
          value: fortuneFilterMap,
        },
      ]);

      setHiddenRowCount(hiddenRows.length);
      const totalRows = Math.max(0, range.endRow - range.headerRow);
      const visibleCount = Math.max(0, totalRows - hiddenRows.length);
      if (Object.keys(fortuneFilterMap).length > 0) {
        showToast(`Filter applied: showing ${visibleCount} of ${totalRows} rows.`);
      } else {
        showToast('Cleared column filter.');
      }
    },
    [getActiveSheetSnapshot, showToast],
  );

  const ensureFilterRangeActive = useCallback((): TableFilterRange => {
    const sheetObj = getActiveSheetSnapshot();
    const sel = getActiveSelection();
    const existing = filterRange;
    const range = existing || detectTableFilterRange(sheetObj, sel.row[0]);
    if (!existing && wbRef.current && sheetObj) {
      expandingFilterRef.current = true;
      wbRef.current.applyOp([
        {
          op: 'replace',
          id: sheetObj.id || activeSheetIdRef.current,
          path: ['filter_select'],
          value: {
            row: [range.headerRow, range.endRow],
            column: [range.startCol, range.endCol],
          },
        },
      ]);
      window.setTimeout(() => {
        expandingFilterRef.current = false;
      }, 60);
      setFilterRange(range);
    }
    return range;
  }, [filterRange, getActiveSheetSnapshot, getActiveSelection]);

  const handleClearAllFilters = useCallback(() => {
    const sheetObj = getActiveSheetSnapshot();
    const range = filterRange || detectTableFilterRange(sheetObj);
    const allRows: string[] = [];
    for (let r = range.headerRow + 1; r <= range.endRow; r += 1) {
      allRows.push(String(r));
    }
    if (allRows.length > 0) {
      wbRef.current?.showRowOrColumn(allRows, 'row');
    }
    if (sheetObj && wbRef.current) {
      wbRef.current.applyOp([
        {
          op: 'replace',
          id: sheetObj.id || activeSheetIdRef.current,
          path: ['filter'],
          value: {},
        },
      ]);
    }
    setColumnFilterRules({});
    setHiddenRowCount(0);
    showToast('Cleared all column filters.');
    focusSheetGrid();
  }, [filterRange, getActiveSheetSnapshot, showToast, focusSheetGrid]);

  const handleToggleFilter = useCallback(() => {
    const sheetObj = getActiveSheetSnapshot();
    if (!wbRef.current || !sheetObj) return;
    const sheetId = sheetObj.id || activeSheetIdRef.current;

    if (filterRange || sheetObj.filter_select) {
      const activeRange = filterRange || detectTableFilterRange(sheetObj);
      const allRows: string[] = [];
      for (let r = activeRange.headerRow + 1; r <= activeRange.endRow; r += 1) {
        allRows.push(String(r));
      }
      if (allRows.length > 0) {
        wbRef.current.showRowOrColumn(allRows, 'row');
      }
      wbRef.current.applyOp([
        { op: 'replace', id: sheetId, path: ['filter_select'], value: undefined },
        { op: 'replace', id: sheetId, path: ['filter'], value: {} },
      ]);
      setFilterRange(null);
      setColumnFilterRules({});
      setHiddenRowCount(0);
      showToast('Filter turned off.');
      focusSheetGrid();
      return;
    }

    const sel = getActiveSelection();
    const range = detectTableFilterRange(sheetObj, sel.row[0]);
    expandingFilterRef.current = true;
    wbRef.current.applyOp([
      {
        op: 'replace',
        id: sheetId,
        path: ['filter_select'],
        value: {
          row: [range.headerRow, range.endRow],
          column: [range.startCol, range.endCol],
        },
      },
    ]);
    window.setTimeout(() => {
      expandingFilterRef.current = false;
    }, 60);
    setFilterRange(range);
    showToast(
      `Filter active on ${colIndexToLetter(range.startCol)}${range.headerRow + 1}:${colIndexToLetter(range.endCol)}${range.endRow + 1}.`,
    );
    focusSheetGrid();
  }, [filterRange, getActiveSheetSnapshot, getActiveSelection, showToast, focusSheetGrid]);

  const handleApplyColumnFilter = useCallback(
    (colIndex: number, rule: ColumnFilterRule | null) => {
      const range = ensureFilterRangeActive();
      const nextRules = { ...columnFilterRules };
      if (!rule) delete nextRules[colIndex];
      else nextRules[colIndex] = rule;
      setColumnFilterRules(nextRules);
      applyVisibilityForRules(range, nextRules);
      focusSheetGrid();
    },
    [ensureFilterRangeActive, columnFilterRules, applyVisibilityForRules, focusSheetGrid],
  );

  const handleSortColumn = useCallback(
    (colIndex: number, dir: 'asc' | 'desc') => {
      if (!canEdit || !wbRef.current) return;
      const sheetObj = getActiveSheetSnapshot();
      if (!sheetObj) return;
      const range = filterRange || detectTableFilterRange(sheetObj);
      if (range.endRow <= range.headerRow) return;

      const matrix = buildSortedRangeMatrix(sheetObj, colIndex, range, dir);
      const sortRange: SingleRange = {
        row: [range.headerRow + 1, range.endRow],
        column: [range.startCol, range.endCol],
      };
      wbRef.current.setCellValuesByRange(matrix, sortRange);
      showToast(`Sorted column ${colIndexToLetter(colIndex)} (${dir === 'asc' ? 'A → Z' : 'Z → A'}).`);
      scheduleDebouncedSave();
      focusSheetGrid();
    },
    [canEdit, filterRange, getActiveSheetSnapshot, showToast, scheduleDebouncedSave, focusSheetGrid],
  );

  // Format & editing actions
  const toggleFormatAttr = useCallback(
    (attr: 'bl' | 'it' | 'un' | 'cl', label: string) => {
      if (!canEdit || !wbRef.current) return;
      const sel = getActiveSelection();
      const curVal = wbRef.current.getCellValue(sel.row[0], sel.column[0], { type: attr });
      const nextVal = curVal ? 0 : 1;
      wbRef.current.setCellFormatByRange(attr, nextVal, { row: sel.row, column: sel.column });
      showToast(`${label} ${nextVal ? 'applied' : 'removed'}.`);
      scheduleDebouncedSave();
    },
    [canEdit, getActiveSelection, showToast, scheduleDebouncedSave],
  );

  const applyAlignment = useCallback(
    (ht: 0 | 1 | 2, label: string) => {
      if (!canEdit || !wbRef.current) return;
      const sel = getActiveSelection();
      wbRef.current.setCellFormatByRange('ht', ht, { row: sel.row, column: sel.column });
      showToast(`Aligned ${label}.`);
      scheduleDebouncedSave();
    },
    [canEdit, getActiveSelection, showToast, scheduleDebouncedSave],
  );

  const applyNumberFormat = useCallback(
    (fa: string, t: string, label: string) => {
      if (!canEdit || !wbRef.current) return;
      const sel = getActiveSelection();
      wbRef.current.setCellFormatByRange('ct', { fa, t }, { row: sel.row, column: sel.column });
      showToast(`Formatted as ${label}.`);
      scheduleDebouncedSave();
    },
    [canEdit, getActiveSelection, showToast, scheduleDebouncedSave],
  );

  const handleClearFormatting = useCallback(() => {
    if (!canEdit || !wbRef.current) return;
    const sel = getActiveSelection();
    const attrs: Array<'bl' | 'it' | 'un' | 'cl' | 'fc' | 'bg' | 'ht' | 'vt' | 'fs' | 'ff'> = [
      'bl',
      'it',
      'un',
      'cl',
      'fc',
      'bg',
      'ht',
      'vt',
      'fs',
      'ff',
    ];
    for (const attr of attrs) {
      wbRef.current.setCellFormatByRange(attr, undefined, { row: sel.row, column: sel.column });
    }
    showToast('Cleared formatting on selection.');
    scheduleDebouncedSave();
  }, [canEdit, getActiveSelection, showToast, scheduleDebouncedSave]);

  const handleInsertCurrentDateOrTime = useCallback(
    (withTime: boolean) => {
      if (!canEdit || !wbRef.current) return;
      const sel = getActiveSelection();
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const val = withTime
        ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      wbRef.current.setCellValue(sel.row_focus ?? sel.row[0], sel.column_focus ?? sel.column[0], val);
      scheduleDebouncedSave();
    },
    [canEdit, getActiveSelection, scheduleDebouncedSave],
  );

  const handlePasteValuesOnly = useCallback(async () => {
    if (!canEdit || !wbRef.current) return;
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt) return;
      const sel = getActiveSelection();
      const rows = txt.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
      if (rows.length > 1 && rows[rows.length - 1] === '') rows.pop();
      const matrix = rows.map((line) => line.split('\t'));
      const maxCols = Math.max(1, ...matrix.map((r) => r.length));
      const normalized = matrix.map((r) => {
        const padded = [...r];
        while (padded.length < maxCols) padded.push('');
        return padded;
      });
      const r0 = sel.row_focus ?? sel.row[0];
      const c0 = sel.column_focus ?? sel.column[0];
      wbRef.current.setCellValuesByRange(normalized, {
        row: [r0, r0 + normalized.length - 1],
        column: [c0, c0 + maxCols - 1],
      });
      showToast('Pasted plain values.');
      scheduleDebouncedSave();
    } catch {
      showToast('Clipboard paste blocked by browser permissions — press Ctrl+V inside a cell.');
    }
  }, [canEdit, getActiveSelection, showToast, scheduleDebouncedSave]);

  const handleRemoveDuplicates = useCallback(() => {
    if (!canEdit || !wbRef.current) return;
    const sheetObj = getActiveSheetSnapshot();
    const range = filterRange || detectTableFilterRange(sheetObj);
    const { matrix, removedCount } = buildDeduplicatedMatrix(sheetObj, range);
    if (removedCount === 0) {
      showToast('No duplicate rows found in table.');
      return;
    }
    wbRef.current.setCellValuesByRange(matrix, {
      row: [range.headerRow + 1, range.endRow],
      column: [range.startCol, range.endCol],
    });
    showToast(`Removed ${removedCount} duplicate row(s).`);
    scheduleDebouncedSave();
  }, [canEdit, filterRange, getActiveSheetSnapshot, showToast, scheduleDebouncedSave]);

  const handleTrimWhitespace = useCallback(() => {
    if (!canEdit || !wbRef.current) return;
    const sheetObj = getActiveSheetSnapshot();
    const range = filterRange || detectTableFilterRange(sheetObj);
    const { matrix, trimmedCount } = buildTrimmedMatrix(sheetObj, range);
    if (trimmedCount === 0) {
      showToast('No extra whitespace found in cells.');
      return;
    }
    wbRef.current.setCellValuesByRange(matrix, {
      row: [range.headerRow + 1, range.endRow],
      column: [range.startCol, range.endCol],
    });
    showToast(`Trimmed whitespace in ${trimmedCount} cell(s).`);
    scheduleDebouncedSave();
  }, [canEdit, filterRange, getActiveSheetSnapshot, showToast, scheduleDebouncedSave]);

  const handleFreeze = useCallback(
    (mode: 'header' | 'col1' | 'cell' | 'unfreeze') => {
      if (!wbRef.current) return;
      const sheetObj = getActiveSheetSnapshot();
      const sheetId = sheetObj?.id || activeSheetIdRef.current;
      if (mode === 'unfreeze') {
        wbRef.current.applyOp([{ op: 'replace', id: sheetId, path: ['frozen'], value: undefined }]);
        showToast('Unfroze rows and columns.');
        return;
      }
      if (mode === 'header') {
        const range = filterRange || detectTableFilterRange(sheetObj);
        wbRef.current.freeze('row', { row: range.headerRow, column: 0 });
        showToast(`Froze up to header row ${range.headerRow + 1}.`);
      } else if (mode === 'col1') {
        wbRef.current.freeze('column', { row: 0, column: 0 });
        showToast('Froze column A.');
      } else {
        const sel = getActiveSelection();
        wbRef.current.freeze('both', {
          row: sel.row_focus ?? sel.row[0],
          column: sel.column_focus ?? sel.column[0],
        });
        showToast('Froze panes up to active cell.');
      }
    },
    [filterRange, getActiveSheetSnapshot, getActiveSelection, showToast],
  );

  // Find & Replace callbacks
  const handleFindSearchChange = useCallback(
    (query: string, opts: { matchCase: boolean; matchEntireCell: boolean }) => {
      const sheetObj = getActiveSheetSnapshot();
      const found = findMatchesInSheet(sheetObj, query, opts);
      setFindMatches(found);
      setActiveMatchIdx(0);
      if (found.length > 0 && wbRef.current) {
        const first = found[0];
        wbRef.current.setSelection([{ row: [first.r, first.r], column: [first.c, first.c] }]);
        wbRef.current.scroll({ targetRow: Math.max(0, first.r - 3), targetColumn: Math.max(0, first.c - 1) });
      }
    },
    [getActiveSheetSnapshot],
  );

  const handleStepFindMatch = useCallback(
    (delta: 1 | -1) => {
      if (findMatches.length === 0 || !wbRef.current) return;
      const nextIdx = (activeMatchIdx + delta + findMatches.length) % findMatches.length;
      setActiveMatchIdx(nextIdx);
      const target = findMatches[nextIdx];
      wbRef.current.setSelection([{ row: [target.r, target.r], column: [target.c, target.c] }]);
      wbRef.current.scroll({ targetRow: Math.max(0, target.r - 3), targetColumn: Math.max(0, target.c - 1) });
    },
    [findMatches, activeMatchIdx],
  );

  const handleReplaceCurrentMatch = useCallback(
    (replacement: string) => {
      if (!canEdit || !wbRef.current || !findMatches[activeMatchIdx]) return;
      const m = findMatches[activeMatchIdx];
      wbRef.current.setCellValue(m.r, m.c, replacement);
      showToast(`Replaced cell ${colIndexToLetter(m.c)}${m.r + 1}.`);
      scheduleDebouncedSave();
    },
    [canEdit, findMatches, activeMatchIdx, showToast, scheduleDebouncedSave],
  );

  const handleReplaceAllMatches = useCallback(
    (query: string, replacement: string, opts: { matchCase: boolean; matchEntireCell: boolean }) => {
      if (!canEdit || !wbRef.current || !query) return;
      const sheetObj = getActiveSheetSnapshot();
      const found = findMatchesInSheet(sheetObj, query, opts);
      for (const m of found) {
        wbRef.current.setCellValue(m.r, m.c, replacement);
      }
      setFindMatches([]);
      showToast(`Replaced ${found.length} match(es).`);
      scheduleDebouncedSave();
    },
    [canEdit, getActiveSheetSnapshot, showToast, scheduleDebouncedSave],
  );

  // Save & Version & File actions
  const handleRenameSubmit = async () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === wbMeta.title || !canEdit) {
      setTitleDraft(wbMeta.title);
      return;
    }
    try {
      const res = await updateSavedWorkbookMeta(wbMeta.id, { title: trimmed });
      setWbMeta((prev) => ({ ...prev, title: res.workbook.title }));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Rename failed.');
      setTitleDraft(wbMeta.title);
    }
  };

  const handlePublishS3Snapshot = useCallback(async () => {
    if (!canEdit) return;
    setBusyAction('s3');
    setErrorMsg(null);
    try {
      await flushSave();
      const res = guestContext
        ? await publishGuestS3Version(wbMeta.share_uid, guestContext.access_token, `Manual S3 snapshot v${versionRef.current + 1}`)
        : await publishS3Version(wbMeta.id, `Manual S3 snapshot v${versionRef.current + 1}`);
      versionRef.current = res.workbook.current_version;
      setWbMeta((prev) => ({ ...prev, ...res.workbook }));
      showToast(`Uploaded v${res.version.version_no} snapshot to S3.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save S3 snapshot.');
    } finally {
      setBusyAction(null);
    }
  }, [canEdit, flushSave, guestContext, wbMeta.share_uid, wbMeta.id, showToast]);

  const handleDownload = async () => {
    setBusyAction('download');
    setErrorMsg(null);
    try {
      if (saveState === 'dirty' && canEdit) {
        await flushSave();
      }
      if (guestContext) {
        await downloadGuestWorkbook(wbMeta.share_uid, guestContext.access_token, wbMeta.file_name);
      } else {
        await downloadSavedWorkbook(wbMeta.id, wbMeta.file_name);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Download failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleLock = async () => {
    if (!isOwner) return;
    setBusyAction('lock');
    try {
      const res = await updateSavedWorkbookMeta(wbMeta.id, { is_locked: !wbMeta.is_locked });
      setWbMeta((prev) => ({ ...prev, is_locked: res.workbook.is_locked }));
      showToast(res.workbook.is_locked ? 'Sheet locked for Editors.' : 'Sheet unlocked.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not toggle lock.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDuplicate = async () => {
    setBusyAction('duplicate');
    try {
      if (saveState === 'dirty' && canEdit) {
        await flushSave();
      }
      const res = await duplicateSavedWorkbook(wbMeta.id);
      onOpenDifferentWorkbook?.(res.workbook);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to duplicate sheet.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (!isOwner) return;
    setBusyAction('delete');
    try {
      await deleteSavedWorkbook(wbMeta.id);
      onBack?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete sheet.');
      setBusyAction(null);
    }
  };

  const handleManualReload = async () => {
    setBusyAction('reload');
    try {
      const res = guestContext
        ? await fetchGuestWorkbook(wbMeta.share_uid, guestContext.access_token)
        : await fetchSavedWorkbook(wbMeta.id);
      versionRef.current = res.workbook.current_version;
      const reloadedCompact = compactSheetsForTransport(res.workbook.sheets || []);
      lastSavedCompactRef.current = reloadedCompact;
      lastObservedCompactRef.current = reloadedCompact;
      undoStackRef.current = [];
      redoStackRef.current = [];
      setHistoryCounts({ undo: 0, redo: 0 });
      suppressChangeUntilRef.current = Date.now() + 900;
      setSheetData(res.workbook.sheets || []);
      setPresences(res.workbook.presences || []);
      setWbMeta(res.workbook);
      setFilterRange(null);
      setColumnFilterRules({});
      setHiddenRowCount(0);
      setRenderKey((k) => k + 1);
      setSaveState('saved');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to reload workbook.');
    } finally {
      setBusyAction(null);
    }
  };

  const activeColIndex = selectionBox.column_focus ?? selectionBox.column[0];
  const activeRowIndex = selectionBox.row_focus ?? selectionBox.row[0];
  const activeCellLabel = `${colIndexToLetter(activeColIndex)}${activeRowIndex + 1}`;
  const activeSheetObj = getActiveSheetSnapshot();

  const applyDetailedChanges = useCallback(
    (changes: DetailedCellChange[], direction: 'undo' | 'redo') => {
      if (!wbRef.current || !changes.length) return;
      if (replayReleaseTimerRef.current) {
        window.clearTimeout(replayReleaseTimerRef.current);
      }
      isReplayingHistoryRef.current = true;
      try {
        const ops: Op[] = changes.map((ch) => {
          const targetCell = direction === 'undo' ? ch.beforeCell : ch.afterCell;
          return {
            op: 'replace',
            id: ch.sheetId,
            path: ['data', ch.r, ch.c],
            value: targetCell ? JSON.parse(JSON.stringify(targetCell)) : null,
          };
        });
        wbRef.current.applyOp(ops);
      } catch {
        for (const ch of changes) {
          const targetCell = direction === 'undo' ? ch.beforeCell : ch.afterCell;
          if (targetCell == null) {
            wbRef.current.clearCell(ch.r, ch.c, { id: ch.sheetId });
          } else {
            wbRef.current.setCellValue(ch.r, ch.c, targetCell, { id: ch.sheetId });
          }
        }
      }

      const first = changes[0];
      if (first) {
        try {
          if (first.sheetId && first.sheetId !== activeSheetIdRef.current) {
            wbRef.current.activateSheet({ id: first.sheetId });
            activeSheetIdRef.current = first.sheetId;
          }
          wbRef.current.setSelection([{ row: [first.r, first.r], column: [first.c, first.c] }]);
        } catch {
          // Non-fatal selection restore error
        }
      }

      const updated = wbRef.current.getAllSheets();
      lastObservedCompactRef.current = compactSheetsForTransport(updated);
      replayReleaseTimerRef.current = window.setTimeout(() => {
        isReplayingHistoryRef.current = false;
      }, 80);
      scheduleDebouncedSave(updated);
    },
    [scheduleDebouncedSave],
  );

  const handleSmartUndo = useCallback(() => {
    if (!canEdit) return;
    const step = undoStackRef.current.pop();
    if (step) {
      applyDetailedChanges(step.changes, 'undo');
      redoStackRef.current = [...redoStackRef.current.slice(-99), step];
      setHistoryCounts({
        undo: undoStackRef.current.length,
        redo: redoStackRef.current.length,
      });
      showToast(`Undid ${step.label}`);
      return;
    }
    try {
      wbRef.current?.handleUndo();
    } catch {
      // ignore fallback failure
    }
    showToast('Nothing left to undo.');
  }, [canEdit, applyDetailedChanges, showToast]);

  const handleSmartRedo = useCallback(() => {
    if (!canEdit) return;
    const step = redoStackRef.current.pop();
    if (step) {
      applyDetailedChanges(step.changes, 'redo');
      undoStackRef.current = [...undoStackRef.current.slice(-99), step];
      setHistoryCounts({
        undo: undoStackRef.current.length,
        redo: redoStackRef.current.length,
      });
      showToast(`Redid ${step.label}`);
      return;
    }
    try {
      wbRef.current?.handleRedo();
    } catch {
      // ignore fallback failure
    }
    showToast('Nothing left to redo.');
  }, [canEdit, applyDetailedChanges, showToast]);

  const openCellHistoryForActiveCell = useCallback(() => {
    const sheetObj = getActiveSheetSnapshot();
    const sel = getActiveSelection();
    const r = sel.row_focus ?? sel.row[0];
    const c = sel.column_focus ?? sel.column[0];
    const cellRef = `${colIndexToLetter(c)}${r + 1}`;
    setHistoryDrawerState({
      open: true,
      tab: 'cell_history',
      cellFilter: {
        sheetName: sheetObj?.name || undefined,
        cellRef,
      },
    });
  }, [getActiveSheetSnapshot, getActiveSelection]);

  const handleJumpToCell = useCallback(
    (sheetId: string, cellRef: string) => {
      const coords = cellRefToCoords(cellRef);
      if (!coords || !wbRef.current) return;
      try {
        const all = wbRef.current.getAllSheets();
        const targetSheet =
          all.find((s: any) => s?.id === sheetId || s?.name === sheetId) || all[0];
        if (targetSheet?.id && targetSheet.id !== activeSheetIdRef.current) {
          wbRef.current.activateSheet({ id: targetSheet.id });
          activeSheetIdRef.current = targetSheet.id;
        }
        wbRef.current.setSelection([{ row: [coords.r, coords.r], column: [coords.c, coords.c] }]);
        wbRef.current.scroll({
          targetRow: Math.max(0, coords.r - 3),
          targetColumn: Math.max(0, coords.c - 1),
        });
        setHistoryDrawerState((prev) => ({ ...prev, open: false }));
        focusSheetGrid();
      } catch {
        // ignore invalid jump coordinates
      }
    },
    [focusSheetGrid],
  );

  // Sync FortuneSheet toolbar Undo/Redo button opacity with deterministic undo/redo stack
  useEffect(() => {
    const container = sheetContainerRef.current;
    if (!container) return;
    const syncToolbarIcons = () => {
      container.querySelectorAll<HTMLElement>('.fortune-toolbar-button').forEach((btn) => {
        const iconUse = btn.querySelector('use');
        const href = iconUse?.getAttribute('xlink:href') || iconUse?.getAttribute('href') || '';
        const svg = btn.querySelector('svg');
        if (!svg) return;
        if (href.includes('undo')) {
          svg.style.opacity = canEdit && historyCounts.undo > 0 ? '1' : '0.35';
        } else if (href.includes('redo')) {
          svg.style.opacity = canEdit && historyCounts.redo > 0 ? '1' : '0.35';
        }
      });
    };
    syncToolbarIcons();
    const timer = window.setTimeout(syncToolbarIcons, 120);
    return () => window.clearTimeout(timer);
  }, [historyCounts.undo, historyCounts.redo, renderKey, showToolbar, canEdit]);

  // Global Google-Sheets Keyboard Shortcut Engine (Capture phase so FortuneSheet cannot swallow events)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const keyLow = e.key.toLowerCase();

      // Always intercept browser Save / Find / Replace / Shortcuts guide
      if (mod && (keyLow === 's' || e.code === 'KeyS')) {
        e.preventDefault();
        e.stopPropagation();
        if (canEdit) handlePublishS3Snapshot();
        return;
      }
      if (mod && (e.key === '/' || e.code === 'Slash')) {
        e.preventDefault();
        e.stopPropagation();
        setShowShortcutsModal((v) => !v);
        return;
      }

      if (showShareModal || historyDrawerState.open || showShortcutsModal || filterPopoverCol !== null) {
        if (e.key === 'Escape') {
          setShowShortcutsModal(false);
          setFilterPopoverCol(null);
          setHistoryDrawerState((prev) => (prev.open ? { ...prev, open: false } : prev));
        }
        return;
      }

      if (openMenu && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpenMenu(null);
        focusSheetGrid();
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const inExternalInput =
        activeEl &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName) &&
        !activeEl.closest('.fortune-container');
      if (inExternalInput) return;

      const inputBox = document.querySelector<HTMLElement>('.luckysheet-input-box');
      const isInlineEditing = Boolean(inputBox && Number(inputBox.style.zIndex) > 0);
      const inFxEditor = Boolean(activeEl?.closest('.fortune-fx-editor'));

      if (mod && e.shiftKey && (keyLow === 'l' || e.code === 'KeyL')) {
        e.preventDefault();
        e.stopPropagation();
        handleToggleFilter();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && (keyLow === 'f' || e.code === 'KeyF')) {
        e.preventDefault();
        e.stopPropagation();
        setFindModalState({ open: true, replaceMode: false });
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && (keyLow === 'h' || e.code === 'KeyH')) {
        e.preventDefault();
        e.stopPropagation();
        setFindModalState({ open: true, replaceMode: true });
        return;
      }
      if (mod && e.altKey && (keyLow === 'h' || e.code === 'KeyH')) {
        e.preventDefault();
        e.stopPropagation();
        openCellHistoryForActiveCell();
        return;
      }

      if (isInlineEditing || inFxEditor) {
        return;
      }

      if (mod && !e.shiftKey && !e.altKey && (keyLow === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        e.stopPropagation();
        handleSmartUndo();
      } else if (
        (mod && !e.altKey && (keyLow === 'y' || e.code === 'KeyY')) ||
        (mod && e.shiftKey && !e.altKey && (keyLow === 'z' || e.code === 'KeyZ'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        handleSmartRedo();
      } else if (mod && !e.shiftKey && !e.altKey && (keyLow === 'i' || e.code === 'KeyI')) {
        e.preventDefault();
        e.stopPropagation();
        toggleFormatAttr('it', 'Italic');
      } else if (mod && !e.shiftKey && !e.altKey && (keyLow === 'u' || e.code === 'KeyU')) {
        e.preventDefault();
        e.stopPropagation();
        toggleFormatAttr('un', 'Underline');
      } else if (mod && !e.shiftKey && !e.altKey && (keyLow === 'b' || e.code === 'KeyB')) {
        e.preventDefault();
        e.stopPropagation();
        toggleFormatAttr('bl', 'Bold');
      } else if (e.altKey && e.shiftKey && (e.code === 'Digit5' || e.key === '5' || e.key === '%')) {
        e.preventDefault();
        e.stopPropagation();
        toggleFormatAttr('cl', 'Strikethrough');
      } else if (mod && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault();
        e.stopPropagation();
        handleClearFormatting();
      } else if (mod && !e.shiftKey && (e.key === ';' || e.code === 'Semicolon')) {
        e.preventDefault();
        e.stopPropagation();
        handleInsertCurrentDateOrTime(false);
      } else if (mod && e.shiftKey && (e.key === ':' || e.key === ';' || e.code === 'Semicolon')) {
        e.preventDefault();
        e.stopPropagation();
        handleInsertCurrentDateOrTime(true);
      } else if (mod && e.shiftKey && (keyLow === 'v' || e.code === 'KeyV')) {
        e.preventDefault();
        e.stopPropagation();
        handlePasteValuesOnly();
      } else if (mod && e.shiftKey && (keyLow === 'e' || e.code === 'KeyE')) {
        e.preventDefault();
        e.stopPropagation();
        applyAlignment(0, 'Center');
      } else if (mod && e.shiftKey && (e.code === 'Digit1' || e.key === '!')) {
        e.preventDefault();
        e.stopPropagation();
        applyNumberFormat('#,##0.00', 'n', 'Number');
      } else if (mod && e.shiftKey && (e.code === 'Digit4' || e.key === '$')) {
        e.preventDefault();
        e.stopPropagation();
        applyNumberFormat('₹#,##0.00', 'n', 'Currency');
      } else if (mod && e.shiftKey && (e.code === 'Digit5' || e.key === '%')) {
        e.preventDefault();
        e.stopPropagation();
        applyNumberFormat('0.00%', 'n', 'Percent');
      } else if (mod && e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        wbRef.current?.setSelection([{ row: [0, 0], column: [0, 0] }]);
        wbRef.current?.scroll({ scrollLeft: 0, scrollTop: 0 });
      } else if (mod && e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        const sheetObj = getActiveSheetSnapshot();
        const bounds = getPopulatedBounds(sheetObj);
        wbRef.current?.setSelection([{ row: [bounds.maxRow, bounds.maxRow], column: [bounds.maxCol, bounds.maxCol] }]);
        wbRef.current?.scroll({ targetRow: Math.max(0, bounds.maxRow - 5), targetColumn: Math.max(0, bounds.maxCol - 2) });
      } else if (mod && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        const sel = getActiveSelection();
        const sheetObj = getActiveSheetSnapshot();
        const bounds = getPopulatedBounds(sheetObj);
        const col = sel.column_focus ?? sel.column[0];
        wbRef.current?.setSelection([{ row: [0, Math.max(bounds.maxRow, 30)], column: [col, col] }]);
      } else if (e.shiftKey && !mod && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        const sel = getActiveSelection();
        const sheetObj = getActiveSheetSnapshot();
        const bounds = getPopulatedBounds(sheetObj);
        const row = sel.row_focus ?? sel.row[0];
        wbRef.current?.setSelection([{ row: [row, row], column: [0, Math.max(bounds.maxCol, 15)] }]);
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', onGlobalKeyDown, true);
  }, [
    canEdit,
    openMenu,
    showShareModal,
    historyDrawerState.open,
    showShortcutsModal,
    filterPopoverCol,
    handlePublishS3Snapshot,
    handleToggleFilter,
    handleSmartUndo,
    handleSmartRedo,
    openCellHistoryForActiveCell,
    toggleFormatAttr,
    handleClearFormatting,
    handleInsertCurrentDateOrTime,
    handlePasteValuesOnly,
    applyAlignment,
    applyNumberFormat,
    getActiveSheetSnapshot,
    getActiveSelection,
    focusSheetGrid,
  ]);

  // Derived UI summaries
  const activeTableBounds = useMemo(() => {
    return filterRange || detectTableFilterRange(activeSheetObj);
  }, [filterRange, activeSheetObj, saveState, renderKey]);
  const activeTableBoundsRef = useRef<TableFilterRange>(activeTableBounds);
  activeTableBoundsRef.current = activeTableBounds;

  const workbookHooks = useMemo(
    () => ({
      beforeUpdateCell: () => canEditRef.current,
      afterActivateSheet: (id: string) => {
        activeSheetIdRef.current = id;
        const target = wbRef.current?.getAllSheets().find((s: any) => s?.id === id);
        if (target?.filter_select?.row && target.filter_select.row.length >= 2) {
          setFilterRange({
            headerRow: target.filter_select.row[0],
            endRow: target.filter_select.row[1],
            startCol: target.filter_select.column?.[0] ?? 0,
            endCol: target.filter_select.column?.[1] ?? 0,
          });
        } else {
          setFilterRange(null);
        }
        setColumnFilterRules({});
        setHiddenRowCount(Object.keys(target?.config?.rowhidden || {}).length);
      },
      afterSelectionChange: (sheetId: string, selection: any) => {
        activeSheetIdRef.current = sheetId;
        const r0 = selection?.row?.[0] ?? 0;
        const r1 = selection?.row?.[1] ?? r0;
        const c0 = selection?.column?.[0] ?? 0;
        const c1 = selection?.column?.[1] ?? c0;
        const normR0 = Math.min(r0, r1);
        const normR1 = Math.max(r0, r1);
        const normC0 = Math.min(c0, c1);
        const normC1 = Math.max(c0, c1);
        const rFocus = selection?.row_focus ?? r0;
        const cFocus = selection?.column_focus ?? c0;
        const normalized: SheetSelectionBox = {
          row: [normR0, normR1],
          column: [normC0, normC1],
          row_focus: rFocus,
          column_focus: cFocus,
        };
        selectionRef.current = normalized;
        activeCellRef.current = `${colIndexToLetter(cFocus)}${rFocus + 1}`;
        setSelectionBox((prev) => {
          if (
            prev.row[0] === normR0 &&
            prev.row[1] === normR1 &&
            prev.column[0] === normC0 &&
            prev.column[1] === normC1 &&
            prev.row_focus === rFocus &&
            prev.column_focus === cFocus
          ) {
            return prev;
          }
          return normalized;
        });
      },
    }),
    [],
  );

  const handleCanvasClickCapture = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const targetEl = e.target as HTMLElement | null;
      if (!targetEl || !sheetContainerRef.current) return;

      const toolbarBtn = targetEl.closest('.fortune-toolbar-button');
      if (toolbarBtn) {
        const iconUse = toolbarBtn.querySelector('use');
        const href = iconUse?.getAttribute('xlink:href') || iconUse?.getAttribute('href') || '';
        const tips = (toolbarBtn.getAttribute('data-tips') || '').toLowerCase();
        if (href.includes('undo') || tips.includes('undo')) {
          e.preventDefault();
          e.stopPropagation();
          handleSmartUndo();
          return;
        }
        if (href.includes('redo') || tips.includes('redo')) {
          e.preventDefault();
          e.stopPropagation();
          handleSmartRedo();
          return;
        }
      }

      const filterBtn = targetEl.closest('.luckysheet-filter-options');
      if (!filterBtn) return;
      const allBtns = Array.from(sheetContainerRef.current.querySelectorAll('.luckysheet-filter-options'));
      const idx = allBtns.indexOf(filterBtn);
      if (idx >= 0) {
        e.preventDefault();
        e.stopPropagation();
        setFilterPopoverCol(activeTableBoundsRef.current.startCol + idx);
      }
    },
    [handleSmartUndo, handleSmartRedo],
  );

  useEffect(() => {
    const container = sheetContainerRef.current;
    if (!container) return;

    const hardenEditableAttrs = (el: HTMLElement | null) => {
      if (!el) return;
      const attrs: Array<[string, string]> = [
        ['spellcheck', 'false'],
        ['autocorrect', 'off'],
        ['autocapitalize', 'off'],
        ['autocomplete', 'off'],
        ['writingsuggestions', 'false'],
        ['data-gramm', 'false'],
        ['data-gramm_editor', 'false'],
        ['data-enable-grammarly', 'false'],
        ['data-lt-active', 'false'],
        ['data-ms-editor', 'false'],
        ['data-1p-ignore', 'true'],
      ];
      for (const [k, v] of attrs) {
        if (el.getAttribute(k) !== v) {
          el.setAttribute(k, v);
        }
      }
    };

    let rafId = 0;

    const clampInputBoxToSheet = () => {
      rafId = 0;
      const cellArea = container.querySelector<HTMLElement>('.fortune-cell-area');
      const inputBox = container.querySelector<HTMLElement>('.luckysheet-input-box');
      const cellInput = container.querySelector<HTMLElement>('#luckysheet-rich-text-editor');
      const fxInput = container.querySelector<HTMLElement>('#luckysheet-functionbox-cell');
      const sheetOverlay = container.querySelector<HTMLElement>('.fortune-sheet-overlay');

      hardenEditableAttrs(cellInput);
      container.querySelectorAll<HTMLElement>('.luckysheet-cell-input').forEach(hardenEditableAttrs);
      hardenEditableAttrs(fxInput);

      if (!cellArea || !inputBox) return;

      const zVal = parseInt(inputBox.style.zIndex || '-1', 10);
      const isEditing = Number.isFinite(zVal) && zVal > 0;
      const rawLeft = parseFloat(inputBox.style.left);
      const rawTop = parseFloat(inputBox.style.top);

      if (!Number.isFinite(rawLeft) || !Number.isFinite(rawTop) || rawLeft <= -5000 || rawTop <= -5000) {
        if (inputBox.style.transform !== '') inputBox.style.transform = '';
        if (inputBox.style.visibility !== '') inputBox.style.visibility = '';
        return;
      }

      const minX = cellArea.scrollLeft;
      const maxX = Math.max(minX, cellArea.scrollLeft + cellArea.clientWidth - 24);
      const minY = cellArea.scrollTop;
      const maxY = Math.max(minY, cellArea.scrollTop + cellArea.clientHeight - 24);
      const isOutOfBounds = rawTop < minY || rawTop > maxY || rawLeft < minX || rawLeft > maxX;

      let nextTransform = '';
      let nextVisibility = '';

      if (isOutOfBounds) {
        const clampedX = Math.min(Math.max(rawLeft, minX + 4), maxX);
        const clampedY = Math.min(Math.max(rawTop, minY + 4), maxY);
        const dx = clampedX - rawLeft;
        const dy = clampedY - rawTop;
        nextTransform = `translate3d(${dx}px, ${dy}px, 0)`;

        if (!isEditing) {
          nextVisibility = 'hidden';
          if (cellInput && document.activeElement === cellInput) {
            cellInput.blur();
            sheetOverlay?.focus({ preventScroll: true });
          }
        } else {
          nextVisibility = 'visible';
        }
      }

      if (inputBox.style.transform !== nextTransform) {
        inputBox.style.transform = nextTransform;
      }
      if (inputBox.style.visibility !== nextVisibility) {
        inputBox.style.visibility = nextVisibility;
      }
    };

    const scheduleClamp = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(clampInputBoxToSheet);
    };

    container.addEventListener('scroll', scheduleClamp, true);
    container.addEventListener('wheel', scheduleClamp, { passive: true, capture: true });
    container.addEventListener('focusin', scheduleClamp, true);
    container.addEventListener('mousedown', scheduleClamp, true);
    window.addEventListener('resize', scheduleClamp);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes') {
          const target = m.target as HTMLElement | null;
          if (target?.classList?.contains('luckysheet-input-box')) {
            scheduleClamp();
            return;
          }
        } else if (m.type === 'childList') {
          for (const node of Array.from(m.addedNodes)) {
            if (!(node instanceof HTMLElement)) continue;
            if (
              node.classList.contains('luckysheet-input-box') ||
              node.id === 'luckysheet-rich-text-editor' ||
              node.querySelector('.luckysheet-input-box, #luckysheet-rich-text-editor')
            ) {
              scheduleClamp();
              return;
            }
          }
        }
      }
    });

    observer.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    });

    scheduleClamp();
    const initTimer = window.setTimeout(scheduleClamp, 150);

    return () => {
      window.clearTimeout(initTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      container.removeEventListener('scroll', scheduleClamp, true);
      container.removeEventListener('wheel', scheduleClamp, true);
      container.removeEventListener('focusin', scheduleClamp, true);
      container.removeEventListener('mousedown', scheduleClamp, true);
      window.removeEventListener('resize', scheduleClamp);
    };
  }, [renderKey, wbMeta.id]);

  // Background fetch of audit log so cell hover cards work immediately for historical changes too
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = guestContext
          ? await fetchGuestAudit(wbMeta.share_uid, guestContext.access_token)
          : await fetchWorkbookAudit(wbMeta.id);
        if (!active) return;
        setServerAuditItems(res.audit_items || []);
      } catch {
        // Non-blocking background audit fetch
      }
    })();
    return () => {
      active = false;
    };
  }, [wbMeta.id, wbMeta.share_uid, wbMeta.current_version, guestContext]);

  const cellHistoryByKey = useMemo(() => {
    const dedupSig = new Set<string>();
    const map = new Map<string, CellHoverEditEntry[]>();

    const pushEntry = (entry: CellHoverEditEntry) => {
      const k1 = `${entry.sheetId}::${entry.cellRef}`;
      const existing1 = map.get(k1);
      if (existing1) existing1.push(entry);
      else map.set(k1, [entry]);

      const sheetNameKey = `name:${entry.sheetName.toLowerCase()}::${entry.cellRef}`;
      if (sheetNameKey !== k1) {
        const existing2 = map.get(sheetNameKey);
        if (existing2) existing2.push(entry);
        else map.set(sheetNameKey, [entry]);
      }
    };

    const serverNormalized: CellHoverEditEntry[] = [];
    for (const a of serverAuditItems) {
      const opType = String(a.op_type || 'cell_update');
      const cellRef = String(a.cell_ref || '-').trim().toUpperCase();
      if (opType.startsWith('share_') || opType === 'version_restore' || !cellRef || cellRef === '-') continue;
      const sheetId = String(a.sheet_id || '');
      const sheetName = String(a.sheet_name || a.sheet_id || 'Sheet');
      const oldVal = a.old_value ?? null;
      const newVal = a.new_value ?? null;
      const ver = Number(a.version || 0);
      dedupSig.add(`${sheetId}|${cellRef}|${oldVal ?? ''}|${newVal ?? ''}|${ver}`);
      serverNormalized.push({
        key: `srv_${a.id}`,
        version: ver,
        sheetId,
        sheetName,
        cellRef,
        opType,
        oldValue: oldVal,
        newValue: newVal,
        actorName: a.actor_name || 'User',
        actorCode: a.actor_code || '',
        createdDate: a.created_date || '',
      });
    }

    for (const loc of sessionCellEdits) {
      const cellRef = String(loc.cell_ref || '-').trim().toUpperCase();
      if (!cellRef || cellRef === '-') continue;
      const sig = `${loc.sheet_id}|${cellRef}|${loc.old_value ?? ''}|${loc.new_value ?? ''}|${loc.version}`;
      const prevSig = `${loc.sheet_id}|${cellRef}|${loc.old_value ?? ''}|${loc.new_value ?? ''}|${Math.max(0, loc.version - 1)}`;
      if (dedupSig.has(sig) || dedupSig.has(prevSig)) continue;
      dedupSig.add(sig);
      pushEntry({
        key: `loc_${loc.id}`,
        version: Number(loc.version || wbMeta.current_version),
        sheetId: String(loc.sheet_id || ''),
        sheetName: String(loc.sheet_name || loc.sheet_id || 'Sheet'),
        cellRef,
        opType: loc.op_type || 'cell_update',
        oldValue: loc.old_value ?? null,
        newValue: loc.new_value ?? null,
        actorName: loc.actor_name || 'You',
        createdDate: loc.created_date || 'Just now',
      });
    }

    for (const srv of serverNormalized) {
      pushEntry(srv);
    }

    return map;
  }, [sessionCellEdits, serverAuditItems, wbMeta.current_version]);

  const cellHistoryByKeyRef = useRef(cellHistoryByKey);
  cellHistoryByKeyRef.current = cellHistoryByKey;

  // Dismiss hover card whenever any modal, drawer, menu, or filter popover opens
  useEffect(() => {
    if (
      historyDrawerState.open ||
      filterPopoverCol !== null ||
      openMenu !== null ||
      showShareModal ||
      showShortcutsModal ||
      findModalState.open
    ) {
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      hoverCandidateKeyRef.current = null;
      setHoverHistoryCard(null);
    }
  }, [
    historyDrawerState.open,
    filterPopoverCol,
    openMenu,
    showShareModal,
    showShortcutsModal,
    findModalState.open,
  ]);

  // Dwell-to-preview cell edit history when cursor pauses over any cell with recorded updates
  useEffect(() => {
    const container = sheetContainerRef.current;
    if (!container) return;

    const clearHoverTimers = () => {
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      if (hoverHideTimerRef.current) {
        window.clearTimeout(hoverHideTimerRef.current);
        hoverHideTimerRef.current = null;
      }
    };

    const resolveHoveredCell = (clientX: number, clientY: number) => {
      const cellArea = container.querySelector<HTMLElement>('.fortune-cell-area');
      if (!cellArea) return null;
      const areaRect = cellArea.getBoundingClientRect();
      if (
        clientX < areaRect.left ||
        clientX > areaRect.right ||
        clientY < areaRect.top ||
        clientY > areaRect.bottom
      ) {
        return null;
      }

      const inputBox = container.querySelector<HTMLElement>('.luckysheet-input-box');
      if (inputBox && Number(inputBox.style.zIndex || -1) > 0) {
        return null;
      }

      const allSheets = wbRef.current?.getAllSheets() || [];
      const activeSheet =
        allSheets.find((s: any) => s?.id === activeSheetIdRef.current) || allSheets[0] || null;
      if (!activeSheet) return null;

      const sheetId = String(activeSheet.id || activeSheetIdRef.current || 'sheet_1');
      const sheetName = String(activeSheet.name || sheetId);

      let coords: { r: number; c: number } | null = null;
      let anchorRect: { left: number; top: number; right: number; bottom: number } = {
        left: clientX,
        top: clientY,
        right: clientX + 12,
        bottom: clientY + 20,
      };

      const selectedEl = container.querySelector<HTMLElement>('#luckysheet-cell-selected');
      if (selectedEl) {
        const selRect = selectedEl.getBoundingClientRect();
        const sel = selectionRef.current;
        const isSingleCell = sel.row[0] === sel.row[1] && sel.column[0] === sel.column[1];
        if (
          isSingleCell &&
          selRect.width > 0 &&
          selRect.height > 0 &&
          clientX >= selRect.left &&
          clientX <= selRect.right &&
          clientY >= selRect.top &&
          clientY <= selRect.bottom
        ) {
          coords = { r: sel.row[0], c: sel.column[0] };
          anchorRect = selRect;
        }
      }

      if (!coords) {
        coords = resolveCellCoordsFromPoint(
          activeSheet,
          clientX - areaRect.left,
          clientY - areaRect.top,
          cellArea.scrollLeft,
          cellArea.scrollTop,
        );
      }
      if (!coords) return null;

      const cellRef = `${colIndexToLetter(coords.c)}${coords.r + 1}`;
      const lookup = cellHistoryByKeyRef.current;
      const edits =
        lookup.get(`${sheetId}::${cellRef}`) ||
        lookup.get(`name:${sheetName.toLowerCase()}::${cellRef}`);

      if (!edits || edits.length === 0) return null;

      return { sheetId, sheetName, cellRef, edits, anchorRect };
    };

    const scheduleHoverCheck = (clientX: number, clientY: number) => {
      if (pointerInsideHoverCardRef.current) return;
      const hit = resolveHoveredCell(clientX, clientY);
      if (!hit) {
        if (hoverTimerRef.current) {
          window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        hoverCandidateKeyRef.current = null;
        if (!hoverHideTimerRef.current) {
          hoverHideTimerRef.current = window.setTimeout(() => {
            hoverHideTimerRef.current = null;
            if (!pointerInsideHoverCardRef.current) {
              setHoverHistoryCard(null);
            }
          }, 160);
        }
        return;
      }

      if (hoverHideTimerRef.current) {
        window.clearTimeout(hoverHideTimerRef.current);
        hoverHideTimerRef.current = null;
      }

      const candidateKey = `${hit.sheetId}::${hit.cellRef}`;
      if (hoverCandidateKeyRef.current === candidateKey) return;

      hoverCandidateKeyRef.current = candidateKey;
      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
      }

      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        const inputBox = container.querySelector<HTMLElement>('.luckysheet-input-box');
        if (inputBox && Number(inputBox.style.zIndex || -1) > 0) return;

        const containerRect = container.getBoundingClientRect();
        const cardW = 288;
        const cardH = 190;
        let left = hit.anchorRect.right - containerRect.left + 8;
        if (left + cardW > containerRect.width - 8) {
          left = hit.anchorRect.left - containerRect.left - cardW - 8;
        }
        left = Math.max(8, Math.min(left, Math.max(8, containerRect.width - cardW - 8)));

        let top = hit.anchorRect.top - containerRect.top;
        top = Math.max(8, Math.min(top, Math.max(8, containerRect.height - cardH - 8)));

        setHoverHistoryCard({
          sheetId: hit.sheetId,
          sheetName: hit.sheetName,
          cellRef: hit.cellRef,
          edits: hit.edits,
          activeIndex: 0,
          left,
          top,
        });
      }, 380);
    };

    const onMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-cell-hover-card="true"]')) return;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      scheduleHoverCheck(e.clientX, e.clientY);
    };

    let mouseUpTimer: number | null = null;
    const onMouseUp = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-cell-hover-card="true"]')) return;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      if (mouseUpTimer) window.clearTimeout(mouseUpTimer);
      mouseUpTimer = window.setTimeout(() => {
        mouseUpTimer = null;
        if (lastPointerRef.current) {
          scheduleHoverCheck(lastPointerRef.current.x, lastPointerRef.current.y);
        }
      }, 60);
    };

    const onMouseLeave = () => {
      clearHoverTimers();
      hoverCandidateKeyRef.current = null;
      if (!pointerInsideHoverCardRef.current) {
        setHoverHistoryCard(null);
      }
    };

    const dismissImmediately = () => {
      clearHoverTimers();
      hoverCandidateKeyRef.current = null;
      setHoverHistoryCard(null);
    };

    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseup', onMouseUp);
    container.addEventListener('mouseleave', onMouseLeave);
    container.addEventListener('scroll', dismissImmediately, true);
    container.addEventListener('wheel', dismissImmediately, { passive: true, capture: true });
    container.addEventListener('dblclick', dismissImmediately, true);
    container.addEventListener('keydown', dismissImmediately, true);

    return () => {
      clearHoverTimers();
      if (mouseUpTimer) window.clearTimeout(mouseUpTimer);
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseup', onMouseUp);
      container.removeEventListener('mouseleave', onMouseLeave);
      container.removeEventListener('scroll', dismissImmediately, true);
      container.removeEventListener('wheel', dismissImmediately, true);
      container.removeEventListener('dblclick', dismissImmediately, true);
      container.removeEventListener('keydown', dismissImmediately, true);
    };
  }, [renderKey, wbMeta.id]);

  const selectionStats = useMemo(() => {
    return computeSelectionStats(activeSheetObj, selectionBox);
  }, [activeSheetObj, selectionBox, saveState, renderKey]);

  const activeColBuckets = useMemo(() => {
    if (filterPopoverCol === null) return [];
    return getColumnUniqueValues(
      activeSheetObj,
      filterPopoverCol,
      activeTableBounds.headerRow,
      activeTableBounds.endRow,
    );
  }, [filterPopoverCol, activeSheetObj, activeTableBounds]);

  const activeColHeaderLabel = useMemo(() => {
    if (filterPopoverCol === null) return '';
    return getSheetCellDisplay(activeSheetObj, activeTableBounds.headerRow, filterPopoverCol);
  }, [filterPopoverCol, activeSheetObj, activeTableBounds]);

  const activeFilterEntries = Object.values(columnFilterRules);
  const totalDataRows = Math.max(0, activeTableBounds.endRow - activeTableBounds.headerRow);
  const shownDataRows = Math.max(0, totalDataRows - hiddenRowCount);

  const runMenuAction = (fn: () => void) => {
    setOpenMenu(null);
    fn();
    focusSheetGrid();
  };

  const renderMenuButton = (key: MenuKey, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setOpenMenu((prev) => (prev === key ? null : key))}
      onMouseEnter={() => {
        if (openMenu) setOpenMenu(key);
      }}
      className={`px-2 py-0.5 rounded text-xs font-medium transition ${openMenu === key ? 'bg-emerald-100 text-emerald-900' : 'text-slate-700 hover:bg-slate-200/70'
        }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col h-[calc(100vh-145px)] min-h-[600px] bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Row 1: Google Sheets Style Header + Title + Collaborators + Share/S3 Actions */}
      <div className="relative z-30 px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && !guestContext && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Vault
            </button>
          )}

          <div className="w-7 h-7 rounded-md bg-emerald-700 text-white flex items-center justify-center font-bold text-xs shadow-sm shrink-0">
            ⊞
          </div>

          <div className="min-w-0">
            {editingTitle && canRename ? (
              <input
                autoFocus
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleRenameSubmit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRenameSubmit();
                  if (e.key === 'Escape') {
                    setTitleDraft(wbMeta.title);
                    setEditingTitle(false);
                  }
                }}
                className="px-2 py-0.5 rounded border border-emerald-700 font-bold text-sm text-slate-900 bg-white w-72"
              />
            ) : (
              <h2
                onClick={() => canRename && setEditingTitle(true)}
                title={canRename ? 'Click to rename sheet' : wbMeta.title}
                className={`text-sm font-bold text-slate-900 truncate max-w-[340px] ${canRename ? 'cursor-pointer hover:text-emerald-800' : ''
                  }`}
              >
                {wbMeta.title}
              </h2>
            )}

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              {guestContext && (
                <span className="px-2 py-0.2 rounded bg-sky-100 text-sky-900 font-semibold">
                  Shared · {guestContext.email} ({guestContext.permission_label})
                </span>
              )}
              <span className="px-1.5 py-0.2 rounded bg-slate-200/70 text-slate-700 font-medium">
                {wbMeta.report_domain.replace(/_/g, ' ')}
              </span>
              {wbMeta.org_name && (
                <span className="px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 border border-sky-200 font-semibold">
                  {wbMeta.org_name}
                </span>
              )}
              <span className="font-mono">
                v{wbMeta.current_version} (S3 v{wbMeta.latest_s3_version})
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${saveState === 'error'
                  ? 'text-rose-600'
                  : saveState === 'dirty' || saveState === 'saving'
                    ? 'text-amber-600'
                    : 'text-emerald-700'
                  }`}
              >
                {saveState === 'saving' ? (
                  'Saving...'
                ) : saveState === 'dirty' ? (
                  'Unsaved edits'
                ) : saveState === 'error' ? (
                  'Save error'
                ) : (
                  <>
                    <Check className="w-3 h-3" /> Saved
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Live Collaborators + Primary Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {presences.length > 0 && (
            <div className="flex items-center -space-x-1.5 mr-1.5" title="Active collaborators">
              {presences.slice(0, 6).map((p) => (
                <div
                  key={p.emp_id}
                  style={{ backgroundColor: p.cursor_color }}
                  title={`${p.emp_name} (Cell ${p.active_cell || '-'})`}
                  className="w-7 h-7 rounded-full border-2 border-white text-white text-[10px] font-bold flex items-center justify-center shadow-sm"
                >
                  {(p.emp_name || 'E').slice(0, 2).toUpperCase()}
                </div>
              ))}
            </div>
          )}

          {!canEdit && (
            <span className="px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
              {wbMeta.is_locked ? 'Locked (Read-Only)' : `${wbMeta.permission_label} (Read-Only)`}
            </span>
          )}

          {canEdit && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => flushSave()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
              title="Sync edits to database immediately"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePublishS3Snapshot}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
              title="Save & publish new S3 version (Ctrl+S)"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {busyAction === 's3' ? 'Saving S3...' : 'Save S3 Version'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setHistoryDrawerState({ open: true, tab: 'versions', cellFilter: null })}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
          >
            <History className="w-3.5 h-3.5" />
            Versions
          </button>

          {!guestContext && (
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
          )}

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleDownload}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            .xlsx
          </button>

          {isOwner && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleToggleLock}
              title={wbMeta.is_locked ? 'Unlock Sheet' : 'Lock Sheet Against Edits'}
              className="p-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
            >
              {wbMeta.is_locked ? <Unlock className="w-3.5 h-3.5 text-amber-600" /> : <Lock className="w-3.5 h-3.5" />}
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDelete}
              title="Move Sheet to Trash"
              className="p-1.5 rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Google Sheets Menu Bar + Quick Filter / Sort / Find / Shortcuts Strip */}
      <div
        ref={menuBarRef}
        className="relative z-30 px-3 py-1 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs select-none"
      >
        <div className="flex items-center gap-0.5">
          {renderMenuButton('file', 'File')}
          {renderMenuButton('edit', 'Edit')}
          {renderMenuButton('view', 'View')}
          {renderMenuButton('insert', 'Insert')}
          {renderMenuButton('format', 'Format')}
          {renderMenuButton('data', 'Data')}
          {renderMenuButton('help', 'Help')}
        </div>

        {/* Direct Google Sheets Data & Productivity Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={handleSmartUndo}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium transition ${
                  historyCounts.undo > 0
                    ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                    : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                }`}
                title={`Undo (Ctrl+Z)${historyCounts.undo > 0 ? ` · ${historyCounts.undo} step(s)` : ''}`}
              >
                <Undo2 className="w-3 h-3" />
                Undo
              </button>
              <button
                type="button"
                onClick={handleSmartRedo}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium transition ${
                  historyCounts.redo > 0
                    ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                    : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                }`}
                title={`Redo (Ctrl+Y / Ctrl+Shift+Z)${historyCounts.redo > 0 ? ` · ${historyCounts.redo} step(s)` : ''}`}
              >
                <Redo2 className="w-3 h-3" />
                Redo
              </button>
            </>
          )}

          <button
            type="button"
            onClick={openCellHistoryForActiveCell}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-sky-50 hover:border-sky-300 text-slate-700 text-[11px] font-medium"
            title={`Show edit history for active cell ${activeCellLabel} (Ctrl+Alt+H)`}
          >
            <History className="w-3 h-3 text-sky-700" />
            Cell {activeCellLabel}
          </button>

          <button
            type="button"
            onClick={handleToggleFilter}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold transition ${filterRange
              ? 'bg-emerald-700 border-emerald-700 text-white'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            title="Create or turn off table Auto-Filter (Ctrl+Shift+L)"
          >
            {filterRange ? <FilterX className="w-3 h-3" /> : <Filter className="w-3 h-3 text-emerald-700" />}
            {filterRange ? 'Filter On' : 'Create Filter'}
          </button>

          <button
            type="button"
            onClick={() => setFilterPopoverCol(activeColIndex)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-400 text-slate-700 text-[11px] font-semibold"
            title={`Filter or sort values in Column ${colIndexToLetter(activeColIndex)}`}
          >
            <Filter className="w-3 h-3 text-emerald-700" />
            Filter Col {colIndexToLetter(activeColIndex)}
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => handleSortColumn(activeColIndex, 'asc')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium"
                title={`Sort Sheet by Column ${colIndexToLetter(activeColIndex)} (A → Z)`}
              >
                <ArrowDownAZ className="w-3 h-3 text-emerald-700" />
                A→Z
              </button>
              <button
                type="button"
                onClick={() => handleSortColumn(activeColIndex, 'desc')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium"
                title={`Sort Sheet by Column ${colIndexToLetter(activeColIndex)} (Z → A)`}
              >
                <ArrowUpZA className="w-3 h-3 text-emerald-700" />
                Z→A
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setFindModalState({ open: true, replaceMode: false })}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium"
            title="Find & Replace (Ctrl+F / Ctrl+H)"
          >
            <Search className="w-3 h-3" />
            Find
          </button>

          <button
            type="button"
            onClick={() => setShowShortcutsModal(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium"
            title="Google Sheets Shortcuts (Ctrl+/)"
          >
            <Keyboard className="w-3 h-3" />
            Shortcuts
          </button>

          <button
            type="button"
            onClick={handleManualReload}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px]"
            title="Reload latest sheet from server"
          >
            <RefreshCw className={`w-3 h-3 ${busyAction === 'reload' ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Dropdown Menus */}
        {openMenu && (
          <div className="absolute left-3 top-full mt-0.5 z-50 w-64 bg-white rounded-lg border border-slate-200 shadow-xl py-1.5 text-xs">
            {openMenu === 'file' && (
              <>
                {canEdit && (
                  <MenuItem label="Save S3 Version" shortcut="Ctrl+S" onClick={() => runMenuAction(handlePublishS3Snapshot)} />
                )}
                {!guestContext && (
                  <MenuItem label="Share Sheet" onClick={() => runMenuAction(() => setShowShareModal(true))} />
                )}
                {!guestContext && (
                  <MenuItem label="Make a Copy" onClick={() => runMenuAction(handleDuplicate)} />
                )}
                <MenuItem label="Download Microsoft Excel (.xlsx)" onClick={() => runMenuAction(handleDownload)} />
                <MenuItem
                  label="Version History & Cell Changes"
                  onClick={() => runMenuAction(() => setHistoryDrawerState({ open: true, tab: 'versions', cellFilter: null }))}
                />
                <MenuItem label="Reload Latest" onClick={() => runMenuAction(handleManualReload)} />
              </>
            )}

            {openMenu === 'edit' && (
              <>
                <MenuItem label="Undo" shortcut="Ctrl+Z" disabled={!canEdit} onClick={() => runMenuAction(handleSmartUndo)} />
                <MenuItem label="Redo" shortcut="Ctrl+Y" disabled={!canEdit} onClick={() => runMenuAction(handleSmartRedo)} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem
                  label={`Show Cell ${activeCellLabel} Edit History`}
                  shortcut="Ctrl+Alt+H"
                  onClick={() => {
                    setOpenMenu(null);
                    openCellHistoryForActiveCell();
                  }}
                />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem label="Paste Values Only" shortcut="Ctrl+Shift+V" disabled={!canEdit} onClick={() => runMenuAction(handlePasteValuesOnly)} />
                <MenuItem
                  label="Find and Replace"
                  shortcut="Ctrl+H"
                  onClick={() => runMenuAction(() => setFindModalState({ open: true, replaceMode: true }))}
                />
                <MenuItem
                  label="Clear Selected Cells"
                  shortcut="Del"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      for (let r = sel.row[0]; r <= sel.row[1]; r += 1) {
                        for (let c = sel.column[0]; c <= sel.column[1]; c += 1) {
                          wbRef.current?.clearCell(r, c);
                        }
                      }
                      scheduleDebouncedSave();
                    })
                  }
                />
              </>
            )}

            {openMenu === 'view' && (
              <>
                <MenuItem label="Freeze Header Row" onClick={() => runMenuAction(() => handleFreeze('header'))} />
                <MenuItem label="Freeze First Column (A)" onClick={() => runMenuAction(() => handleFreeze('col1'))} />
                <MenuItem label="Freeze Up To Active Cell" onClick={() => runMenuAction(() => handleFreeze('cell'))} />
                <MenuItem label="Unfreeze Rows & Columns" onClick={() => runMenuAction(() => handleFreeze('unfreeze'))} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem
                  label={`${showFormulaBar ? '✓ ' : ''}Formula Bar`}
                  onClick={() => runMenuAction(() => setShowFormulaBar((v) => !v))}
                />
                <MenuItem
                  label={`${showToolbar ? '✓ ' : ''}Formatting Toolbar`}
                  onClick={() => runMenuAction(() => setShowToolbar((v) => !v))}
                />
              </>
            )}

            {openMenu === 'insert' && (
              <>
                <MenuItem
                  label="Row Above"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      wbRef.current?.insertRowOrColumn('row', sel.row[0], 1, 'lefttop');
                      scheduleDebouncedSave();
                    })
                  }
                />
                <MenuItem
                  label="Row Below"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      wbRef.current?.insertRowOrColumn('row', sel.row[1], 1, 'rightbottom');
                      scheduleDebouncedSave();
                    })
                  }
                />
                <MenuItem
                  label="Column Left"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      wbRef.current?.insertRowOrColumn('column', sel.column[0], 1, 'lefttop');
                      scheduleDebouncedSave();
                    })
                  }
                />
                <MenuItem
                  label="Column Right"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      wbRef.current?.insertRowOrColumn('column', sel.column[1], 1, 'rightbottom');
                      scheduleDebouncedSave();
                    })
                  }
                />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem
                  label="Delete Selected Row(s)"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      wbRef.current?.deleteRowOrColumn('row', sel.row[0], sel.row[1]);
                      scheduleDebouncedSave();
                    })
                  }
                />
                <MenuItem
                  label="Delete Selected Column(s)"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      const sel = getActiveSelection();
                      wbRef.current?.deleteRowOrColumn('column', sel.column[0], sel.column[1]);
                      scheduleDebouncedSave();
                    })
                  }
                />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem
                  label="New Sheet Tab"
                  disabled={!canEdit}
                  onClick={() =>
                    runMenuAction(() => {
                      wbRef.current?.addSheet();
                      scheduleDebouncedSave();
                    })
                  }
                />
                <MenuItem label="Insert Today's Date" shortcut="Ctrl+;" disabled={!canEdit} onClick={() => runMenuAction(() => handleInsertCurrentDateOrTime(false))} />
              </>
            )}

            {openMenu === 'format' && (
              <>
                <MenuItem label="Bold" shortcut="Ctrl+B" disabled={!canEdit} onClick={() => runMenuAction(() => toggleFormatAttr('bl', 'Bold'))} />
                <MenuItem label="Italic" shortcut="Ctrl+I" disabled={!canEdit} onClick={() => runMenuAction(() => toggleFormatAttr('it', 'Italic'))} />
                <MenuItem label="Underline" shortcut="Ctrl+U" disabled={!canEdit} onClick={() => runMenuAction(() => toggleFormatAttr('un', 'Underline'))} />
                <MenuItem label="Strikethrough" shortcut="Alt+Shift+5" disabled={!canEdit} onClick={() => runMenuAction(() => toggleFormatAttr('cl', 'Strikethrough'))} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem label="Align Left" disabled={!canEdit} onClick={() => runMenuAction(() => applyAlignment(1, 'Left'))} />
                <MenuItem label="Align Center" shortcut="Ctrl+Shift+E" disabled={!canEdit} onClick={() => runMenuAction(() => applyAlignment(0, 'Center'))} />
                <MenuItem label="Align Right" disabled={!canEdit} onClick={() => runMenuAction(() => applyAlignment(2, 'Right'))} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem label="Number (#,##0.00)" shortcut="Ctrl+Shift+1" disabled={!canEdit} onClick={() => runMenuAction(() => applyNumberFormat('#,##0.00', 'n', 'Number'))} />
                <MenuItem label="Currency (₹#,##0.00)" shortcut="Ctrl+Shift+4" disabled={!canEdit} onClick={() => runMenuAction(() => applyNumberFormat('₹#,##0.00', 'n', 'Currency'))} />
                <MenuItem label="Percent (0.00%)" shortcut="Ctrl+Shift+5" disabled={!canEdit} onClick={() => runMenuAction(() => applyNumberFormat('0.00%', 'n', 'Percent'))} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem label="Clear Formatting" shortcut="Ctrl+\\" disabled={!canEdit} onClick={() => runMenuAction(handleClearFormatting)} />
              </>
            )}

            {openMenu === 'data' && (
              <>
                <MenuItem
                  label={filterRange ? 'Remove Filter' : 'Create Filter'}
                  shortcut="Ctrl+Shift+L"
                  onClick={() => runMenuAction(handleToggleFilter)}
                />
                <MenuItem
                  label={`Filter Column ${colIndexToLetter(activeColIndex)} Values...`}
                  onClick={() => runMenuAction(() => setFilterPopoverCol(activeColIndex))}
                />
                <MenuItem label="Clear All Filters" onClick={() => runMenuAction(handleClearAllFilters)} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem label={`Sort Column ${colIndexToLetter(activeColIndex)} A → Z`} disabled={!canEdit} onClick={() => runMenuAction(() => handleSortColumn(activeColIndex, 'asc'))} />
                <MenuItem label={`Sort Column ${colIndexToLetter(activeColIndex)} Z → A`} disabled={!canEdit} onClick={() => runMenuAction(() => handleSortColumn(activeColIndex, 'desc'))} />
                <div className="my-1 border-t border-slate-100" />
                <MenuItem label="Remove Duplicate Rows" disabled={!canEdit} onClick={() => runMenuAction(handleRemoveDuplicates)} />
                <MenuItem label="Trim Whitespace" disabled={!canEdit} onClick={() => runMenuAction(handleTrimWhitespace)} />
              </>
            )}

            {openMenu === 'help' && (
              <MenuItem
                label="Keyboard Shortcuts Guide"
                shortcut="Ctrl+/"
                onClick={() => runMenuAction(() => setShowShortcutsModal(true))}
              />
            )}
          </div>
        )}
      </div>

      {/* Active Filter Status Strip */}
      {(filterRange || activeFilterEntries.length > 0) && (
        <div className="relative z-20 px-3.5 py-1.5 bg-emerald-50 border-b border-emerald-200 text-[11px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold inline-flex items-center gap-1">
              <Filter className="w-3 h-3 text-emerald-700" />
              Filter Range: {colIndexToLetter(activeTableBounds.startCol)}
              {activeTableBounds.headerRow + 1}:{colIndexToLetter(activeTableBounds.endCol)}
              {activeTableBounds.endRow + 1}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white border border-emerald-200 font-medium tabular-nums">
              Showing {shownDataRows} of {totalDataRows} rows
            </span>
            {activeFilterEntries.map((rule) => (
              <button
                key={rule.colIndex}
                type="button"
                onClick={() => setFilterPopoverCol(rule.colIndex)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-700 text-white font-medium hover:bg-emerald-800"
              >
                Col {colIndexToLetter(rule.colIndex)} filtered
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {activeFilterEntries.length > 0 && (
              <button type="button" onClick={handleClearAllFilters} className="font-semibold text-emerald-800 hover:underline">
                Reset filter values
              </button>
            )}
            <button type="button" onClick={handleToggleFilter} className="font-semibold text-rose-700 hover:underline">
              Turn off filter
            </button>
          </div>
        </div>
      )}

      {/* Notices / Errors */}
      {wbMeta.truncated && (
        <div className="px-4 py-1.5 bg-amber-50 border-b border-amber-200 text-amber-800 text-[11px] flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Large workbook preview is capped at 10,000 rows per sheet for fast browser performance. Download `.xlsx` for full S3 rows.
        </div>
      )}

      {toastMsg && (
        <div className="px-4 py-1.5 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-[11px] font-medium">
          {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-1.5 bg-rose-50 border-b border-rose-200 text-rose-700 text-[11px] flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* FortuneSheet Canvas */}
      <div
        ref={sheetContainerRef}
        onClickCapture={handleCanvasClickCapture}
        className="flex-1 w-full relative z-10 isolate overflow-hidden"
      >
        <Workbook
          key={`${wbMeta.id}-${renderKey}`}
          ref={wbRef}
          data={sheetData}
          allowEdit={canEdit}
          showToolbar={canEdit && showToolbar}
          showFormulaBar={showFormulaBar}
          showSheetTabs={true}
          onOp={handleWorkbookOp}
          onChange={handleWorkbookChange}
          hooks={workbookHooks}
        />

        {/* Google Sheets Style Cell Edit History Hover Card */}
        {hoverHistoryCard && hoverHistoryCard.edits.length > 0 && (() => {
          const idx = Math.min(hoverHistoryCard.activeIndex, hoverHistoryCard.edits.length - 1);
          const entry = hoverHistoryCard.edits[idx];
          const initials = (entry.actorName || 'U').slice(0, 2).toUpperCase();
          const changeVerb =
            entry.oldValue === null && entry.newValue !== null
              ? 'Added'
              : entry.newValue === null
                ? 'Cleared'
                : 'Replaced';

          return (
            <div
              data-cell-hover-card="true"
              style={{ left: hoverHistoryCard.left, top: hoverHistoryCard.top }}
              onMouseEnter={() => {
                pointerInsideHoverCardRef.current = true;
                if (hoverHideTimerRef.current) {
                  window.clearTimeout(hoverHideTimerRef.current);
                  hoverHideTimerRef.current = null;
                }
              }}
              onMouseLeave={() => {
                pointerInsideHoverCardRef.current = false;
                hoverHideTimerRef.current = window.setTimeout(() => {
                  hoverHideTimerRef.current = null;
                  setHoverHistoryCard(null);
                }, 180);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="absolute z-40 w-72 bg-white rounded-lg border border-slate-200 shadow-xl text-xs overflow-hidden"
            >
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="font-mono font-bold text-slate-800 truncate">
                    {hoverHistoryCard.sheetName} ! {hoverHistoryCard.cellRef}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-semibold">
                    v{entry.version}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {hoverHistoryCard.edits.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={idx >= hoverHistoryCard.edits.length - 1}
                        onClick={() =>
                          setHoverHistoryCard((prev) =>
                            prev ? { ...prev, activeIndex: Math.min(prev.edits.length - 1, idx + 1) } : null,
                          )
                        }
                        title="Older edit"
                        className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-600"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-1 text-[10px] font-mono text-slate-500">
                        {idx + 1}/{hoverHistoryCard.edits.length}
                      </span>
                      <button
                        type="button"
                        disabled={idx <= 0}
                        onClick={() =>
                          setHoverHistoryCard((prev) =>
                            prev ? { ...prev, activeIndex: Math.max(0, idx - 1) } : null,
                          )
                        }
                        title="Newer edit"
                        className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-600"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      pointerInsideHoverCardRef.current = false;
                      setHoverHistoryCard(null);
                    }}
                    className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700 ml-0.5"
                    title="Close"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">
                      {entry.actorName} {entry.actorCode ? `(${entry.actorCode})` : ''}
                    </div>
                    <div className="text-[10px] text-slate-500">{entry.createdDate || 'Recent edit'}</div>
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    {changeVerb}
                  </div>
                  <div className="text-[11px] font-mono break-all">
                    <span className="text-rose-600 line-through mr-2">{entry.oldValue ?? '∅'}</span>
                    <span className="text-emerald-700 font-semibold">→ {entry.newValue ?? '∅'}</span>
                  </div>
                </div>
              </div>

              <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <span className="text-[10px] text-slate-500">
                  {hoverHistoryCard.edits.length} total edit{hoverHistoryCard.edits.length === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const sheetName = hoverHistoryCard.sheetName;
                    const cellRef = hoverHistoryCard.cellRef;
                    pointerInsideHoverCardRef.current = false;
                    setHoverHistoryCard(null);
                    setHistoryDrawerState({
                      open: true,
                      tab: 'cell_history',
                      cellFilter: { sheetName, cellRef },
                    });
                  }}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  View full cell history →
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Row 4: Google Sheets Live Bottom Status & Aggregator Bar */}
      <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex items-center gap-3">
          <span className="font-mono font-semibold text-slate-800 px-1.5 py-0.5 rounded bg-white border border-slate-200">
            {formatRangeLabel(selectionBox)}
          </span>
          <span>
            Table: {totalDataRows} rows · Press <kbd className="px-1 py-0.2 rounded bg-slate-200/80 font-mono">Ctrl+Shift+L</kbd> to filter or{' '}
            <kbd className="px-1 py-0.2 rounded bg-slate-200/80 font-mono">Ctrl+/</kbd> for shortcuts
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          {selectionStats.cellCount > 1 && (
            <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
              Count: <strong>{selectionStats.nonEmptyCount}</strong>
            </span>
          )}
          {selectionStats.numericCount > 1 && (
            <>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                Sum: <strong>{selectionStats.sum.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Avg: <strong>{selectionStats.avg.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Min: <strong>{selectionStats.min.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Max: <strong>{selectionStats.max.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Popovers & Modals */}
      {filterPopoverCol !== null && (
        <ColumnFilterPopover
          colIndex={filterPopoverCol}
          headerLabel={activeColHeaderLabel}
          buckets={activeColBuckets}
          initialRule={columnFilterRules[filterPopoverCol]}
          canEdit={canEdit}
          onSort={handleSortColumn}
          onApply={handleApplyColumnFilter}
          onClose={() => {
            setFilterPopoverCol(null);
            focusSheetGrid();
          }}
        />
      )}

      {findModalState.open && (
        <SheetFindReplaceModal
          initialReplaceMode={findModalState.replaceMode}
          canEdit={canEdit}
          matches={findMatches}
          activeMatchIndex={activeMatchIdx}
          onSearchChange={handleFindSearchChange}
          onStepMatch={handleStepFindMatch}
          onReplaceCurrent={handleReplaceCurrentMatch}
          onReplaceAll={handleReplaceAllMatches}
          onClose={() => {
            setFindModalState({ open: false, replaceMode: false });
            focusSheetGrid();
          }}
        />
      )}

      {showShortcutsModal && (
        <SheetShortcutsModal
          onClose={() => {
            setShowShortcutsModal(false);
            focusSheetGrid();
          }}
        />
      )}

      {showShareModal && (
        <ShareWorkbookModal
          workbook={wbMeta}
          onClose={() => setShowShareModal(false)}
          onVisibilityUpdated={(vis, visLabel) =>
            setWbMeta((prev) => ({ ...prev, visibility: vis, visibility_label: visLabel }))
          }
        />
      )}

      {historyDrawerState.open && (
        <VersionAuditDrawer
          workbook={wbMeta}
          guestContext={guestContext}
          initialTab={historyDrawerState.tab}
          initialCellFilter={historyDrawerState.cellFilter}
          recentLocalEdits={sessionCellEdits}
          onJumpToCell={handleJumpToCell}
          onClose={() => {
            setHistoryDrawerState((prev) => ({ ...prev, open: false }));
            focusSheetGrid();
          }}
          onRestored={(restoredWb) => onOpenDifferentWorkbook?.(restoredWb)}
        />
      )}
    </div>
  );
};

const MenuItem: React.FC<{
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}> = ({ label, shortcut, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="w-full px-3 py-1.5 text-left flex items-center justify-between gap-4 hover:bg-emerald-50 text-slate-700 disabled:opacity-40 disabled:pointer-events-none"
  >
    <span>{label}</span>
    {shortcut && <span className="text-[10px] font-mono text-slate-400">{shortcut}</span>}
  </button>
);
