import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { GenericReportTable } from '../components/GenericReportTable';
import type { GenericTabularReport, HubMetaResponse } from '../types/reports';

export const TimesheetView: React.FC<{
  data: GenericTabularReport | null;
  meta: HubMetaResponse | null;
  loading: boolean;
  onRunFilter: (params: Record<string, unknown>) => void;
}> = ({ data, meta, loading, onRunFilter }) => {
  const [reportKind, setReportKind] = useState<'logs' | 'defaulters' | 'billable'>('logs');
  const [teamId, setTeamId] = useState<string>('');
  const [orgId, setOrgId] = useState<string>('');
  const [branchId, setBranchId] = useState<string>('');
  const [empSearch, setEmpSearch] = useState<string>('');
  const [approveStatus, setApproveStatus] = useState<string>('');
  const [isBillable, setIsBillable] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('2026-11-01');
  const [toDate, setToDate] = useState<string>('2026-11-30');

  const submitWithKind = (kind: 'logs' | 'defaulters' | 'billable') => {
    setReportKind(kind);
    onRunFilter({
      report_kind: kind,
      team_id: teamId || undefined,
      org_id: orgId || undefined,
      branch_id: branchId || undefined,
      search: empSearch || undefined,
      approve_status: approveStatus || undefined,
      is_billable: isBillable || undefined,
      from_date: fromDate,
      to_date: toDate,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'logs', label: 'Timesheet Logs & Approval' },
          { id: 'defaulters', label: 'Missing Timesheet Defaulters (Present, 0h)' },
          { id: 'billable', label: 'Billable vs Non-Billable Utilization' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => submitWithKind(m.id as 'logs' | 'defaulters' | 'billable')}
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
          <label className="block font-semibold text-slate-600 mb-1">Team</label>
          <select
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px]"
          >
            <option value="">All Teams</option>
            {meta?.teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Client Site / Org</label>
          <select
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px]"
          >
            <option value="">All Orgs</option>
            {meta?.orgs?.map((o) => (
              <option key={o.id} value={o.id}>{o.name} ({o.code})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Branch</label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[130px]"
          >
            <option value="">All Branches</option>
            {meta?.branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Employee</label>
          <input
            type="text"
            value={empSearch}
            onChange={(e) => setEmpSearch(e.target.value)}
            placeholder="Name / VS Code"
            className="px-2.5 py-1.5 rounded-md border border-slate-300 w-36"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Approval Status</label>
          <select
            value={approveStatus}
            onChange={(e) => setApproveStatus(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Billable</label>
          <select
            value={isBillable}
            onChange={(e) => setIsBillable(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
          >
            <option value="">All</option>
            <option value="true">Billable Only</option>
            <option value="false">Non-Billable Only</option>
          </select>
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
          Load Timesheet Report
        </button>
      </form>

      <GenericReportTable
        data={data}
        emptyHint='Select a mode above or search e.g. "timesheet not filled today" / "billable hours nov".'
      />
    </div>
  );
};
