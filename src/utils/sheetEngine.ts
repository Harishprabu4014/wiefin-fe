export interface CompactCellEntry {
  r: number;
  c: number;
  v: Record<string, any>;
}

export interface CompactSheet {
  id: string;
  name: string;
  order: number;
  status: number;
  row: number;
  column: number;
  celldata: CompactCellEntry[];
  config: Record<string, any>;
  frozen?: any;
}

export interface CompactCellOp {
  sheet_id: string;
  r: number;
  c: number;
  v: Record<string, any> | null;
}

export interface SheetSelectionBox {
  row: [number, number];
  column: [number, number];
  row_focus?: number;
  column_focus?: number;
}

export interface TableFilterRange {
  headerRow: number;
  endRow: number;
  startCol: number;
  endCol: number;
}

export interface SelectionStats {
  cellCount: number;
  nonEmptyCount: number;
  numericCount: number;
  sum: number;
  avg: number;
  min: number;
  max: number;
}

export interface ColumnValueBucket {
  value: string;
  label: string;
  rows: number[];
  count: number;
}

export type FilterConditionType =
  | 'none'
  | 'contains'
  | 'not_contains'
  | 'equals'
  | 'not_equals'
  | 'starts_with'
  | 'ends_with'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'is_empty'
  | 'is_not_empty';

export interface ColumnFilterRule {
  colIndex: number;
  condition: FilterConditionType;
  conditionValue: string;
  excludedValues: string[];
}

export interface FindMatch {
  r: number;
  c: number;
  display: string;
}

export interface DetailedCellChange {
  sheetId: string;
  sheetName: string;
  r: number;
  c: number;
  cellRef: string;
  beforeCell: Record<string, any> | null;
  afterCell: Record<string, any> | null;
  oldDisplay: string;
  newDisplay: string;
}

const ALLOWED_CELL_KEYS = [
  'v',
  'm',
  'f',
  'ct',
  'bl',
  'it',
  'cl',
  'un',
  'fc',
  'bg',
  'ff',
  'fs',
  'ht',
  'vt',
  'tb',
  'mc',
] as const;

export function colIndexToLetter(c: number): string {
  let n = c + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out || 'A';
}

export function cellRefToCoords(cellRef: string): { r: number; c: number } | null {
  const m = String(cellRef || '')
    .trim()
    .toUpperCase()
    .match(/^([A-Z]+)(\d+)$/);
  if (!m) return null;
  const colLetters = m[1];
  const rowNum = parseInt(m[2], 10);
  if (!Number.isFinite(rowNum) || rowNum < 1) return null;
  let col = 0;
  for (let i = 0; i < colLetters.length; i += 1) {
    col = col * 26 + (colLetters.charCodeAt(i) - 64);
  }
  return { r: rowNum - 1, c: col - 1 };
}

export function formatRangeLabel(range: SheetSelectionBox): string {
  const r0 = range.row[0];
  const r1 = range.row[1];
  const c0 = range.column[0];
  const c1 = range.column[1];
  const start = `${colIndexToLetter(c0)}${r0 + 1}`;
  if (r0 === r1 && c0 === c1) return start;
  return `${start}:${colIndexToLetter(c1)}${r1 + 1}`;
}

function hasMeaningfulValue(val: any): boolean {
  return val !== undefined && val !== null && val !== '';
}

export function cleanCellValue(rawCell: any): Record<string, any> | null {
  if (rawCell === null || rawCell === undefined) return null;
  if (typeof rawCell !== 'object') {
    if (rawCell === '') return null;
    return { v: rawCell, m: String(rawCell) };
  }
  const hasContent =
    hasMeaningfulValue(rawCell.v) ||
    hasMeaningfulValue(rawCell.m) ||
    hasMeaningfulValue(rawCell.f) ||
    Boolean(rawCell.bl) ||
    Boolean(rawCell.it) ||
    hasMeaningfulValue(rawCell.fc) ||
    hasMeaningfulValue(rawCell.bg) ||
    Boolean(rawCell.mc) ||
    Boolean(rawCell.ct);
  if (!hasContent) return null;

  const cleaned: Record<string, any> = {};
  for (const key of ALLOWED_CELL_KEYS) {
    if (hasMeaningfulValue(rawCell[key])) {
      cleaned[key] = rawCell[key];
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export function compactSheetsForTransport(rawSheets: any[]): CompactSheet[] {
  if (!Array.isArray(rawSheets)) return [];
  return rawSheets
    .filter((s) => s && typeof s === 'object')
    .map((s, idx) => {
      const celldata: CompactCellEntry[] = [];
      if (Array.isArray(s.data)) {
        for (let r = 0; r < s.data.length; r += 1) {
          const rowArr = s.data[r];
          if (!Array.isArray(rowArr)) continue;
          for (let c = 0; c < rowArr.length; c += 1) {
            const cleaned = cleanCellValue(rowArr[c]);
            if (cleaned) {
              celldata.push({ r, c, v: cleaned });
            }
          }
        }
      } else if (Array.isArray(s.celldata)) {
        for (const item of s.celldata) {
          if (!item || typeof item.r !== 'number' || typeof item.c !== 'number') continue;
          const cleaned = cleanCellValue(item.v);
          if (cleaned) {
            celldata.push({ r: item.r, c: item.c, v: cleaned });
          }
        }
      }
      celldata.sort((a, b) => a.r - b.r || a.c - b.c);

      const rawConfig = s.config && typeof s.config === 'object' ? s.config : {};
      // Strip transient rowhidden view state so local column filters don't trigger /ops saves or hide rows for others.
      const { rowhidden: _ignoredRowHidden, ...persistedConfig } = rawConfig;

      const compact: CompactSheet = {
        id: String(s.id || `sheet_${idx + 1}`),
        name: String(s.name || `Sheet${idx + 1}`),
        order: typeof s.order === 'number' ? s.order : idx,
        status: typeof s.status === 'number' ? s.status : idx === 0 ? 1 : 0,
        row: typeof s.row === 'number' ? s.row : 40,
        column: typeof s.column === 'number' ? s.column : 16,
        celldata,
        config: persistedConfig,
      };
      if (s.frozen) {
        compact.frozen = s.frozen;
      }
      return compact;
    });
}

export function diffCompactSheetsToOps(
  prevSheets: CompactSheet[],
  nextSheets: CompactSheet[],
): { changed: boolean; useOps: boolean; ops: CompactCellOp[] } {
  if (prevSheets.length !== nextSheets.length) {
    return { changed: true, useOps: false, ops: [] };
  }

  const ops: CompactCellOp[] = [];
  for (let i = 0; i < nextSheets.length; i += 1) {
    const prev = prevSheets[i];
    const next = nextSheets[i];
    if (
      prev.id !== next.id ||
      prev.name !== next.name ||
      prev.order !== next.order ||
      JSON.stringify(prev.config || {}) !== JSON.stringify(next.config || {}) ||
      JSON.stringify(prev.frozen || null) !== JSON.stringify(next.frozen || null)
    ) {
      return { changed: true, useOps: false, ops: [] };
    }

    const prevMap = new Map<string, Record<string, any>>();
    for (const entry of prev.celldata) {
      prevMap.set(`${entry.r}:${entry.c}`, entry.v);
    }
    const nextMap = new Map<string, Record<string, any>>();
    for (const entry of next.celldata) {
      nextMap.set(`${entry.r}:${entry.c}`, entry.v);
    }

    const allCoords = new Set<string>([...prevMap.keys(), ...nextMap.keys()]);
    for (const coord of allCoords) {
      const prevV = prevMap.get(coord) ?? null;
      const nextV = nextMap.get(coord) ?? null;
      if (JSON.stringify(prevV) !== JSON.stringify(nextV)) {
        const [rStr, cStr] = coord.split(':');
        ops.push({
          sheet_id: next.id,
          r: Number(rStr),
          c: Number(cStr),
          v: nextV,
        });
        if (ops.length > 200) {
          return { changed: true, useOps: false, ops: [] };
        }
      }
    }
  }

  if (ops.length === 0) {
    return { changed: false, useOps: true, ops: [] };
  }
  return { changed: true, useOps: true, ops };
}

function cloneCellOrNull(cell: Record<string, any> | null | undefined): Record<string, any> | null {
  if (!cell) return null;
  return JSON.parse(JSON.stringify(cell));
}

export function diffCompactSheetsDetailed(
  prevSheets: CompactSheet[],
  nextSheets: CompactSheet[],
  maxChanges = 500,
): DetailedCellChange[] {
  if (!Array.isArray(prevSheets) || !Array.isArray(nextSheets)) return [];
  const prevById = new Map<string, CompactSheet>();
  for (const s of prevSheets) {
    if (s?.id) prevById.set(s.id, s);
  }

  const changes: DetailedCellChange[] = [];
  for (const next of nextSheets) {
    const prev = prevById.get(next.id);
    if (!prev) continue;

    const prevMap = new Map<string, Record<string, any>>();
    for (const entry of prev.celldata || []) {
      prevMap.set(`${entry.r}:${entry.c}`, entry.v);
    }
    const nextMap = new Map<string, Record<string, any>>();
    for (const entry of next.celldata || []) {
      nextMap.set(`${entry.r}:${entry.c}`, entry.v);
    }

    const allCoords = new Set<string>([...prevMap.keys(), ...nextMap.keys()]);
    for (const coord of allCoords) {
      const prevV = prevMap.get(coord) ?? null;
      const nextV = nextMap.get(coord) ?? null;
      if (JSON.stringify(prevV) !== JSON.stringify(nextV)) {
        const [rStr, cStr] = coord.split(':');
        const r = Number(rStr);
        const c = Number(cStr);
        changes.push({
          sheetId: next.id,
          sheetName: next.name || next.id,
          r,
          c,
          cellRef: `${colIndexToLetter(c)}${r + 1}`,
          beforeCell: cloneCellOrNull(prevV),
          afterCell: cloneCellOrNull(nextV),
          oldDisplay: prevV ? String(prevV.m ?? prevV.v ?? prevV.f ?? '') : '',
          newDisplay: nextV ? String(nextV.m ?? nextV.v ?? nextV.f ?? '') : '',
        });
        if (changes.length >= maxChanges) {
          return changes;
        }
      }
    }
  }
  return changes;
}

function buildCellLookup(sheet: any): {
  getCell: (r: number, c: number) => any;
  populatedRows: Map<number, number[]>;
  maxRow: number;
  maxCol: number;
} {
  const populatedRows = new Map<number, number[]>();
  let maxRow = 0;
  let maxCol = 0;

  if (sheet && Array.isArray(sheet.data)) {
    const data2d: any[][] = sheet.data;
    for (let r = 0; r < data2d.length; r += 1) {
      const rowArr = data2d[r];
      if (!Array.isArray(rowArr)) continue;
      for (let c = 0; c < rowArr.length; c += 1) {
        const cell = rowArr[c];
        if (cell !== null && cell !== undefined && (typeof cell !== 'object' || hasMeaningfulValue(cell.v) || hasMeaningfulValue(cell.m) || hasMeaningfulValue(cell.f))) {
          maxRow = Math.max(maxRow, r);
          maxCol = Math.max(maxCol, c);
          const cols = populatedRows.get(r);
          if (cols) cols.push(c);
          else populatedRows.set(r, [c]);
        }
      }
    }
    return {
      getCell: (r: number, c: number) => (data2d[r] ? data2d[r][c] ?? null : null),
      populatedRows,
      maxRow,
      maxCol,
    };
  }

  const map = new Map<string, any>();
  const celldata = sheet && Array.isArray(sheet.celldata) ? sheet.celldata : [];
  for (const entry of celldata) {
    if (!entry || typeof entry.r !== 'number' || typeof entry.c !== 'number') continue;
    const cell = entry.v;
    if (cell !== null && cell !== undefined && (typeof cell !== 'object' || hasMeaningfulValue(cell.v) || hasMeaningfulValue(cell.m) || hasMeaningfulValue(cell.f))) {
      map.set(`${entry.r}:${entry.c}`, cell);
      maxRow = Math.max(maxRow, entry.r);
      maxCol = Math.max(maxCol, entry.c);
      const cols = populatedRows.get(entry.r);
      if (cols) cols.push(entry.c);
      else populatedRows.set(entry.r, [entry.c]);
    }
  }
  return {
    getCell: (r: number, c: number) => map.get(`${r}:${c}`) ?? null,
    populatedRows,
    maxRow,
    maxCol,
  };
}

export function getSheetCellRaw(sheet: any, r: number, c: number): any {
  if (!sheet) return null;
  if (Array.isArray(sheet.data)) {
    return sheet.data[r]?.[c] ?? null;
  }
  if (Array.isArray(sheet.celldata)) {
    const found = sheet.celldata.find((item: any) => item && item.r === r && item.c === c);
    return found ? found.v ?? null : null;
  }
  return null;
}

export function extractCellDisplay(rawCell: any): string {
  if (rawCell === null || rawCell === undefined) return '';
  if (typeof rawCell !== 'object') return String(rawCell);
  if (hasMeaningfulValue(rawCell.m)) return String(rawCell.m);
  if (hasMeaningfulValue(rawCell.v)) return String(rawCell.v);
  if (hasMeaningfulValue(rawCell.f)) return String(rawCell.f);
  return '';
}

export function getSheetCellDisplay(sheet: any, r: number, c: number): string {
  return extractCellDisplay(getSheetCellRaw(sheet, r, c));
}

export function getPopulatedBounds(sheet: any): { maxRow: number; maxCol: number } {
  const { maxRow, maxCol } = buildCellLookup(sheet);
  return { maxRow, maxCol };
}

export function detectTableFilterRange(sheet: any, preferredHeaderRow?: number): TableFilterRange {
  const { populatedRows, maxRow } = buildCellLookup(sheet);
  if (populatedRows.size === 0) {
    const baseRow = typeof preferredHeaderRow === 'number' && preferredHeaderRow >= 0 ? preferredHeaderRow : 0;
    return {
      headerRow: baseRow,
      endRow: Math.max(baseRow + 1, 10),
      startCol: 0,
      endCol: Math.max(0, Math.min(10, (sheet?.column || 10) - 1)),
    };
  }

  let headerRow = 0;
  if (
    typeof preferredHeaderRow === 'number' &&
    preferredHeaderRow >= 0 &&
    (populatedRows.get(preferredHeaderRow)?.length || 0) >= 2
  ) {
    headerRow = preferredHeaderRow;
  } else {
    const sortedRows = Array.from(populatedRows.keys()).sort((a, b) => a - b);
    const multiColHeader = sortedRows.find((r) => (populatedRows.get(r)?.length || 0) >= 2);
    if (multiColHeader !== undefined) {
      headerRow = multiColHeader;
    } else if (typeof preferredHeaderRow === 'number' && preferredHeaderRow >= 0) {
      headerRow = preferredHeaderRow;
    } else {
      headerRow = sortedRows[0] ?? 0;
    }
  }

  let startCol = Number.MAX_SAFE_INTEGER;
  let endCol = 0;
  for (const [r, cols] of populatedRows.entries()) {
    if (r < headerRow) continue;
    for (const c of cols) {
      startCol = Math.min(startCol, c);
      endCol = Math.max(endCol, c);
    }
  }
  if (startCol === Number.MAX_SAFE_INTEGER) {
    startCol = 0;
  }

  const endRow = Math.max(headerRow + 1, maxRow);
  return {
    headerRow,
    endRow,
    startCol,
    endCol: Math.max(startCol, endCol),
  };
}

export function computeSelectionStats(sheet: any, range: SheetSelectionBox | null): SelectionStats {
  if (!sheet || !range) {
    return { cellCount: 0, nonEmptyCount: 0, numericCount: 0, sum: 0, avg: 0, min: 0, max: 0 };
  }
  const { getCell } = buildCellLookup(sheet);
  const r0 = Math.max(0, Math.min(range.row[0], range.row[1]));
  const r1 = Math.min(r0 + 2500, Math.max(range.row[0], range.row[1]));
  const c0 = Math.max(0, Math.min(range.column[0], range.column[1]));
  const c1 = Math.min(c0 + 100, Math.max(range.column[0], range.column[1]));

  let cellCount = 0;
  let nonEmptyCount = 0;
  let numericCount = 0;
  let sum = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      cellCount += 1;
      const cell = getCell(r, c);
      const disp = extractCellDisplay(cell).trim();
      if (!disp) continue;
      nonEmptyCount += 1;

      const rawVal = cell && typeof cell === 'object' ? cell.v : cell;
      let num: number | null = null;
      if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
        num = rawVal;
      } else {
        const cleaned = disp.replace(/[₹$,%\s,]/g, '');
        if (cleaned !== '' && !Number.isNaN(Number(cleaned))) {
          num = Number(cleaned);
        }
      }
      if (num !== null && Number.isFinite(num)) {
        numericCount += 1;
        sum += num;
        if (num < min) min = num;
        if (num > max) max = num;
      }
    }
  }

  return {
    cellCount,
    nonEmptyCount,
    numericCount,
    sum,
    avg: numericCount > 0 ? sum / numericCount : 0,
    min: numericCount > 0 ? min : 0,
    max: numericCount > 0 ? max : 0,
  };
}

export function getColumnUniqueValues(
  sheet: any,
  colIndex: number,
  headerRow: number,
  endRow: number,
): ColumnValueBucket[] {
  const { getCell } = buildCellLookup(sheet);
  const buckets = new Map<string, number[]>();

  for (let r = headerRow + 1; r <= endRow; r += 1) {
    const disp = extractCellDisplay(getCell(r, colIndex)).trim();
    const key = disp;
    const rows = buckets.get(key);
    if (rows) rows.push(r);
    else buckets.set(key, [r]);
  }

  return Array.from(buckets.entries())
    .map(([value, rows]) => ({
      value,
      label: value === '' ? '(Blanks)' : value,
      rows,
      count: rows.length,
    }))
    .sort((a, b) => {
      if (a.value === '') return 1;
      if (b.value === '') return -1;
      return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
    });
}

function parseSortableNumber(val: string): number | null {
  const cleaned = val.trim().replace(/[₹$,%\s,]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function evaluateFilterCondition(
  cellText: string,
  condition: FilterConditionType,
  query: string,
): boolean {
  if (condition === 'none') return true;
  const text = cellText.trim();
  const textLow = text.toLowerCase();
  const qLow = query.trim().toLowerCase();

  switch (condition) {
    case 'is_empty':
      return text === '';
    case 'is_not_empty':
      return text !== '';
    case 'contains':
      return qLow === '' || textLow.includes(qLow);
    case 'not_contains':
      return qLow === '' || !textLow.includes(qLow);
    case 'equals':
      return textLow === qLow;
    case 'not_equals':
      return textLow !== qLow;
    case 'starts_with':
      return qLow === '' || textLow.startsWith(qLow);
    case 'ends_with':
      return qLow === '' || textLow.endsWith(qLow);
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const a = parseSortableNumber(text);
      const b = parseSortableNumber(query);
      if (a === null || b === null) {
        if (condition === 'gt') return textLow > qLow;
        if (condition === 'gte') return textLow >= qLow;
        if (condition === 'lt') return textLow < qLow;
        return textLow <= qLow;
      }
      if (condition === 'gt') return a > b;
      if (condition === 'gte') return a >= b;
      if (condition === 'lt') return a < b;
      return a <= b;
    }
    default:
      return true;
  }
}

export function computeHiddenRowsForFilters(
  sheet: any,
  range: TableFilterRange,
  activeRules: Record<number, ColumnFilterRule>,
): number[] {
  const rules = Object.values(activeRules).filter(
    (rule) => rule.excludedValues.length > 0 || rule.condition !== 'none',
  );
  if (rules.length === 0) return [];

  const { getCell } = buildCellLookup(sheet);
  const hidden: number[] = [];

  for (let r = range.headerRow + 1; r <= range.endRow; r += 1) {
    let visible = true;
    for (const rule of rules) {
      const disp = extractCellDisplay(getCell(r, rule.colIndex)).trim();
      if (rule.excludedValues.includes(disp)) {
        visible = false;
        break;
      }
      if (!evaluateFilterCondition(disp, rule.condition, rule.conditionValue)) {
        visible = false;
        break;
      }
    }
    if (!visible) hidden.push(r);
  }
  return hidden;
}

export function buildSortedRangeMatrix(
  sheet: any,
  colIndex: number,
  range: TableFilterRange,
  direction: 'asc' | 'desc',
): any[][] {
  const { getCell } = buildCellLookup(sheet);
  const rows: Array<{ rowCells: any[]; keyText: string; keyNum: number | null; isEmpty: boolean }> = [];

  for (let r = range.headerRow + 1; r <= range.endRow; r += 1) {
    const rowCells: any[] = [];
    for (let c = range.startCol; c <= range.endCol; c += 1) {
      rowCells.push(cleanCellValue(getCell(r, c)));
    }
    const keyText = extractCellDisplay(getCell(r, colIndex)).trim();
    const keyNum = parseSortableNumber(keyText);
    rows.push({ rowCells, keyText, keyNum, isEmpty: keyText === '' });
  }

  rows.sort((a, b) => {
    if (a.isEmpty && !b.isEmpty) return 1;
    if (!a.isEmpty && b.isEmpty) return -1;
    if (a.isEmpty && b.isEmpty) return 0;

    let cmp = 0;
    if (a.keyNum !== null && b.keyNum !== null) {
      cmp = a.keyNum - b.keyNum;
    } else {
      cmp = a.keyText.localeCompare(b.keyText, undefined, { numeric: true, sensitivity: 'base' });
    }
    return direction === 'asc' ? cmp : -cmp;
  });

  return rows.map((entry) => entry.rowCells);
}

export function findMatchesInSheet(
  sheet: any,
  query: string,
  options: { matchCase: boolean; matchEntireCell: boolean },
): FindMatch[] {
  const rawQ = options.matchCase ? query : query.toLowerCase();
  if (!rawQ) return [];
  const { getCell, maxRow, maxCol } = buildCellLookup(sheet);
  const matches: FindMatch[] = [];

  for (let r = 0; r <= maxRow; r += 1) {
    for (let c = 0; c <= maxCol; c += 1) {
      const display = extractCellDisplay(getCell(r, c));
      if (!display) continue;
      const hay = options.matchCase ? display : display.toLowerCase();
      const matched = options.matchEntireCell ? hay === rawQ : hay.includes(rawQ);
      if (matched) {
        matches.push({ r, c, display });
      }
    }
  }
  return matches;
}

export function buildDeduplicatedMatrix(
  sheet: any,
  range: TableFilterRange,
): { matrix: any[][]; removedCount: number } {
  const { getCell } = buildCellLookup(sheet);
  const seen = new Set<string>();
  const kept: any[][] = [];
  let removedCount = 0;

  for (let r = range.headerRow + 1; r <= range.endRow; r += 1) {
    const rowCells: any[] = [];
    const signatureParts: string[] = [];
    for (let c = range.startCol; c <= range.endCol; c += 1) {
      const raw = cleanCellValue(getCell(r, c));
      rowCells.push(raw);
      signatureParts.push(extractCellDisplay(raw).trim());
    }
    const isAllBlank = signatureParts.every((p) => p === '');
    const sig = signatureParts.join('\u0001');
    if (!isAllBlank && seen.has(sig)) {
      removedCount += 1;
      continue;
    }
    if (!isAllBlank) seen.add(sig);
    kept.push(rowCells);
  }

  while (kept.length < range.endRow - range.headerRow) {
    kept.push(new Array(range.endCol - range.startCol + 1).fill(null));
  }

  return { matrix: kept, removedCount };
}

export function buildTrimmedMatrix(
  sheet: any,
  range: TableFilterRange,
): { matrix: any[][]; trimmedCount: number } {
  const { getCell } = buildCellLookup(sheet);
  const matrix: any[][] = [];
  let trimmedCount = 0;

  for (let r = range.headerRow + 1; r <= range.endRow; r += 1) {
    const rowCells: any[] = [];
    for (let c = range.startCol; c <= range.endCol; c += 1) {
      const cell = cleanCellValue(getCell(r, c));
      if (cell && typeof cell.v === 'string' && !cell.f) {
        const nextV = cell.v.trim().replace(/\s{2,}/g, ' ');
        if (nextV !== cell.v) {
          trimmedCount += 1;
          rowCells.push({ ...cell, v: nextV, m: nextV });
          continue;
        }
      }
      rowCells.push(cell);
    }
    matrix.push(rowCells);
  }

  return { matrix, trimmedCount };
}

export function resolveCellCoordsFromPoint(
  sheet: any,
  relX: number,
  relY: number,
  scrollLeft: number,
  scrollTop: number,
): { r: number; c: number } | null {
  if (!sheet || relX < 0 || relY < 0) return null;

  const zoom = typeof sheet.zoomRatio === 'number' && sheet.zoomRatio > 0 ? sheet.zoomRatio : 1;
  const cfg = sheet.config || {};
  const rowlen: Record<string, number> = cfg.rowlen || {};
  const columnlen: Record<string, number> = cfg.columnlen || {};
  const rowhidden: Record<string, number> = cfg.rowhidden || {};
  const colhidden: Record<string, number> = cfg.colhidden || {};
  const defaultRowH = Number(sheet.defaultRowHeight ?? 19);
  const defaultColW = Number(sheet.defaultColWidth ?? 73);

  const maxRows = Math.min(
    10000,
    Math.max(Array.isArray(sheet.data) ? sheet.data.length : 0, Number(sheet.row || 0), 200),
  );
  const maxCols = Math.min(
    500,
    Math.max(
      Array.isArray(sheet.data?.[0]) ? sheet.data[0].length : 0,
      Number(sheet.column || 0),
      60,
    ),
  );

  // Determine frozen row/column pixel boundaries if frozen panes are enabled
  const frozenRange = sheet?.frozen?.range;
  const frozenType = sheet?.frozen?.type;
  let frozenRowEnd = -1;
  let frozenColEnd = -1;
  if (frozenRange && (frozenType === 'row' || frozenType === 'both' || frozenType === 'rangeRow' || frozenType === 'rangeBoth')) {
    frozenRowEnd = Number(frozenRange.row_focus ?? frozenRange.row?.[1] ?? -1);
  }
  if (frozenRange && (frozenType === 'column' || frozenType === 'both' || frozenType === 'rangeColumn' || frozenType === 'rangeBoth')) {
    frozenColEnd = Number(frozenRange.column_focus ?? frozenRange.column?.[1] ?? -1);
  }

  let frozenHeightPx = 0;
  for (let r = 0; r <= frozenRowEnd && r < maxRows; r += 1) {
    if (rowhidden[r] === 0) continue;
    frozenHeightPx += Number(rowlen[r] ?? defaultRowH) + 1;
  }

  let frozenWidthPx = 0;
  for (let c = 0; c <= frozenColEnd && c < maxCols; c += 1) {
    if (colhidden[c] === 0) continue;
    frozenWidthPx += Number(columnlen[c] ?? defaultColW) + 1;
  }

  const unscaledX = relX / zoom;
  const unscaledY = relY / zoom;
  const targetX = unscaledX < frozenWidthPx ? unscaledX : (relX + scrollLeft) / zoom;
  const targetY = unscaledY < frozenHeightPx ? unscaledY : (relY + scrollTop) / zoom;

  let accY = 0;
  let foundRow: number | null = null;
  for (let r = 0; r < maxRows; r += 1) {
    if (rowhidden[r] === 0) continue;
    const h = Number(rowlen[r] ?? defaultRowH) + 1;
    accY += h;
    if (targetY < accY) {
      foundRow = r;
      break;
    }
  }

  let accX = 0;
  let foundCol: number | null = null;
  for (let c = 0; c < maxCols; c += 1) {
    if (colhidden[c] === 0) continue;
    const w = Number(columnlen[c] ?? defaultColW) + 1;
    accX += w;
    if (targetX < accX) {
      foundCol = c;
      break;
    }
  }

  if (foundRow === null || foundCol === null) return null;
  return { r: foundRow, c: foundCol };
}
