import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { RefreshCw } from 'lucide-react';
import { KpiStrip, type KpiCardItem } from '../components/KpiStrip';
import { StatusBadge } from '../components/StatusBadge';
import type { TimelineDrawerItem } from '../components/TimelineDrawer';
import { useCascadingProjectModule } from '../hooks/useCascadingProjectModule';
import type { DynamicWorkRecord, DynamicWorkReport, HubMetaResponse } from '../types/reports';

export const DynamicWorkView: React.FC<{
  data: DynamicWorkReport | null;
  meta: HubMetaResponse | null;
  loading: boolean;
  onRunFilter: (params: Record<string, unknown>) => void;
  onInspectTimeline: (item: TimelineDrawerItem) => void;
}> = ({ data, meta, loading, onRunFilter, onInspectTimeline }) => {
  const [teamId, setTeamId] = useState<string>('');
  const [orgId, setOrgId] = useState<string>('');
  const [empSearch, setEmpSearch] = useState<string>('');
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
  const [fromDate, setFromDate] = useState<string>('2026-11-01');
  const [toDate, setToDate] = useState<string>('2026-11-30');
  const [taskStatus, setTaskStatus] = useState<string>('');
  const [issueStatus, setIssueStatus] = useState<string>('');
  const [everReopened, setEverReopened] = useState<boolean>(false);
  const [delayedOnly, setDelayedOnly] = useState<boolean>(false);
  const [unassignedOnly, setUnassignedOnly] = useState<boolean>(false);
  const [includeUnmapped, setIncludeUnmapped] = useState<boolean>(true);
  const [includeOrphans, setIncludeOrphans] = useState<boolean>(false);
  const [subTab, setSubTab] = useState<'matrix' | 'details' | 'unmapped'>('matrix');

  const kpis: KpiCardItem[] = useMemo(() => {
    if (!data) return [];
    const s = data.summary;
    return [
      { label: 'Team Members', value: s.total_members, sublabel: `${s.active_members} active`, accent: 'navy' },
      { label: 'Total Tasks', value: s.total_tasks, sublabel: `${s.story_mapped_tasks} story / ${s.unmapped_tasks} unmapped`, accent: 'sky' },
      { label: 'Total Bugs', value: s.total_bugs, sublabel: `${s.story_mapped_bugs} story / ${s.unmapped_bugs} unmapped`, accent: 'amber' },
      { label: 'Clients Worked', value: s.total_clients, sublabel: s.clients_list.slice(0, 3).join(', ') || '-', accent: 'emerald' },
      { label: 'Modules Worked', value: s.total_modules, sublabel: s.modules_list.slice(0, 2).join(', ') || '-', accent: 'navy' },
      { label: 'Logged Hours', value: s.total_hours, sublabel: `${s.total_stories} linked stories`, accent: 'emerald' },
    ];
  }, [data]);

  const statusChartData = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.summary.task_status_counts || {}).map(([name, value]) => ({ name, value }));
  }, [data]);

  const coveragePieData = useMemo(() => {
    if (!data) return [];
    return [
      { name: 'Story-Mapped', value: data.summary.story_mapped_tasks + data.summary.story_mapped_bugs, color: '#059669' },
      { name: 'Unmapped (No Story)', value: data.summary.unmapped_tasks + data.summary.unmapped_bugs, color: '#d97706' },
    ].filter((x) => x.value > 0);
  }, [data]);

  const openDrawer = (rec: DynamicWorkRecord) => {
    onInspectTimeline({
      title: rec.task_code !== 'No Task Created' ? rec.task_code : rec.bug_code,
      subtitle: rec.task_name !== '-' ? rec.task_name : rec.bug_name,
      client: rec.client_name,
      module: rec.module_name,
      mappingStatus: rec.mapping_status,
      attributionSource: rec.attribution_source,
      bugCode: rec.bug_code,
      bugName: rec.bug_name,
      bugStatus: rec.bug_status,
      bugTimeline: rec.bug_status_history,
      taskCode: rec.task_code,
      taskName: rec.task_name,
      taskStatus: rec.task_status,
      taskTimeline: rec.task_status_timeline,
      assignedTo: rec.employee_name,
      plannedDates: `${rec.planned_start_date} → ${rec.planned_end_date}`,
      actualDates: `${rec.actual_from_date} → ${rec.actual_to_date}`,
      releaseLogCode: rec.release_log_code,
      pipelineStatus: rec.pipeline_release_status,
    });
  };

  const buildBasePayload = () => ({
    team_id: teamId || undefined,
    org_id: orgId || undefined,
    emp_name: empSearch || undefined,
    client_id: clientId || undefined,
    project_id: projectId || undefined,
    module_id: moduleId || undefined,
    from_date: fromDate,
    to_date: toDate,
    task_status: taskStatus || undefined,
    issue_status: issueStatus || undefined,
    ever_reopened: everReopened || undefined,
    delayed_only: delayedOnly || undefined,
    unassigned_only: unassignedOnly || undefined,
    include_unmapped: includeUnmapped,
    include_orphans: includeOrphans,
  });

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    onRunFilter(buildBasePayload());
  };

  const applyPreset = (preset: {
    task_status?: string;
    issue_status?: string;
    ever_reopened?: boolean;
    delayed_only?: boolean;
    unassigned_only?: boolean;
    record_type?: 'all' | 'task' | 'bug';
  }) => {
    const ts = preset.task_status || '';
    const is_st = preset.issue_status || '';
    const rev = Boolean(preset.ever_reopened);
    const del = Boolean(preset.delayed_only);
    const una = Boolean(preset.unassigned_only);
    setTaskStatus(ts);
    setIssueStatus(is_st);
    setEverReopened(rev);
    setDelayedOnly(del);
    setUnassignedOnly(una);
    onRunFilter({
      team_id: teamId || undefined,
      org_id: orgId || undefined,
      emp_name: empSearch || undefined,
      client_id: clientId || undefined,
      project_id: projectId || undefined,
      module_id: moduleId || undefined,
      from_date: fromDate,
      to_date: toDate,
      task_status: ts || undefined,
      issue_status: is_st || undefined,
      ever_reopened: rev || undefined,
      delayed_only: del || undefined,
      unassigned_only: una || undefined,
      record_type: preset.record_type || 'all',
      include_unmapped: includeUnmapped,
      include_orphans: includeOrphans,
    });
  };

  const rowsToShow = subTab === 'unmapped' ? data?.unmapped_audit || [] : data?.records || [];

  return (
    <div className="space-y-4">
      {/* One-Click Quality & Status Presets */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-500">Quick Views:</span>
        {[
          { label: 'All Work', preset: { record_type: 'all' as const } },
          { label: 'Reopened Tasks', preset: { ever_reopened: true, record_type: 'task' as const } },
          { label: 'Reopen - Valid Issues', preset: { issue_status: '7', record_type: 'bug' as const } },
          { label: 'Reopen - Invalid Issues', preset: { issue_status: '8', record_type: 'bug' as const } },
          { label: 'Delayed / Overdue', preset: { delayed_only: true, record_type: 'task' as const } },
          { label: 'Unassigned Tasks', preset: { unassigned_only: true, record_type: 'task' as const } },
          { label: 'Yet to Start (YTS)', preset: { task_status: '0', record_type: 'task' as const } },
          { label: 'Completed Tasks', preset: { task_status: '2', record_type: 'task' as const } },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={loading}
            onClick={() => applyPreset(item.preset)}
            className="px-2.5 py-1 rounded-full bg-white hover:bg-navy-800 hover:text-white text-slate-700 border border-slate-200 font-medium transition disabled:opacity-50"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Structured Filter Bar */}
      <form
        onSubmit={applyFilters}
        className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-end gap-3 text-xs"
      >
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Team</label>
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[150px]"
          >
            <option value="">All / From Search</option>
            {meta?.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Employee Name / Code</label>
          <input
            type="text"
            value={empSearch}
            onChange={(e) => setEmpSearch(e.target.value)}
            placeholder="e.g. Harish / VS0129"
            className="px-2.5 py-1.5 rounded-md border border-slate-300 w-44"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Employee Org / Site</label>
          <select
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px]"
          >
            <option value="">All Orgs</option>
            {meta?.orgs?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Client</label>
          <select
            value={clientId}
            onChange={(e) => handleClientChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[130px]"
          >
            <option value="">All Clients</option>
            {meta?.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">
            Project {loadingProjects && <span className="text-[10px] text-sky-600 font-normal">(loading...)</span>}
          </label>
          <select
            value={projectId}
            onChange={(e) => handleProjectChange(e.target.value)}
            disabled={loadingProjects}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[150px] disabled:bg-slate-100"
          >
            <option value="">
              {loadingProjects
                ? 'Loading projects...'
                : clientId && projectOptions.length === 0
                  ? 'No projects for client'
                  : 'All Projects'}
            </option>
            {projectOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name || p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">
            Module {loadingModules && <span className="text-[10px] text-sky-600 font-normal">(loading...)</span>}
          </label>
          <select
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
            disabled={loadingModules}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[150px] disabled:bg-slate-100"
          >
            <option value="">
              {loadingModules
                ? 'Loading modules...'
                : (projectId || clientId) && moduleOptions.length === 0
                  ? 'No modules found'
                  : 'All Modules'}
            </option>
            {moduleOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 font-mono"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 font-mono"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Task Status</label>
          <select
            value={taskStatus}
            onChange={(e) => setTaskStatus(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[130px]"
          >
            <option value="">All Task Statuses</option>
            {meta?.task_statuses.map((ts) => (
              <option key={ts.value} value={ts.value}>{ts.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Issue Status</label>
          <select
            value={issueStatus}
            onChange={(e) => setIssueStatus(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[130px]"
          >
            <option value="">All Issue Statuses</option>
            {meta?.issue_statuses.map((is_st) => (
              <option key={is_st.id} value={is_st.id}>{is_st.name}</option>
            ))}
          </select>
        </div>

        <label className="inline-flex items-center gap-1.5 py-1.5 px-2 rounded bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={everReopened}
            onChange={(e) => setEverReopened(e.target.checked)}
            className="accent-navy-800"
          />
          <span className="font-medium text-slate-700">Reopened Only</span>
        </label>

        <label className="inline-flex items-center gap-1.5 py-1.5 px-2 rounded bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={delayedOnly}
            onChange={(e) => setDelayedOnly(e.target.checked)}
            className="accent-navy-800"
          />
          <span className="font-medium text-slate-700">Delayed</span>
        </label>

        <label className="inline-flex items-center gap-1.5 py-1.5 px-2 rounded bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={includeUnmapped}
            onChange={(e) => setIncludeUnmapped(e.target.checked)}
            className="accent-navy-800"
          />
          <span className="font-medium text-slate-700">Include Unmapped (No Story)</span>
        </label>

        <label className="inline-flex items-center gap-1.5 py-1.5 px-2 rounded bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={includeOrphans}
            onChange={(e) => setIncludeOrphans(e.target.checked)}
            className="accent-navy-800"
          />
          <span className="font-medium text-slate-700">Show Orphans</span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Apply Filters
        </button>
      </form>

      {data && (
        <>
          <KpiStrip items={kpis} />

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Task Status Breakdown
              </h3>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#1B365D" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Story-Mapped vs. Unmapped Work
              </h3>
              <div className="h-44 flex items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={coveragePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={62}
                      paddingAngle={3}
                    >
                      {coveragePieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 text-xs min-w-[130px]">
                  {coveragePieData.map((d) => (
                    <div key={d.name} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                      <div>
                        <div className="font-semibold text-slate-800">{d.name}</div>
                        <div className="text-slate-500 font-mono">{d.value} items</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sub-Tabs */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 pt-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex gap-1">
                {[
                  { id: 'matrix', label: `Employee Work Matrix (${data.employee_matrix.length})` },
                  { id: 'details', label: `Detailed Tasks & Bugs (${data.records.length})` },
                  { id: 'unmapped', label: `Unmapped No-Story Audit (${data.unmapped_audit.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSubTab(t.id as any)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-t-md border-b-2 transition ${
                      subTab === t.id
                        ? 'border-navy-800 text-navy-900 bg-white'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-500 pb-2">
                Click any Detailed row to inspect full Bug &amp; Task timelines
              </span>
            </div>

            {subTab === 'matrix' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Emp Code</th>
                      <th className="px-3.5 py-2.5">Employee Name</th>
                      <th className="px-3.5 py-2.5">Team(s)</th>
                      <th className="px-3.5 py-2.5">Clients Worked</th>
                      <th className="px-3.5 py-2.5">Projects / Modules</th>
                      <th className="px-3 py-2.5 text-center">Story Tasks</th>
                      <th className="px-3.5 py-2.5 text-center">Unmapped</th>
                      <th className="px-3.5 py-2.5 text-center">Bugs</th>
                      <th className="px-3.5 py-2.5 text-center">Verified</th>
                      <th className="px-3.5 py-2.5 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.employee_matrix.map((row) => (
                      <tr key={row.emp_id} className="hover:bg-slate-50/80">
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-navy-800">{row.emp_code}</td>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">{row.emp_name}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">{row.team_names}</td>
                        <td className="px-3.5 py-2.5 text-slate-800 font-medium">{row.clients_worked}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {row.projects_worked} <span className="text-slate-400">/</span> {row.modules_worked}
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-mono text-emerald-700 font-semibold">{row.story_tasks_count}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono text-amber-700 font-semibold">{row.unmapped_tasks_count}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono font-semibold">{row.bugs_count}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono text-emerald-700">{row.verified_count}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{row.total_hours}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">Mapping</th>
                      <th className="px-3 py-2.5">Employee</th>
                      <th className="px-3 py-2.5">Client / Module</th>
                      <th className="px-3 py-2.5">Story</th>
                      <th className="px-3 py-2.5">Bug Code &amp; Status</th>
                      <th className="px-3 py-2.5">Task Code &amp; Description</th>
                      <th className="px-3 py-2.5">Task Status</th>
                      <th className="px-3 py-2.5">Actual Dates</th>
                      <th className="px-3 py-2.5">Verified By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rowsToShow.map((rec, i) => (
                      <tr
                        key={`${rec.task_code}-${rec.bug_code}-${i}`}
                        onClick={() => openDrawer(rec)}
                        className="hover:bg-sky-50/50 cursor-pointer transition"
                      >
                        <td className="px-3 py-2.5">
                          <StatusBadge value={rec.mapping_status} compact />
                          <div className="text-[10px] text-slate-400 mt-0.5">{rec.attribution_source}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{rec.employee_name}</div>
                          <div className="font-mono text-[10px] text-slate-500">{rec.team_name}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">{rec.client_name}</div>
                          <div className="text-[11px] text-slate-500">{rec.project_name} / {rec.module_name}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{rec.story_code}</td>
                        <td className="px-3 py-2.5">
                          {rec.bug_code !== '-' ? (
                            <div className="space-y-0.5">
                              <div className="font-mono font-bold text-navy-800">{rec.bug_code}</div>
                              <StatusBadge value={rec.bug_status} compact />
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 max-w-xs">
                          <div className="font-mono font-semibold text-slate-900">{rec.task_code}</div>
                          <div className="text-slate-600 line-clamp-2">{rec.task_name}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge value={rec.task_status} compact />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {rec.actual_from_date} → {rec.actual_to_date}
                        </td>
                        <td className="px-3 py-2.5 text-[11px] text-slate-600">{rec.verified_by_date}</td>
                      </tr>
                    ))}
                    {rowsToShow.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                          No matching tasks or bugs found for these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
