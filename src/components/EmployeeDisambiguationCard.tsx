import React, { useMemo, useState } from 'react';
import { ArrowRight, MapPin, Search, UserCheck, Users, X } from 'lucide-react';
import type { DisambiguationInfo, EntityMatch, ResolvedQueryMeta } from '../types/reports';

export const EmployeeDisambiguationCard: React.FC<{
  disambiguation: DisambiguationInfo;
  resolved: ResolvedQueryMeta | null;
  loading: boolean;
  onSelectEmployee: (employee: EntityMatch) => void;
  onDismiss: () => void;
}> = ({ disambiguation, resolved, loading, onSelectEmployee, onDismiss }) => {
  const [filterText, setFilterText] = useState('');

  const filteredCandidates = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return disambiguation.candidates;
    return disambiguation.candidates.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.branch_name || '').toLowerCase().includes(q) ||
        (c.org_name || '').toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q)
    );
  }, [disambiguation.candidates, filterText]);

  if (!disambiguation.required || disambiguation.candidates.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border-2 border-amber-300 rounded-xl shadow-md overflow-hidden">
      <div className="px-4 py-3 bg-amber-50/90 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="p-1.5 rounded-lg bg-amber-200/70 text-amber-900 mt-0.5">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Select Employee to Generate Report
            </h3>
            <p className="text-xs text-slate-700 mt-0.5">
              {disambiguation.message ||
                `Multiple employees matched "${disambiguation.matched_token}". Pick the employee to run ${resolved?.detected_intent_label || 'this report'}.`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-slate-600 hover:bg-amber-100 border border-amber-200 transition"
        >
          <X className="w-3.5 h-3.5" />
          Dismiss
        </button>
      </div>

      <div className="p-4 space-y-3">
        {disambiguation.candidates.length > 6 && (
          <div className="relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter matching employees by name, code, or branch..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/30"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredCandidates.map((emp) => (
            <button
              key={`${emp.type}-${emp.id}`}
              type="button"
              disabled={loading}
              onClick={() => onSelectEmployee(emp)}
              className="group text-left p-3 rounded-lg border border-slate-200 hover:border-navy-800 hover:bg-sky-50/40 transition flex items-center justify-between gap-2 disabled:opacity-50"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-navy-800 shrink-0" />
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {emp.name || emp.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                  {emp.code && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono font-semibold text-navy-800">
                      {emp.code}
                    </span>
                  )}
                  {emp.org_name && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                      {emp.org_name}
                    </span>
                  )}
                  {emp.branch_name && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <MapPin className="w-2.5 h-2.5" />
                      {emp.branch_name}
                    </span>
                  )}
                </div>
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy-800 group-hover:translate-x-0.5 transition shrink-0">
                Generate
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
