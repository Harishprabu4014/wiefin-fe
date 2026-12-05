import React from 'react';
import { Calendar, Filter, Sparkles } from 'lucide-react';
import type { EntityMatch, ReportDomain, ResolvedQueryMeta } from '../types/reports';

const DOMAIN_LABELS: Record<ReportDomain, string> = {
  dynamic_work: 'Team & Employee Work Report',
  attendance: 'Attendance & Punctuality Report',
  hrms_attendance_suite: 'HRMS Leave, CR, OD & Penalty Report',
  bug_movement: 'Bug Point & Release Movement Audit',
  pipeline_release: 'Pipeline & Release Matrix',
  timesheet: 'Timesheet & Utilization Report',
  sprint_story: 'Sprint & Story Delivery Report',
  employee_360: 'Employee Directory & 360° Scorecard',
  saved_vault: 'Saved S3 Reports & Collaborative Sheets',
};

export const ResolvedBanner: React.FC<{
  resolved: ResolvedQueryMeta | null;
  onSelectAmbiguous: (entity: EntityMatch) => void;
}> = ({ resolved, onSelectAmbiguous }) => {
  if (!resolved) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 shadow-sm space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-navy-800 text-white font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            {resolved.detected_intent_label || DOMAIN_LABELS[resolved.report_type] || resolved.report_type}
          </span>

          {resolved.filter_badges?.map((badge, idx) => (
            <span
              key={`${badge.label}-${idx}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-900 border border-sky-200 font-medium"
            >
              <span className="uppercase text-[10px] opacity-75">{badge.label}:</span>
              {badge.value}
            </span>
          ))}

          {resolved.date_range?.from_date && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              <Calendar className="w-3 h-3 text-slate-500" />
              {resolved.date_range.from_date} → {resolved.date_range.to_date}
              {resolved.date_range.phrase ? ` (${resolved.date_range.phrase})` : ''}
            </span>
          )}

          {resolved.matched_entities.map((ent) => (
            <span
              key={`${ent.type}-${ent.id}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium ${
                ent.confidence === 'fuzzy'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              <Filter className="w-3 h-3" />
              <span className="uppercase text-[10px] opacity-75">{ent.type}:</span>
              {ent.label}
              {ent.confidence === 'fuzzy' && (
                <span className="text-[10px] px-1 py-0.2 rounded bg-amber-200/70 font-semibold">
                  auto-matched
                </span>
              )}
            </span>
          ))}
        </div>

        {resolved.notes?.length > 0 && (
          <span className="text-slate-500 italic">{resolved.notes[0]}</span>
        )}
      </div>

      {resolved.ambiguous_matches && resolved.ambiguous_matches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 text-xs">
          <span className="text-slate-500 font-medium">Did you mean:</span>
          {resolved.ambiguous_matches.map((alt) => (
            <button
              key={`alt-${alt.type}-${alt.id}`}
              onClick={() => onSelectAmbiguous(alt)}
              className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-navy-800 hover:text-white text-slate-700 border border-slate-200 transition text-xs font-medium"
            >
              {alt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
