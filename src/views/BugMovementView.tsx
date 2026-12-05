import React, { useMemo, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { KpiStrip, type KpiCardItem } from '../components/KpiStrip';
import { StatusBadge } from '../components/StatusBadge';
import type { TimelineDrawerItem } from '../components/TimelineDrawer';
import { useCascadingProjectModule } from '../hooks/useCascadingProjectModule';
import type { BugMovementRecord, BugMovementReport, HubMetaResponse } from '../types/reports';

export const BugMovementView: React.FC<{
  data: BugMovementReport | null;
  meta: HubMetaResponse | null;
  loading: boolean;
  onRunFilter: (params: Record<string, unknown>) => void;
  onInspectTimeline: (item: TimelineDrawerItem) => void;
}> = ({ data, meta, loading, onRunFilter, onInspectTimeline }) => {
  const [rawNotes, setRawNotes] = useState<string>('');
  const [codesInput, setCodesInput] = useState<string>('BUG17028, LOG18081, LOG18832');
  const {
    clientId,
    projectId,
    moduleId,
    setModuleId,
    projectOptions,
    moduleOptions,
    loadingProjects,
    loadingModules,
    handleClientChange,
    handleProjectChange,
  } = useCascadingProjectModule(meta);
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);

  const kpis: KpiCardItem[] = useMemo(() => {
    if (!data) return [];
    const s = data.summary;
    return [
      { label: 'Unique Bugs', value: s.unique_bugs, sublabel: `${s.valid_bugs} Valid`, accent: 'navy' },
      { label: 'Open Bugs', value: s.open_bugs, sublabel: `${s.bugs_without_tasks} w/o tasks`, accent: 'amber' },
      { label: 'Standalone Tasks', value: s.standalone_tasks, sublabel: 'From LOG (No Issue)', accent: 'sky' },
      { label: 'Total Tasks', value: s.total_tasks, sublabel: 'Bug + Standalone', accent: 'navy' },
      { label: 'Verified Tasks', value: s.task_status_counts?.Verified || 0, sublabel: `Tested: ${s.task_status_counts?.Tested || 0}`, accent: 'emerald' },
      { label: 'Reopened Tasks', value: s.task_status_counts?.Reopen || 0, sublabel: 'Returned to dev', accent: 'rose' },
    ];
  }, [data]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRunFilter({
      raw_notes: rawNotes.trim() || undefined,
      codes: !rawNotes.trim() && codesInput.trim() ? codesInput.trim() : undefined,
      client_id: clientId || undefined,
      project_id: projectId || undefined,
      module_id: moduleId || undefined,
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
      include_email_summary: true,
    });
  };

  const handleCopyEmail = async () => {
    if (!data?.email_summary) return;
    await navigator.clipboard.writeText(data.email_summary);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const openDrawer = (rec: BugMovementRecord) => {
    onInspectTimeline({
      title: rec.bug_code !== 'N/A (Standalone Task)' ? rec.bug_code : rec.task_code,
      subtitle: rec.bug_name !== '-' ? rec.bug_name : rec.task_name,
      client: rec.client_name,
      module: rec.module_app,
      mappingStatus: rec.classification,
      bugCode: rec.bug_code,
      bugName: rec.bug_name,
      bugStatus: rec.bug_status,
      bugTimeline: rec.bug_status_history,
      taskCode: rec.task_code,
      taskName: rec.task_name,
      taskStatus: rec.task_status,
      taskTimeline: rec.task_status_timeline,
      assignedTo: rec.assigned_to,
      plannedDates: `${rec.planned_start_date} → ${rec.planned_completed_date}`,
      actualDates: `${rec.actual_from_date} → ${rec.actual_to_date}`,
      releaseLogCode: rec.release_log_code,
      pipelineStatus: rec.pipeline_release_history,
    });
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm space-y-3 text-xs"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              BUG / LOG Codes (comma or space separated)
            </label>
            <input
              type="text"
              value={codesInput}
              onChange={(e) => setCodesInput(e.target.value)}
              placeholder="e.g. BUG17028, LOG18081, LOG18832"
              className="w-full px-3 py-1.5 rounded-md border border-slate-300 font-mono"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Client</label>
              <select
                value={clientId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
              >
                <option value="">All Clients</option>
                {meta?.clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Project {loadingProjects && <span className="text-[10px] text-sky-600 font-normal">...</span>}
              </label>
              <select
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                disabled={loadingProjects}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white disabled:bg-slate-100"
              >
                <option value="">
                  {loadingProjects
                    ? 'Loading...'
                    : clientId && projectOptions.length === 0
                      ? 'No projects'
                      : 'All Projects'}
                </option>
                {projectOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.display_name || p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Module {loadingModules && <span className="text-[10px] text-sky-600 font-normal">...</span>}
              </label>
              <select
                value={moduleId}
                onChange={(e) => setModuleId(e.target.value)}
                disabled={loadingModules}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white disabled:bg-slate-100"
              >
                <option value="">
                  {loadingModules
                    ? 'Loading...'
                    : (projectId || clientId) && moduleOptions.length === 0
                      ? 'No modules'
                      : 'All Modules'}
                </option>
                {moduleOptions.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-2 py-1.5 rounded-md border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-2 py-1.5 rounded-md border border-slate-300 font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Or Paste Raw Push Notes (auto-extracts sections, BUG IDs &amp; LOG IDs)
          </label>
          <textarea
            rows={2}
            value={rawNotes}
            onChange={(e) => setRawNotes(e.target.value)}
            placeholder="Paste Teams/Email release notes here..."
            className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-[11px]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {data?.email_summary ? (
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold transition"
            >
              {copiedEmail ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedEmail ? 'Copied Email Draft!' : 'Copy Client Email Summary'}
            </button>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Run Bug Movement Audit
          </button>
        </div>
      </form>

      {data && (
        <>
          <KpiStrip items={kpis} />

          {/* LOG Code -> Bug ID Resolution Table */}
          {data.log_resolutions && data.log_resolutions.length > 0 && (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-navy-900 uppercase tracking-wider">
                Release LOG Code → Bug ID &amp; Standalone Task Resolution
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50/70 text-slate-500 text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2">LOG Code</th>
                      <th className="px-3.5 py-2">Section / Owner</th>
                      <th className="px-3.5 py-2">Task Code</th>
                      <th className="px-3.5 py-2">Classification</th>
                      <th className="px-3.5 py-2">Resolved Bug ID</th>
                      <th className="px-3.5 py-2">Bug Status</th>
                      <th className="px-3.5 py-2">Task Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.log_resolutions.map((lr, idx) => (
                      <tr key={`${lr.log_code}-${lr.task_code}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2 font-mono font-bold text-navy-800">{lr.log_code}</td>
                        <td className="px-3.5 py-2 text-slate-700">{lr.section}</td>
                        <td className="px-3.5 py-2 font-mono font-semibold">{lr.task_code}</td>
                        <td className="px-3.5 py-2"><StatusBadge value={lr.classification} compact /></td>
                        <td className="px-3.5 py-2 font-mono font-bold text-slate-900">{lr.resolved_bug_code}</td>
                        <td className="px-3.5 py-2"><StatusBadge value={lr.bug_status} compact /></td>
                        <td className="px-3.5 py-2"><StatusBadge value={lr.task_status} compact /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Detailed Bug & Task Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center text-xs">
              <span className="font-bold text-navy-900 uppercase tracking-wider">
                Detailed Bug &amp; Task Audit ({data.records.length})
              </span>
              <span className="text-slate-500">Click any row to open full timeline drawer</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Section</th>
                    <th className="px-3 py-2.5">Bug Code</th>
                    <th className="px-3 py-2.5">Bug Status</th>
                    <th className="px-3 py-2.5">Bug Status History</th>
                    <th className="px-3 py-2.5">Task Code &amp; Description</th>
                    <th className="px-3 py-2.5">Task Status</th>
                    <th className="px-3 py-2.5">Verified / Returned</th>
                    <th className="px-3 py-2.5">Release LOG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.records.map((rec, i) => (
                    <tr
                      key={`${rec.bug_code}-${rec.task_code}-${i}`}
                      onClick={() => openDrawer(rec)}
                      className="hover:bg-sky-50/50 cursor-pointer transition"
                    >
                      <td className="px-3 py-2.5 text-slate-600">{rec.section}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-navy-800">{rec.bug_code}</div>
                        <div className="text-[10px] text-slate-400">{rec.module_app}</div>
                      </td>
                      <td className="px-3 py-2.5"><StatusBadge value={rec.bug_status} compact /></td>
                      <td className="px-3 py-2.5 whitespace-pre-line font-mono text-[11px] text-slate-700 max-w-xs">
                        {rec.bug_status_history}
                      </td>
                      <td className="px-3 py-2.5 max-w-xs">
                        <div className="font-mono font-semibold text-slate-900">{rec.task_code}</div>
                        <div className="text-slate-600 line-clamp-2">{rec.task_name}</div>
                      </td>
                      <td className="px-3 py-2.5"><StatusBadge value={rec.task_status} compact /></td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-600">
                        {rec.verified_by_date !== '-' && <div>V: {rec.verified_by_date}</div>}
                        {rec.returned_by_date !== '-' && <div className="text-rose-700 font-semibold">R: {rec.returned_by_date}</div>}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-navy-800">{rec.release_log_code}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
