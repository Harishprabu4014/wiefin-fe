import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { GenericReportTable } from '../components/GenericReportTable';
import { KpiStrip, type KpiCardItem } from '../components/KpiStrip';
import { StatusBadge } from '../components/StatusBadge';
import type { AttendanceReport, GenericTabularReport, HubMetaResponse } from '../types/reports';

export type AttendanceSuiteMode =
  | 'checkin_out'
  | 'leave_requests'
  | 'leave_balance'
  | 'change_requests'
  | 'od_wfh'
  | 'penalty';

export const AttendanceView: React.FC<{
  data: AttendanceReport | null;
  suiteData: GenericTabularReport | null;
  activeMode: AttendanceSuiteMode;
  onModeChange: (mode: AttendanceSuiteMode) => void;
  meta: HubMetaResponse | null;
  loading: boolean;
  onRunFilter: (params: Record<string, unknown>) => void;
  onRunSuiteFilter: (params: Record<string, unknown>) => void;
}> = ({ data, suiteData, activeMode, onModeChange, meta, loading, onRunFilter, onRunSuiteFilter }) => {
  const [location, setLocation] = useState<string>('all');
  const [orgId, setOrgId] = useState<string>('');
  const [branchId, setBranchId] = useState<string>('');
  const [reportType, setReportType] = useState<string>('violations');
  const [fromDate, setFromDate] = useState<string>('2026-10-01');
  const [toDate, setToDate] = useState<string>('2026-10-31');
  const [empSearch, setEmpSearch] = useState<string>('');
  const [cutoffIn, setCutoffIn] = useState<string>('10:00:00');
  const [cutoffOut, setCutoffOut] = useState<string>('19:00:00');
  const [graceMins, setGraceMins] = useState<number>(0);
  const [approveStatus, setApproveStatus] = useState<string>('');
  const [subTab, setSubTab] = useState<'scorecard' | 'daily'>('daily');

  const kpis: KpiCardItem[] = useMemo(() => {
    if (!data) return [];
    const s = data.summary;
    const orgSublabel =
      s.org_counts && Object.keys(s.org_counts).length > 0
        ? Object.entries(s.org_counts)
            .slice(0, 3)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · ')
        : `KVB: ${s.kvb_employees} · OMR: ${s.omr_employees}`;
    return [
      { label: 'Employees', value: s.total_employees, sublabel: orgSublabel, accent: 'navy' },
      { label: 'Days Evaluated', value: s.total_records_evaluated, sublabel: `Present: ${s.present_days}`, accent: 'sky' },
      { label: 'Flagged Violations', value: s.flagged_violations, sublabel: 'Late or Early', accent: 'rose' },
      { label: 'Late Check-Ins', value: s.late_check_ins, sublabel: `Cutoff ${cutoffIn}`, accent: 'amber' },
      { label: 'Early Check-Outs', value: s.early_check_outs, sublabel: `Cutoff ${cutoffOut}`, accent: 'amber' },
      { label: 'Leave / Perm Days', value: s.leave_days, sublabel: `Both L+E: ${s.both_late_and_early}`, accent: 'emerald' },
    ];
  }, [data, cutoffIn, cutoffOut]);

  const buildSuitePayload = (mode: AttendanceSuiteMode) => ({
    report_kind: mode,
    location,
    org_id: orgId || undefined,
    branch_id: branchId || undefined,
    from_date: fromDate,
    to_date: toDate,
    search: empSearch || undefined,
    approve_status: approveStatus || undefined,
  });

  const handleModeSwitch = (mode: AttendanceSuiteMode) => {
    onModeChange(mode);
    if (mode !== 'checkin_out') {
      onRunSuiteFilter(buildSuitePayload(mode));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeMode === 'checkin_out') {
      onRunFilter({
        location,
        org_id: orgId || undefined,
        branch_id: branchId || undefined,
        report_type: reportType,
        from_date: fromDate,
        to_date: toDate,
        search: empSearch || undefined,
        cutoff_in: cutoffIn,
        cutoff_out: cutoffOut,
        grace_mins: graceMins,
      });
    } else {
      onRunSuiteFilter(buildSuitePayload(activeMode));
    }
  };

  return (
    <div className="space-y-4">
      {/* HRMS Attendance Hub Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'checkin_out', label: 'Check-In / Out & Violations' },
          { id: 'leave_requests', label: 'Leave Requests' },
          { id: 'leave_balance', label: 'Leave Balance' },
          { id: 'change_requests', label: 'Attendance Change Requests (CR)' },
          { id: 'od_wfh', label: 'OD & WFH / WFA' },
          { id: 'penalty', label: 'Penalty & Reduction Days' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => handleModeSwitch(m.id as AttendanceSuiteMode)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              activeMode === m.id
                ? 'bg-navy-800 text-white border-navy-800'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-sm flex flex-wrap items-end gap-3 text-xs"
      >
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Client Site / Org</label>
          <select
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white min-w-[140px]"
          >
            <option value="">All Client Sites (VBHC / NAC / KVB...)</option>
            {meta?.orgs?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Location Preset</label>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
          >
            <option value="all">All Client Sites</option>
            <option value="kvb">KVB (B002 + Punches)</option>
            <option value="omr">OMR (B001)</option>
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Specific Branch</label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
          >
            <option value="">Use Location Group</option>
            {meta?.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>

        {activeMode === 'checkin_out' ? (
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Filter Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
            >
              <option value="all">All Logs</option>
              <option value="violations">Violations (Late / Early)</option>
              <option value="late_check_in">Late Check-In Only</option>
              <option value="early_check_out">Early Check-Out Only</option>
            </select>
          </div>
        ) : (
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
        )}

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Employee</label>
          <input
            type="text"
            value={empSearch}
            onChange={(e) => setEmpSearch(e.target.value)}
            placeholder="Name / Code"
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

        <div>
          <label className="block font-semibold text-slate-600 mb-1">Grace (min)</label>
          <input
            type="number"
            min={0}
            value={graceMins}
            onChange={(e) => setGraceMins(Number(e.target.value) || 0)}
            className="px-2 py-1.5 rounded-md border border-slate-300 w-16 font-mono"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Generate Attendance
        </button>
      </form>

      {activeMode !== 'checkin_out' ? (
        <GenericReportTable data={suiteData} />
      ) : data && (
        <>
          <KpiStrip items={kpis} />

          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 pt-3 border-b border-slate-200 flex gap-2 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setSubTab('daily')}
                className={`px-3.5 py-2 text-xs font-semibold border-b-2 ${
                  subTab === 'daily' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
                }`}
              >
                Daily Attendance &amp; Violations ({data.records.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('scorecard')}
                className={`px-3.5 py-2 text-xs font-semibold border-b-2 ${
                  subTab === 'scorecard' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
                }`}
              >
                Employee Scorecard ({data.employee_summary.length})
              </button>
            </div>

            {subTab === 'scorecard' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Code</th>
                      <th className="px-3.5 py-2.5">Employee</th>
                      <th className="px-3.5 py-2.5">Location / Branch</th>
                      <th className="px-3.5 py-2.5 text-center">Present</th>
                      <th className="px-3.5 py-2.5 text-center">Late In</th>
                      <th className="px-3.5 py-2.5 text-center">Early Out</th>
                      <th className="px-3.5 py-2.5 text-center">Both</th>
                      <th className="px-3.5 py-2.5 text-center">Violations</th>
                      <th className="px-3.5 py-2.5 text-center">CR Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.employee_summary.map((e) => (
                      <tr key={e.emp_id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-navy-800">{e.emp_code}</td>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">{e.emp_name}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">{e.branch_info}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono">{e.present_days}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono text-amber-700 font-semibold">{e.late_check_in_days}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono text-amber-700 font-semibold">{e.early_check_out_days}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono text-rose-700 font-semibold">{e.both_days}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono font-bold">{e.total_violations}</td>
                        <td className="px-3.5 py-2.5 text-center font-mono">{e.cr_count}</td>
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
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Employee</th>
                      <th className="px-3 py-2.5">Branch</th>
                      <th className="px-3 py-2.5">Check-In</th>
                      <th className="px-3 py-2.5">Check-Out</th>
                      <th className="px-3 py-2.5">Violation</th>
                      <th className="px-3 py-2.5">Leave / Perm</th>
                      <th className="px-3 py-2.5">Change Request</th>
                      <th className="px-3 py-2.5">Assessment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.records.map((r, idx) => (
                      <tr key={`${r.emp_id}-${r.date}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{r.date}</div>
                          <div className="text-[10px] text-slate-400">{r.day}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{r.emp_name}</div>
                          <div className="font-mono text-[10px] text-slate-500">{r.emp_code}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{r.branch_info}</td>
                        <td className={`px-3 py-2.5 font-mono ${r.is_late ? 'text-rose-700 font-semibold' : 'text-slate-700'}`}>
                          {r.actual_check_in || '-'}
                          {r.late_mins > 0 && <span className="block text-[10px]">+{r.late_mins}m</span>}
                        </td>
                        <td className={`px-3 py-2.5 font-mono ${r.is_early ? 'text-amber-700 font-semibold' : 'text-slate-700'}`}>
                          {r.actual_check_out || '-'}
                          {r.early_mins > 0 && <span className="block text-[10px]">-{r.early_mins}m</span>}
                        </td>
                        <td className="px-3 py-2.5"><StatusBadge value={r.violation_type} compact /></td>
                        <td className="px-3 py-2.5 text-slate-600">{r.leave_status}</td>
                        <td className="px-3 py-2.5 text-[11px]">
                          {r.cr_applied ? (
                            <div>
                              <StatusBadge value={r.cr_status || 'Applied'} compact />
                              <div className="text-slate-500 mt-0.5 line-clamp-1">{r.cr_reason}</div>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{r.assessment}</td>
                      </tr>
                    ))}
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
