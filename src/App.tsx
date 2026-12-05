import React, { useEffect, useState } from 'react';
import { Bug, Clock, Database, FileSpreadsheet, GitBranch, KeyRound, Layers, Loader2, Mail, Timer, UserCheck, Users } from 'lucide-react';
import {
  executeSmartReport,
  exportAttendanceExcel,
  exportBugMovementExcel,
  exportDynamicWorkExcel,
  exportEmployee360Excel,
  exportHrmsAttendanceSuiteExcel,
  exportPipelineReleaseExcel,
  exportSmartExcel,
  exportSprintStoryExcel,
  exportTimesheetExcel,
  fetchAttendanceReport,
  fetchBugMovementReport,
  fetchDynamicWorkReport,
  fetchEmployee360Report,
  fetchHrmsAttendanceSuite,
  fetchHubMeta,
  fetchPipelineReleaseReport,
  fetchSprintStoryReport,
  fetchTimesheetReport,
} from './api/reports';
import {
  API_ENV_PRESETS,
  getApiSettings,
  loginToDoApi,
  normalizeBaseUrl,
  resolveDisplayBaseUrl,
  saveApiSettings,
  type ApiSettings,
} from './api/client';
import { EmployeeDisambiguationCard } from './components/EmployeeDisambiguationCard';
import { ResolvedBanner } from './components/ResolvedBanner';
import { TimelineDrawer, type TimelineDrawerItem } from './components/TimelineDrawer';
import { TopCommandBar } from './components/TopCommandBar';
import { exportAndSaveReport, fetchGuestWorkbook, fetchSavedWorkbook, verifyGuestSheetEmail } from './api/savedReports';
import type {
  AttendanceReport,
  BugMovementReport,
  DisambiguationInfo,
  DynamicWorkReport,
  EntityMatch,
  GenericTabularReport,
  GuestCollaboratorContext,
  HubMetaResponse,
  ReportDomain,
  ResolvedQueryMeta,
  SavedReportDetail,
  SavedReportSummary,
  SprintStoryData,
} from './types/reports';
import { AttendanceView, type AttendanceSuiteMode } from './views/AttendanceView';
import { BugMovementView } from './views/BugMovementView';
import { DynamicWorkView } from './views/DynamicWorkView';
import { Employee360View } from './views/Employee360View';
import { PipelineReleaseView } from './views/PipelineReleaseView';
import { SavedReportsVaultView } from './views/SavedReportsVaultView';
import { SpreadsheetWorkspaceView } from './views/SpreadsheetWorkspaceView';
import { SprintStoryView } from './views/SprintStoryView';
import { TimesheetView } from './views/TimesheetView';

const TABS: Array<{ id: ReportDomain; label: string; icon: React.ReactNode }> = [
  { id: 'dynamic_work', label: 'Work, Tasks & Quality', icon: <Users className="w-4 h-4" /> },
  { id: 'attendance', label: 'Attendance, Leave & Penalty', icon: <Clock className="w-4 h-4" /> },
  { id: 'bug_movement', label: 'Bug Push Audit', icon: <Bug className="w-4 h-4" /> },
  { id: 'pipeline_release', label: 'Pipeline & Env', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'timesheet', label: 'Timesheet & Hours', icon: <Timer className="w-4 h-4" /> },
  { id: 'sprint_story', label: 'Sprint & Story', icon: <Layers className="w-4 h-4" /> },
  { id: 'employee_360', label: 'Employee 360° & HR', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'saved_vault', label: 'Saved S3 Sheets', icon: <FileSpreadsheet className="w-4 h-4" /> },
];

export default function App() {
  const [settings, setSettings] = useState<ApiSettings>(() => getApiSettings());
  const [activeTab, setActiveTab] = useState<ReportDomain>('dynamic_work');
  const [query, setQuery] = useState<string>('');
  const [meta, setMeta] = useState<HubMetaResponse | null>(null);

  const [resolvedMeta, setResolvedMeta] = useState<ResolvedQueryMeta | null>(null);
  const [disambiguation, setDisambiguation] = useState<DisambiguationInfo | null>(null);
  const [lastSmartPayload, setLastSmartPayload] = useState<Record<string, unknown> | null>(null);

  const [dynamicData, setDynamicData] = useState<DynamicWorkReport | null>(null);
  const [attendanceData, setAttendanceData] = useState<AttendanceReport | null>(null);
  const [attendanceSuiteMode, setAttendanceSuiteMode] = useState<AttendanceSuiteMode>('checkin_out');
  const [hrmsSuiteData, setHrmsSuiteData] = useState<GenericTabularReport | null>(null);
  const [bugData, setBugData] = useState<BugMovementReport | null>(null);
  const [pipelineData, setPipelineData] = useState<GenericTabularReport | null>(null);
  const [timesheetData, setTimesheetData] = useState<GenericTabularReport | null>(null);
  const [sprintData, setSprintData] = useState<SprintStoryData | null>(null);
  const [emp360Data, setEmp360Data] = useState<GenericTabularReport | null>(null);

  const [lastDynamicFilter, setLastDynamicFilter] = useState<Record<string, unknown>>({});
  const [lastAttendanceFilter, setLastAttendanceFilter] = useState<Record<string, unknown>>({ location: 'all', report_type: 'violations' });
  const [lastHrmsSuiteFilter, setLastHrmsSuiteFilter] = useState<Record<string, unknown>>({ report_kind: 'leave_requests' });
  const [lastBugFilter, setLastBugFilter] = useState<Record<string, unknown>>({});
  const [lastPipelineFilter, setLastPipelineFilter] = useState<Record<string, unknown>>({ report_kind: 'release_logs' });
  const [lastTimesheetFilter, setLastTimesheetFilter] = useState<Record<string, unknown>>({ report_kind: 'logs' });
  const [lastSprintFilter, setLastSprintFilter] = useState<Record<string, unknown>>({});
  const [lastEmp360Filter, setLastEmp360Filter] = useState<Record<string, unknown>>({ report_kind: 'scorecard_360' });

  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [savingToS3, setSavingToS3] = useState<boolean>(false);
  const [activeWorkbook, setActiveWorkbook] = useState<SavedReportDetail | null>(null);
  const [guestContext, setGuestContext] = useState<GuestCollaboratorContext | null>(null);
  const [pendingShareUid, setPendingShareUid] = useState<string | null>(null);
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [drawerItem, setDrawerItem] = useState<TimelineDrawerItem | null>(null);
  const [openSettingsTrigger, setOpenSettingsTrigger] = useState<number>(0);

  // Inline DO Login card state when unauthenticated
  const [inlineUser, setInlineUser] = useState('');
  const [inlinePass, setInlinePass] = useState('');
  const [inlineToken, setInlineToken] = useState('');
  const [inlineMode, setInlineMode] = useState<'login' | 'token' | 'guest_email'>('login');
  const [authBusy, setAuthBusy] = useState(false);

  const isAuthenticated = Boolean(settings.knoxToken.trim());

  const loadMeta = async () => {
    if (!settings.knoxToken.trim()) {
      setMeta(null);
      return;
    }
    try {
      const m = await fetchHubMeta();
      setMeta(m);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to reach Wisefin DO backend (/taskserv/report_hub/meta).');
    }
  };

  useEffect(() => {
    loadMeta();
  }, [settings.knoxToken, settings.baseUrl]);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const sheetParam = sp.get('sheet');
    const accessTok = sp.get('access_token');
    if (!sheetParam) return;

    if (accessTok) {
      setLoading(true);
      fetchGuestWorkbook(sheetParam, accessTok)
        .then((res) => {
          setGuestContext(res.guest);
          setActiveWorkbook(res.workbook);
          setActiveTab('saved_vault');
        })
        .catch((err: any) => setErrorMsg(err?.message || 'Failed to open shared sheet link.'))
        .finally(() => setLoading(false));
      return;
    }

    if (settings.knoxToken.trim()) {
      setActiveTab('saved_vault');
      fetchSavedWorkbook(sheetParam)
        .then((res) => setActiveWorkbook(res.workbook))
        .catch((err: any) => setErrorMsg(err?.message || 'Failed to open shared sheet.'));
    } else {
      setPendingShareUid(sheetParam);
      setInlineMode('guest_email');
    }
  }, [settings.knoxToken]);

  const handleGuestEmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingShareUid || !guestEmail.trim()) return;
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const res = await verifyGuestSheetEmail(pendingShareUid, guestEmail.trim());
      setGuestContext(res.guest);
      setActiveWorkbook(res.workbook);
      setActiveTab('saved_vault');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Email verification failed for this shared sheet.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      if (inlineMode === 'login') {
        await loginToDoApi(inlineUser, inlinePass);
        setInlinePass('');
      } else {
        if (!inlineToken.trim()) throw new Error('Please paste a valid Knox token.');
        saveApiSettings({ ...settings, knoxToken: inlineToken.trim() });
      }
      setSettings(getApiSettings());
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSmartSearch = async (rawQ: string, extraOverrides: Record<string, unknown> = {}) => {
    const trimmed = rawQ.trim();
    if (!trimmed && Object.keys(extraOverrides).length === 0) return;

    setLoading(true);
    setErrorMsg(null);
    setDisambiguation(null);
    const payload = { query: trimmed, ...extraOverrides };
    try {
      const res = await executeSmartReport(payload);
      setResolvedMeta(res.resolved_query);
      const targetTab = res.resolved_query.report_type;
      const uiTab: ReportDomain = targetTab === 'hrms_attendance_suite' ? 'attendance' : targetTab;
      setActiveTab(uiTab);

      if (res.needs_selection || res.status === 'disambiguation_required') {
        setDisambiguation(res.resolved_query.disambiguation || null);
        return;
      }

      setLastSmartPayload(payload);
      if (targetTab === 'attendance') {
        setAttendanceSuiteMode('checkin_out');
        setAttendanceData(res.report_data as AttendanceReport);
      } else if (targetTab === 'hrms_attendance_suite') {
        const suiteRes = res.report_data as GenericTabularReport;
        setHrmsSuiteData(suiteRes);
        setAttendanceSuiteMode((suiteRes?.report_kind as AttendanceSuiteMode) || 'leave_requests');
      } else if (targetTab === 'bug_movement') {
        setBugData(res.report_data as BugMovementReport);
      } else if (targetTab === 'pipeline_release') {
        setPipelineData(res.report_data as GenericTabularReport);
      } else if (targetTab === 'timesheet') {
        setTimesheetData(res.report_data as GenericTabularReport);
      } else if (targetTab === 'employee_360') {
        setEmp360Data(res.report_data as GenericTabularReport);
      } else {
        setDynamicData(res.report_data as DynamicWorkReport);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to execute smart search.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAmbiguous = (entity: EntityMatch) => {
    const overrides: Record<string, unknown> = {};
    if (entity.type === 'employee') overrides.emp_id = entity.id;
    else if (entity.type === 'team') overrides.team_id = entity.id;
    else if (entity.type === 'client') overrides.client_id = entity.id;
    else if (entity.type === 'project') overrides.project_id = entity.id;
    else if (entity.type === 'module') overrides.module_id = entity.id;
    else if (entity.type === 'branch') overrides.branch_id = entity.id;
    else if (entity.type === 'org') overrides.org_id = entity.id;
    else if (entity.type === 'sprint') overrides.sprint_id = entity.id;
    handleSmartSearch(query, overrides);
  };

  const handleDynamicFilter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastDynamicFilter(params);
    try {
      const res = await fetchDynamicWorkReport(params);
      setDynamicData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load dynamic work report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleAttendanceFilter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setAttendanceSuiteMode('checkin_out');
    setLastAttendanceFilter(params);
    try {
      const res = await fetchAttendanceReport(params);
      setAttendanceData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load attendance report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleHrmsSuiteFilter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastHrmsSuiteFilter(params);
    try {
      const res = await fetchHrmsAttendanceSuite(params);
      setHrmsSuiteData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load HRMS attendance suite report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handlePipelineFilter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastPipelineFilter(params);
    try {
      const res = await fetchPipelineReleaseReport(params);
      setPipelineData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load pipeline release report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleTimesheetFilter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastTimesheetFilter(params);
    try {
      const res = await fetchTimesheetReport(params);
      setTimesheetData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load timesheet report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmp360Filter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastEmp360Filter(params);
    try {
      const res = await fetchEmployee360Report(params);
      setEmp360Data(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load Employee 360 report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleBugFilter = async (params: Record<string, unknown>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastBugFilter(params);
    try {
      const res = await fetchBugMovementReport(params);
      setBugData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load bug movement audit from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleSprintFilter = async (params: Record<string, string | number | undefined>) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedMeta(null);
    setDisambiguation(null);
    setLastSmartPayload(null);
    setLastSprintFilter(params);
    try {
      const res = await fetchSprintStoryReport(params);
      setSprintData(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load sprint story report from DO API.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    setErrorMsg(null);
    try {
      const resolvedUiTab =
        resolvedMeta?.report_type === 'hrms_attendance_suite' ? 'attendance' : resolvedMeta?.report_type;
      if (lastSmartPayload && resolvedUiTab === activeTab) {
        await exportSmartExcel(lastSmartPayload);
      } else if (activeTab === 'attendance') {
        if (attendanceSuiteMode === 'checkin_out') {
          await exportAttendanceExcel(lastAttendanceFilter);
        } else {
          await exportHrmsAttendanceSuiteExcel(lastHrmsSuiteFilter);
        }
      } else if (activeTab === 'bug_movement') {
        await exportBugMovementExcel(lastBugFilter);
      } else if (activeTab === 'pipeline_release') {
        await exportPipelineReleaseExcel(lastPipelineFilter);
      } else if (activeTab === 'timesheet') {
        await exportTimesheetExcel(lastTimesheetFilter);
      } else if (activeTab === 'sprint_story') {
        await exportSprintStoryExcel(lastSprintFilter);
      } else if (activeTab === 'employee_360') {
        await exportEmployee360Excel(lastEmp360Filter);
      } else {
        await exportDynamicWorkExcel(lastDynamicFilter);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Excel export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleSaveToS3AndOpenSheet = async () => {
    setSavingToS3(true);
    setErrorMsg(null);
    try {
      const resolvedUiTab =
        resolvedMeta?.report_type === 'hrms_attendance_suite' ? 'attendance' : resolvedMeta?.report_type;
      let reportDomain: string = activeTab;
      let filters: Record<string, unknown> = lastDynamicFilter;

      if (lastSmartPayload && resolvedUiTab === activeTab) {
        reportDomain = 'smart';
        filters = lastSmartPayload;
      } else if (activeTab === 'attendance') {
        if (attendanceSuiteMode === 'checkin_out') {
          reportDomain = 'attendance';
          filters = lastAttendanceFilter;
        } else {
          reportDomain = 'hrms_attendance_suite';
          filters = lastHrmsSuiteFilter;
        }
      } else if (activeTab === 'bug_movement') {
        filters = lastBugFilter;
      } else if (activeTab === 'pipeline_release') {
        filters = lastPipelineFilter;
      } else if (activeTab === 'timesheet') {
        filters = lastTimesheetFilter;
      } else if (activeTab === 'sprint_story') {
        filters = lastSprintFilter;
      } else if (activeTab === 'employee_360') {
        filters = lastEmp360Filter;
      } else if (activeTab === 'saved_vault') {
        reportDomain = lastSmartPayload ? 'smart' : 'dynamic_work';
        filters = lastSmartPayload || lastDynamicFilter;
      }

      const res = await exportAndSaveReport({
        report_domain: reportDomain,
        filters,
        query: query.trim() || undefined,
        visibility: 3,
      });
      setActiveTab('saved_vault');
      setActiveWorkbook(res.workbook);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to export & save report to S3.');
    } finally {
      setSavingToS3(false);
    }
  };

  const handleOpenWorkbookFromVault = async (wb: SavedReportDetail | SavedReportSummary) => {
    if ('sheets' in wb && Array.isArray(wb.sheets)) {
      setActiveWorkbook(wb);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchSavedWorkbook(wb.id);
      setActiveWorkbook(res.workbook);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load workbook from S3 Vault.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <TopCommandBar
        query={query}
        onQueryChange={setQuery}
        onExecuteSmartSearch={(q, overrides) => handleSmartSearch(q, overrides)}
        onExportCurrentExcel={handleExportExcel}
        onSaveToS3AndOpenSheet={handleSaveToS3AndOpenSheet}
        loading={loading}
        exporting={exporting}
        savingToS3={savingToS3}
        settings={settings}
        onSettingsSaved={(next) => {
          setSettings(next);
          setErrorMsg(null);
        }}
        openSettingsTrigger={openSettingsTrigger}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-lg px-4 py-2.5 text-xs flex items-center justify-between">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="font-semibold underline ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {guestContext && activeWorkbook ? (
          <SpreadsheetWorkspaceView
            initialWorkbook={activeWorkbook}
            guestContext={guestContext}
          />
        ) : !isAuthenticated ? (
          <div className="max-w-lg mx-auto mt-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center gap-3">
              <Database className="w-5 h-5 text-sky-300" />
              <div>
                <h2 className="text-sm font-bold">
                  {pendingShareUid ? 'Open Shared Report Sheet or Sign In' : 'Connect to Wisefin DO API'}
                </h2>
                <p className="text-xs text-slate-300">
                  {pendingShareUid
                    ? 'Enter your invited email address (work, personal, client, or vendor) or sign in with Wisefin'
                    : 'Live mode only — sign in to load Teams, Employees, Attendance & Bugs from DO'}
                </p>
              </div>
            </div>

            <div className="px-6 pt-3 border-b border-slate-200 flex gap-3 bg-slate-50 text-xs">
              {pendingShareUid && (
                <button
                  type="button"
                  onClick={() => setInlineMode('guest_email')}
                  className={`pb-2 font-semibold border-b-2 ${
                    inlineMode === 'guest_email' ? 'border-navy-800 text-navy-900' : 'border-transparent text-slate-500'
                  }`}
                >
                  Invited Email Access
                </button>
              )}
              <button
                type="button"
                onClick={() => setInlineMode('login')}
                className={`pb-2 font-semibold border-b-2 ${
                  inlineMode === 'login' ? 'border-navy-800 text-navy-900' : 'border-transparent text-slate-500'
                }`}
              >
                Username &amp; Password
              </button>
              <button
                type="button"
                onClick={() => setInlineMode('token')}
                className={`pb-2 font-semibold border-b-2 ${
                  inlineMode === 'token' ? 'border-navy-800 text-navy-900' : 'border-transparent text-slate-500'
                }`}
              >
                Paste Knox Token
              </button>
            </div>

            {inlineMode === 'guest_email' && pendingShareUid ? (
              <form onSubmit={handleGuestEmailVerify} className="p-6 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Invited Email Address</label>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="e.g. harishprabu.s@vsolv.co.in or personal@gmail.com"
                    className="w-full px-3 py-2 rounded-md border border-slate-300"
                    required
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-navy-800 hover:bg-navy-900 disabled:opacity-50 text-white font-semibold"
                  >
                    {authBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                    Open Shared Sheet
                  </button>
                </div>
              </form>
            ) : (
            <form onSubmit={handleInlineLogin} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Environment</label>
                <div className="grid grid-cols-3 gap-2">
                  {API_ENV_PRESETS.filter((p) => p.id !== 'local').map((preset) => {
                    const currentUrl = resolveDisplayBaseUrl(settings.baseUrl);
                    const isSelected = normalizeBaseUrl(currentUrl) === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          const next = { ...settings, baseUrl: preset.url };
                          saveApiSettings(next);
                          setSettings(next);
                        }}
                        className={`px-2.5 py-2 rounded-md border text-left transition ${
                          isSelected
                            ? 'border-navy-800 bg-navy-800/5 text-navy-900 font-semibold'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <div className="text-[11px]">{preset.label}</div>
                        <div className="text-[9px] font-mono text-slate-400 truncate">{preset.url.replace('https://', '')}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {inlineMode === 'login' ? (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Employee Code / Username</label>
                    <input
                      type="text"
                      value={inlineUser}
                      onChange={(e) => setInlineUser(e.target.value)}
                      placeholder="e.g. VS0129 or 0ADMIN"
                      className="w-full px-3 py-2 rounded-md border border-slate-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Password</label>
                    <input
                      type="password"
                      value={inlinePass}
                      onChange={(e) => setInlinePass(e.target.value)}
                      placeholder="Enter DO password"
                      className="w-full px-3 py-2 rounded-md border border-slate-300"
                      required
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Knox Token</label>
                  <input
                    type="password"
                    value={inlineToken}
                    onChange={(e) => setInlineToken(e.target.value)}
                    placeholder="Paste Knox Token here"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono"
                    required
                  />
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setOpenSettingsTrigger((c) => c + 1)}
                  className="text-slate-500 hover:text-navy-800 underline"
                >
                  Custom / Localhost URL ({resolveDisplayBaseUrl(settings.baseUrl)})
                </button>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-navy-800 hover:bg-navy-900 disabled:opacity-50 text-white font-semibold"
                >
                  {authBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                  Connect to DO Data
                </button>
              </div>
            </form>
            )}
          </div>
        ) : (
          <>
            <ResolvedBanner resolved={resolvedMeta} onSelectAmbiguous={handleSelectAmbiguous} />

            {disambiguation?.required && (
              <EmployeeDisambiguationCard
                disambiguation={disambiguation}
                resolved={resolvedMeta}
                loading={loading}
                onSelectEmployee={(emp) => handleSmartSearch(query, { emp_id: emp.id })}
                onDismiss={() => setDisambiguation(null)}
              />
            )}

            {/* Domain Navigation Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    if (t.id !== 'saved_vault') setActiveWorkbook(null);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === t.id
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'dynamic_work' && (
              <>
                {!dynamicData && !loading && (
                  <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
                    Connected to DO API ({meta?.teams?.length ?? 0} teams, {meta?.clients?.length ?? 0} clients loaded).
                    Type a query above like <span className="font-mono font-semibold text-navy-800">"ui"</span> or{' '}
                    <span className="font-mono font-semibold text-navy-800">"harish oct task report"</span>, or use the filters below.
                  </div>
                )}
                <DynamicWorkView
                  data={dynamicData}
                  meta={meta}
                  loading={loading}
                  onRunFilter={handleDynamicFilter}
                  onInspectTimeline={setDrawerItem}
                />
              </>
            )}

            {activeTab === 'attendance' && (
              <AttendanceView
                data={attendanceData}
                suiteData={hrmsSuiteData}
                activeMode={attendanceSuiteMode}
                onModeChange={setAttendanceSuiteMode}
                meta={meta}
                loading={loading}
                onRunFilter={handleAttendanceFilter}
                onRunSuiteFilter={handleHrmsSuiteFilter}
              />
            )}

            {activeTab === 'bug_movement' && (
              <BugMovementView
                data={bugData}
                meta={meta}
                loading={loading}
                onRunFilter={handleBugFilter}
                onInspectTimeline={setDrawerItem}
              />
            )}

            {activeTab === 'pipeline_release' && (
              <PipelineReleaseView
                data={pipelineData}
                meta={meta}
                loading={loading}
                onRunFilter={handlePipelineFilter}
              />
            )}

            {activeTab === 'timesheet' && (
              <TimesheetView
                data={timesheetData}
                meta={meta}
                loading={loading}
                onRunFilter={handleTimesheetFilter}
              />
            )}

            {activeTab === 'sprint_story' && (
              <SprintStoryView
                data={sprintData}
                meta={meta}
                loading={loading}
                onRunFilter={handleSprintFilter}
              />
            )}

            {activeTab === 'employee_360' && (
              <Employee360View
                data={emp360Data}
                meta={meta}
                loading={loading}
                onRunFilter={handleEmp360Filter}
              />
            )}

            {activeTab === 'saved_vault' && (
              activeWorkbook ? (
                <SpreadsheetWorkspaceView
                  initialWorkbook={activeWorkbook}
                  onBack={() => setActiveWorkbook(null)}
                  onOpenDifferentWorkbook={(nextWb) => setActiveWorkbook(nextWb)}
                />
              ) : (
                <SavedReportsVaultView
                  meta={meta}
                  onOpenWorkbook={handleOpenWorkbookFromVault}
                />
              )
            )}
          </>
        )}
      </main>

      <TimelineDrawer item={drawerItem} onClose={() => setDrawerItem(null)} />
    </div>
  );
}
