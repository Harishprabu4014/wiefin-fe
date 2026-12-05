import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { KpiStrip, type KpiCardItem } from './KpiStrip';
import { StatusBadge } from './StatusBadge';
import type { GenericTabularReport } from '../types/reports';

const STATUS_KEYS = new Set([
  'approve_status',
  'release_status',
  'status',
  'misuse_flag',
  'special_rights',
  'billable',
]);

export const GenericReportTable: React.FC<{
  data: GenericTabularReport | null;
  emptyHint?: string;
}> = ({ data, emptyHint }) => {
  const [tableFilter, setTableFilter] = useState('');

  const kpis: KpiCardItem[] = useMemo(() => {
    if (!data?.summary) return [];
    const accents: Array<KpiCardItem['accent']> = ['navy', 'sky', 'emerald', 'amber', 'rose'];
    return Object.entries(data.summary)
      .slice(0, 6)
      .map(([k, v], idx) => ({
        label: k.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()),
        value: v ?? 0,
        accent: accents[idx % accents.length],
      }));
  }, [data]);

  const filteredRows = useMemo(() => {
    if (!data?.records) return [];
    const q = tableFilter.trim().toLowerCase();
    if (!q) return data.records;
    return data.records.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q))
    );
  }, [data, tableFilter]);

  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
        {emptyHint || 'Apply filters or use Smart Search above to load live DO report data.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {kpis.length > 0 && <KpiStrip items={kpis} />}

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-navy-900 uppercase tracking-wider">{data.title}</span>
            <span className="ml-2 font-mono text-slate-500">({filteredRows.length} rows)</span>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder="Filter rows..."
              className="w-full pl-8 pr-2.5 py-1 rounded border border-slate-300 bg-white text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
              <tr>
                {data.columns.map((col) => (
                  <th key={col.key} className="px-3.5 py-2.5 whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(data.columns.length, 1)} className="px-4 py-8 text-center text-slate-400">
                    No matching live DO records found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50">
                    {data.columns.map((col) => {
                      const raw = row[col.key];
                      const display = raw === null || raw === undefined || raw === '' ? '-' : String(raw);
                      if (STATUS_KEYS.has(col.key) && display !== '-') {
                        return (
                          <td key={col.key} className="px-3.5 py-2.5 whitespace-nowrap">
                            <StatusBadge value={display} compact />
                          </td>
                        );
                      }
                      return (
                        <td key={col.key} className="px-3.5 py-2.5 text-slate-700 max-w-xs break-words">
                          {display}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
