import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { GenericReportTable } from '../components/GenericReportTable';
import { useCascadingProjectModule } from '../hooks/useCascadingProjectModule';
import type { GenericTabularReport, HubMetaResponse } from '../types/reports';

export const PipelineReleaseView: React.FC<{
  data: GenericTabularReport | null;
  meta: HubMetaResponse | null;
  loading: boolean;
  onRunFilter: (params: Record<string, unknown>) => void;
}> = ({ data, meta, loading, onRunFilter }) => {
  const [reportKind, setReportKind] = useState<'release_logs' | 'env_versions' | 'deployments'>('release_logs');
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
  const [sprintId, setSprintId] = useState<string>('');
  const [releaseStatus, setReleaseStatus] = useState<string>('');
  const [searchText, setSearchText] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('2026-11-01');
  const [toDate, setToDate] = useState<string>('2026-11-30');

  const submitWithKind = (kind: 'release_logs' | 'env_versions' | 'deployments') => {
    setReportKind(kind);
    onRunFilter({
      report_kind: kind,
      client_id: clientId || undefined,
      project_id: projectId || undefined,
      module_id: moduleId || undefined,
      sprint_id: sprintId || undefined,
      release_status: releaseStatus || undefined,
      search: searchText || undefined,
      from_date: fromDate,
      to_date: toDate,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'release_logs', label: 'Release Log Pipeline Status' },
          { id: 'env_versions', label: 'DO / SIT / UAT / PROD Env Versions' },
          { id: 'deployments', label: 'Git Push & Deployment Audit' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => submitWithKind(m.id as 'release_logs' | 'env_versions' | 'deployments')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              (data?.report_kind || reportKind) === m.id
                ? 'bg-navy-800 text-white border-navy-800'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitWithKind(reportKind);
        }}
        className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-end gap-3 text-xs"
      >
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Client</label>
          <select
            value={clientId}
            onChange={(e) => handleClientChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[130px]"
          >
            <option value="">All Clients</option>
            {meta?.clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Project</label>
          <select
            value={projectId}
            onChange={(e) => handleProjectChange(e.target.value)}
            disabled={loadingProjects}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px] disabled:bg-slate-100"
          >
            <option value="">{loadingProjects ? 'Loading...' : 'All Projects'}</option>
            {projectOptions.map((p) => (
              <option key={p.id} value={p.id}>{p.display_name || p.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Module</label>
          <select
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
            disabled={loadingModules}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px] disabled:bg-slate-100"
          >
            <option value="">{loadingModules ? 'Loading...' : 'All Modules'}</option>
            {moduleOptions.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Sprint (Env)</label>
          <select
            value={sprintId}
            onChange={(e) => setSprintId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px]"
          >
            <option value="">All Sprints</option>
            {meta?.sprints.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Release Status</label>
          <select
            value={releaseStatus}
            onChange={(e) => setReleaseStatus(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="1">Deployed</option>
            <option value="2">Tested</option>
            <option value="3">Returned</option>
            <option value="4">Pending For Approval</option>
            <option value="0">Hold</option>
            <option value="-1">Yet to Release</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Keyword / LOG</label>
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="LOG code / Story..."
            className="px-2.5 py-1.5 rounded-md border border-slate-300 w-36"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2 py-1.5 rounded-md border border-slate-300 font-mono"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2 py-1.5 rounded-md border border-slate-300 font-mono"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Load Pipeline Report
        </button>
      </form>

      <GenericReportTable
        data={data}
        emptyHint='Select a pipeline view above or search e.g. "pipeline report kvb" / "env version report".'
      />
    </div>
  );
};
