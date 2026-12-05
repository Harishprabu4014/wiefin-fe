import React, { useEffect, useRef, useState } from 'react';
import {
  CloudUpload,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  Search,
  Settings,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { fetchSearchSuggestions } from '../api/reports';
import {
  clearAuthToken,
  getApiSettings,
  loginToDoApi,
  saveApiSettings,
  type ApiSettings,
} from '../api/client';
import type { EntityMatch } from '../types/reports';

const QUICK_EXAMPLES = [
  'vbhc attendance',
  'nac leave balance',
  'reopened task report',
  'reopen valid issue',
  'reopen invalid issue',
  'leave balance',
  'attendance cr pending',
  'penalty report',
  'timesheet not filled',
  'reopened task report',
  'reopen valid issue',
  'reopen invalid issue',
  'leave balance',
  'attendance cr pending',
  'penalty report',
  'timesheet not filled',
  'check in out report of harish',
];

export const TopCommandBar: React.FC<{
  query: string;
  onQueryChange: (q: string) => void;
  onExecuteSmartSearch: (q: string, overrides?: Record<string, unknown>) => void;
  onExportCurrentExcel: () => void;
  onSaveToS3AndOpenSheet?: () => void;
  loading: boolean;
  exporting: boolean;
  savingToS3?: boolean;
  settings: ApiSettings;
  onSettingsSaved: (next: ApiSettings) => void;
  openSettingsTrigger?: number;
}> = ({
  query,
  onQueryChange,
  onExecuteSmartSearch,
  onExportCurrentExcel,
  onSaveToS3AndOpenSheet,
  loading,
  exporting,
  savingToS3,
  settings,
  onSettingsSaved,
  openSettingsTrigger,
}) => {
    const [suggestions, setSuggestions] = useState<EntityMatch[]>([]);
    const [detectedIntentLabel, setDetectedIntentLabel] = useState<string>('');
    const [showDropdown, setShowDropdown] = useState(false);
    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const [authTab, setAuthTab] = useState<'login' | 'token'>('login');
    const [draftSettings, setDraftSettings] = useState<ApiSettings>(settings);
    const [loginUser, setLoginUser] = useState('');
    const [loginPass, setLoginPass] = useState('');
    const [loginLoading, setLoginLoading] = useState(false);
    const [modalError, setModalError] = useState<string | null>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      setDraftSettings(settings);
    }, [settings]);

    useEffect(() => {
      if (openSettingsTrigger && openSettingsTrigger > 0) {
        setShowSettingsModal(true);
      }
    }, [openSettingsTrigger]);

    useEffect(() => {
      const handleOutside = (e: MouseEvent) => {
        if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
          setShowDropdown(false);
        }
      };
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    useEffect(() => {
      if (!showDropdown || !settings.knoxToken.trim()) {
        setSuggestions([]);
        setDetectedIntentLabel('');
        return;
      }
      const t = setTimeout(async () => {
        try {
          const res = await fetchSearchSuggestions(query);
          setSuggestions(res.suggestions || []);
          setDetectedIntentLabel(res.detected_intent_label || '');
        } catch {
          setSuggestions([]);
          setDetectedIntentLabel('');
        }
      }, 220);
      return () => clearTimeout(t);
    }, [query, showDropdown, settings.knoxToken]);

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      setShowDropdown(false);
      onExecuteSmartSearch(query);
    };

    const handleDoLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!loginUser.trim() || !loginPass) {
        setModalError('Enter your Wisefin DO username/code and password.');
        return;
      }
      setLoginLoading(true);
      setModalError(null);
      try {
        await loginToDoApi(loginUser, loginPass, draftSettings.baseUrl);
        onSettingsSaved(getApiSettings());
        setLoginPass('');
        setShowSettingsModal(false);
      } catch (err: any) {
        setModalError(err?.message || 'DO API authentication failed.');
      } finally {
        setLoginLoading(false);
      }
    };

    const handleSaveTokenSettings = (e: React.FormEvent) => {
      e.preventDefault();
      setModalError(null);
      saveApiSettings({
        baseUrl: draftSettings.baseUrl.trim(),
        knoxToken: draftSettings.knoxToken.trim(),
        username: draftSettings.username,
      });
      onSettingsSaved(getApiSettings());
      setShowSettingsModal(false);
    };

    const handleLogout = () => {
      const next = clearAuthToken();
      onSettingsSaved(next);
      setDraftSettings(next);
    };

    const isConnected = Boolean(settings.knoxToken.trim());

    return (
      <>
        <header className="bg-navy-900 text-white border-b border-navy-800 shadow-sm">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-3">
            {/* Top Brand + Live DO Connection Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center font-bold text-sm tracking-tight">
                  WR
                </div>
                <div>
                  <h1 className="text-base sm:text-lg font-bold tracking-tight">
                    Wisefin Report Command Center
                  </h1>
                  <p className="text-xs text-slate-300">
                    Live DO Backend · Dynamic Team &amp; Employee Work · KVB/OMR Attendance · Bug Release Audits
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition ${isConnected
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
                    }`}
                >
                  {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                  {isConnected
                    ? settings.username
                      ? `DO Connected · ${settings.username}`
                      : `DO Connected (${settings.baseUrl || 'HRMS Dev Proxy'})`
                    : 'Not Connected — Sign In'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowSettingsModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium transition"
                >
                  <Settings className="w-3.5 h-3.5" />
                  DO API Settings
                </button>

                {onSaveToS3AndOpenSheet && (
                  <button
                    type="button"
                    onClick={onSaveToS3AndOpenSheet}
                    disabled={savingToS3 || !isConnected}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-xs font-semibold text-white shadow-sm transition"
                    title="Generate .xlsx, store in AWS S3 Vault, and open collaborative Google-Sheet editor"
                  >
                    {savingToS3 ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
                    {savingToS3 ? 'Saving to S3...' : 'Save to S3 & Sheet'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onExportCurrentExcel}
                  disabled={exporting || !isConnected}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-semibold text-white shadow-sm transition"
                >
                  {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Export Excel
                </button>
              </div>
            </div>

            {/* Universal Smart Search Bar */}
            <div ref={wrapperRef} className="relative">
              <form onSubmit={handleSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onFocus={() => setShowDropdown(true)}
                    onChange={(e) => {
                      onQueryChange(e.target.value);
                      setShowDropdown(true);
                    }}
                    placeholder='Search anything: "check in out report of harish", "vbhc yts report", "kvb bug report", "pending task report"...'
                    className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-400 shadow-inner"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => onQueryChange('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !isConnected}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-white text-sm font-semibold shadow-sm transition whitespace-nowrap"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Run Report
                </button>
              </form>

            {showDropdown && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-lg border border-slate-200 shadow-xl z-40 max-h-80 overflow-y-auto divide-y divide-slate-100">
                {detectedIntentLabel && (
                  <div className="px-4 py-1.5 bg-slate-50 text-[11px] font-semibold text-navy-800 flex items-center justify-between">
                    <span>Detected: {detectedIntentLabel}</span>
                    <span className="font-normal text-slate-500">Pick an entity or press Enter</span>
                  </div>
                )}
                {suggestions.map((s) => (
                  <button
                    key={`${s.type}-${s.id}`}
                    type="button"
                    onClick={() => {
                      const overrides: Record<string, unknown> = {};
                      if (s.type === 'employee') overrides.emp_id = s.id;
                      else if (s.type === 'team') overrides.team_id = s.id;
                      else if (s.type === 'client') overrides.client_id = s.id;
                      else if (s.type === 'project') overrides.project_id = s.id;
                      else if (s.type === 'module') overrides.module_id = s.id;
                      else if (s.type === 'branch') overrides.branch_id = s.id;
                      else if (s.type === 'org') overrides.org_id = s.id;
                      else if (s.type === 'sprint') overrides.sprint_id = s.id;

                        const pickedName = s.name || s.label.replace(/\s*\([^)]*\)$/, '');
                        const wordCount = query.trim() ? query.trim().split(/\s+/).length : 0;
                        let nextQ = query.trim();
                        if (wordCount > 1 && s.matched_token) {
                          const escaped = s.matched_token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                          const replaced = nextQ.replace(new RegExp(`\\b${escaped}\\b`, 'i'), pickedName);
                          nextQ = replaced || nextQ;
                        } else if (wordCount <= 1) {
                          nextQ = pickedName;
                        }
                        onQueryChange(nextQ);
                        setShowDropdown(false);
                        onExecuteSmartSearch(nextQ, overrides);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase font-bold text-[10px]">
                          {s.type}
                        </span>
                        <span className="font-medium text-slate-800">{s.label}</span>
                        {s.org_name && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-medium">
                            {s.org_name}
                          </span>
                        )}
                        {s.branch_name && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium">
                            {s.branch_name}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        →{' '}
                        {s.recommended_report === 'attendance'
                          ? 'Attendance'
                          : s.recommended_report === 'hrms_attendance_suite'
                            ? 'Leave / CR / Penalty'
                            : s.recommended_report === 'bug_movement'
                              ? 'Bug Audit'
                              : s.recommended_report === 'pipeline_release'
                                ? 'Pipeline / Env'
                                : s.recommended_report === 'timesheet'
                                  ? 'Timesheet'
                                  : s.recommended_report === 'employee_360'
                                    ? 'Employee 360°'
                                    : 'Work / Status'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 mr-1">Try:</span>
              {QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  disabled={!isConnected}
                  onClick={() => {
                    onQueryChange(ex);
                    onExecuteSmartSearch(ex);
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 text-slate-200 border border-white/10 transition font-mono text-[11px]"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* DO Backend Authentication & URL Settings Modal */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
              <div className="px-5 py-4 bg-navy-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-sky-300" />
                  <h2 className="font-bold text-sm">Connect to Wisefin DO Backend API</h2>
                </div>
                <button
              type="button"
              onClick={() => setShowSettingsModal(false)}
              className="p-1 rounded hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 pt-3 border-b border-slate-200 flex gap-2 bg-slate-50">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setModalError(null);
              }}
              className={`px-3 py-2 text-xs font-semibold border-b-2 ${authTab === 'login' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
                }`}
            >
              Sign In with Username / Password
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('token');
                setModalError(null);
              }}
              className={`px-3 py-2 text-xs font-semibold border-b-2 ${authTab === 'token' ? 'border-navy-800 text-navy-900 bg-white' : 'border-transparent text-slate-500'
                }`}
            >
              Paste Knox Token Directly
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs">
            {modalError && (
              <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                {modalError}
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">DO Backend Target URL</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setDraftSettings({ ...draftSettings, baseUrl: '' })}
                  className={`px-3 py-2 rounded-md border font-medium text-left ${draftSettings.baseUrl === ''
                    ? 'border-navy-800 bg-navy-800/5 text-navy-900'
                    : 'border-slate-200 text-slate-600'
                    }`}
                >
                  HRMS Dev Proxy (Recommended)
                  <span className="block text-[10px] text-slate-400">Proxies → https://hrms-dev.vsolv.net/api</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDraftSettings({ ...draftSettings, baseUrl: 'https://hrms-dev.vsolv.net/api' })}
                  className={`px-3 py-2 rounded-md border font-medium text-left ${draftSettings.baseUrl === 'https://hrms-dev.vsolv.net/api'
                    ? 'border-navy-800 bg-navy-800/5 text-navy-900'
                    : 'border-slate-200 text-slate-600'
                    }`}
                >
                  Direct HRMS Dev
                  <span className="block text-[10px] text-slate-400">https://hrms-dev.vsolv.net/api</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDraftSettings({ ...draftSettings, baseUrl: 'http://127.0.0.1:8080' })}
                  className={`px-3 py-2 rounded-md border font-medium text-left ${draftSettings.baseUrl === 'http://127.0.0.1:8080'
                    ? 'border-navy-800 bg-navy-800/5 text-navy-900'
                    : 'border-slate-200 text-slate-600'
                    }`}
                >
                  Localhost DO
                  <span className="block text-[10px] text-slate-400">http://127.0.0.1:8080</span>
                </button>
              </div>
              <input
                type="text"
                value={draftSettings.baseUrl}
                onChange={(e) => setDraftSettings({ ...draftSettings, baseUrl: e.target.value })}
                placeholder="Blank for Vite proxy (/taskserv, /atdserv, /usrserv) or enter custom URL"
                className="w-full px-3 py-2 rounded-md border border-slate-200 font-mono text-xs"
              />
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleDoLogin} className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Code / Username</label>
                  <input
                    type="text"
                    value={loginUser}
                    onChange={(e) => setLoginUser(e.target.value)}
                    placeholder="e.g. VS0129 or 0ADMIN"
                    className="w-full px-3 py-2 rounded-md border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3 py-2 rounded-md border border-slate-200"
                  />
                </div>
                <div className="flex items-center justify-between pt-2">
                  {isConnected ? (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 font-medium"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Disconnect
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSettingsModal(false)}
                      className="px-3.5 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loginLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 disabled:opacity-50 text-white font-semibold"
                    >
                      {loginLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Sign In &amp; Connect
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveTokenSettings} className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Knox Authorization Token</label>
                  <input
                    type="password"
                    value={draftSettings.knoxToken}
                    onChange={(e) => setDraftSettings({ ...draftSettings, knoxToken: e.target.value })}
                    placeholder="Paste Knox token from /usrserv/auth_token"
                    className="w-full px-3 py-2 rounded-md border border-slate-200 font-mono text-xs"
                  />
                </div>
                <div className="flex items-center justify-between pt-2">
                  {isConnected ? (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 font-medium"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Clear Token
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSettingsModal(false)}
                      className="px-3.5 py-1.5 rounded-md border border-slate-300 text-slate-700 font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 text-white font-semibold"
                    >
                      Save Token
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    )
  }
      </>
    );
};
