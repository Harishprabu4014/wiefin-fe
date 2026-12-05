import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { KpiStrip, type KpiCardItem } from '../components/KpiStrip';
import { StatusBadge } from '../components/StatusBadge';
import type { HubMetaResponse, SprintStoryData } from '../types/reports';

export const SprintStoryView: React.FC<{
  data: SprintStoryData | null;
  meta: HubMetaResponse | null;
  loading: boolean;
  onRunFilter: (params: Record<string, string | number | undefined>) => void;
}> = ({ data, meta, loading, onRunFilter }) => {
  const [sprintId, setSprintId] = useState<string>('');
  const [teamId, setTeamId] = useState<string>('');
  const [queryText, setQueryText] = useState<string>('');

  const aggs = data?.sprint?.aggregations;
  const kpis: KpiCardItem[] = data?.sprint
    ? [
        { label: 'Sprint', value: data.sprint.sprint_name || '-', accent: 'navy' },
        { label: 'Stories', value: aggs?.total_stories ?? data.stories?.length ?? 0, accent: 'sky' },
        { label: 'Total Tasks', value: aggs?.total_tasks ?? 0, accent: 'navy' },
        { label: 'Completed', value: aggs?.completed_tasks ?? 0, accent: 'emerald' },
        { label: 'Verified', value: aggs?.verified_tasks ?? 0, accent: 'emerald' },
        { label: 'Completion %', value: `${aggs?.completion_pct ?? 0}%`, accent: 'amber' },
      ]
    : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRunFilter({
      sprint_id: sprintId || undefined,
      team_id: teamId || undefined,
      query: queryText || undefined,
    });
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-end gap-3 text-xs"
      >
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Sprint</label>
          <select
            value={sprintId}
            onChange={(e) => setSprintId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[200px]"
          >
            <option value="">Latest / All Sprints</option>
            {meta?.sprints.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Team</label>
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[160px]"
          >
            <option value="">All Teams</option>
            {meta?.teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Search</label>
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Story / Task keyword..."
            className="px-2.5 py-1.5 rounded-md border border-slate-300 w-52"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Load Sprint Report
        </button>
      </form>

      {kpis.length > 0 && <KpiStrip items={kpis} />}

      <div className="space-y-3">
        {(data?.stories || []).map((st) => (
          <div key={st.story_id} className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="font-mono font-bold text-navy-800">{st.story_code}</span>
                <span className="font-semibold text-slate-900">{st.story_name}</span>
                {st.team_name && (
                  <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">{st.team_name}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-slate-600">
                  {st.completed_tasks} / {st.total_tasks} tasks
                </span>
                {st.status && <StatusBadge value={st.status} compact />}
              </div>
            </div>

            {st.tasks && st.tasks.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] uppercase text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-2">Task Code</th>
                      <th className="px-4 py-2">Task Name</th>
                      <th className="px-4 py-2">Assignee</th>
                      <th className="px-4 py-2">Client / Module</th>
                      <th className="px-4 py-2">Status</th>
                      <th className="px-4 py-2 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {st.tasks.map((t, idx) => (
                      <tr key={`${t.task_code}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-mono font-semibold text-navy-800">{t.task_code}</td>
                        <td className="px-4 py-2 text-slate-800">{t.task_name}</td>
                        <td className="px-4 py-2 text-slate-600">{t.assignee || '-'}</td>
                        <td className="px-4 py-2 text-slate-600">{t.client || '-'} / {t.module || '-'}</td>
                        <td className="px-4 py-2"><StatusBadge value={t.task_status} compact /></td>
                        <td className="px-4 py-2 text-right font-mono">{t.hours ?? 0}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
