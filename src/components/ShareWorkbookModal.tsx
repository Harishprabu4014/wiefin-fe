import React, { useEffect, useState } from 'react';
import { Check, Copy, Globe, Lock, Mail, Search, Share2, Trash2, UserPlus, X } from 'lucide-react';
import {
  fetchWorkbookShares,
  removeWorkbookShare,
  searchShareTargets,
  upsertWorkbookShare,
} from '../api/savedReports';
import type { SavedReportShareItem, SavedReportSummary, ShareTargetItem } from '../types/reports';

export const ShareWorkbookModal: React.FC<{
  workbook: SavedReportSummary;
  onClose: () => void;
  onVisibilityUpdated?: (nextVis: number, nextLabel: string) => void;
}> = ({ workbook, onClose, onVisibilityUpdated }) => {
  const [visibility, setVisibility] = useState<number>(workbook.visibility);
  const [shares, setShares] = useState<SavedReportShareItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [shareTab, setShareTab] = useState<'email' | 'directory'>('email');
  const [receiverEmail, setReceiverEmail] = useState('');
  const [emailPerm, setEmailPerm] = useState<number>(3);
  const [expiryDays, setExpiryDays] = useState<string>('');

  const [targetQuery, setTargetQuery] = useState('');
  const [targets, setTargets] = useState<ShareTargetItem[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<ShareTargetItem | null>(null);
  const [permChoice, setPermChoice] = useState<number>(3);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [mailNotice, setMailNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const isOwner = workbook.permission >= 4;
  const shareUrl = `${window.location.origin}/?sheet=${workbook.share_uid}`;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetchWorkbookShares(workbook.id);
        if (!active) return;
        setVisibility(res.visibility);
        setShares(res.shares || []);
      } catch (err: any) {
        if (active) setError(err?.message || 'Failed to load sharing rules.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [workbook.id]);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await searchShareTargets(targetQuery);
        setTargets(res.items || []);
      } catch {
        setTargets([]);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [targetQuery]);

  const handleVisibilityChange = async (nextVis: number) => {
    if (!isOwner) return;
    setBusy(true);
    setError(null);
    try {
      const res = await upsertWorkbookShare(workbook.id, { visibility: nextVis });
      setVisibility(res.visibility);
      setShares(res.shares || []);
      onVisibilityUpdated?.(res.visibility, res.visibility_label);
    } catch (err: any) {
      setError(err?.message || 'Could not update visibility.');
    } finally {
      setBusy(false);
    }
  };

  const applyMailStatus = (emailStatus?: { sent: boolean; to?: string; error?: string } | null) => {
    if (!emailStatus) return;
    if (emailStatus.sent) {
      setMailNotice({ ok: true, text: `Spreadsheet invite email sent to ${emailStatus.to || 'recipient'}.` });
    } else {
      setMailNotice({
        ok: false,
        text: `Share saved, but invite email failed (${emailStatus.to || 'recipient'}): ${emailStatus.error || 'SMTP error'}`,
      });
    }
  };

  const handleAddEmailShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiverEmail.trim() || !isOwner) return;
    setBusy(true);
    setError(null);
    setMailNotice(null);
    try {
      const res = await upsertWorkbookShare(workbook.id, {
        target_email: receiverEmail.trim(),
        permission: emailPerm,
        expires_in_days: expiryDays ? Number(expiryDays) : undefined,
        share_base_url: window.location.origin,
      });
      setShares(res.shares || []);
      applyMailStatus(res.email_status);
      setReceiverEmail('');
      setExpiryDays('');
    } catch (err: any) {
      setError(err?.message || 'Could not share with email.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDirectoryShare = async () => {
    if (!selectedTarget || !isOwner) return;
    setBusy(true);
    setError(null);
    setMailNotice(null);
    try {
      const res = await upsertWorkbookShare(workbook.id, {
        target_type: selectedTarget.target_type,
        target_id: selectedTarget.target_id,
        permission: permChoice,
        share_base_url: window.location.origin,
      });
      setShares(res.shares || []);
      applyMailStatus(res.email_status);
      setSelectedTarget(null);
      setTargetQuery('');
    } catch (err: any) {
      setError(err?.message || 'Could not add directory share.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendEmail = async (shareId: number) => {
    if (!isOwner) return;
    setResendingId(shareId);
    setError(null);
    setMailNotice(null);
    try {
      const res = await upsertWorkbookShare(workbook.id, {
        resend_share_id: shareId,
        share_base_url: window.location.origin,
      });
      setShares(res.shares || []);
      applyMailStatus(res.email_status);
    } catch (err: any) {
      setError(err?.message || 'Could not send invite email.');
    } finally {
      setResendingId(null);
    }
  };

  const handleRemoveShare = async (shareId: number) => {
    if (!isOwner) return;
    setBusy(true);
    setError(null);
    try {
      const res = await removeWorkbookShare(workbook.id, shareId);
      setShares(res.shares || []);
    } catch (err: any) {
      setError(err?.message || 'Could not revoke access.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedId(key);
    setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden text-xs">
        <div className="px-5 py-3.5 bg-navy-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-sky-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">Share Report Sheet</h3>
              <p className="text-[11px] text-slate-300 truncate max-w-[380px]">{workbook.title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-rose-700">{error}</div>
          )}

          {mailNotice && (
            <div
              className={`px-3 py-2 rounded-md border ${
                mailNotice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {mailNotice.text}
            </div>
          )}

          {/* General Visibility */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 flex items-center gap-1.5">
              {visibility <= 2 ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Globe className="w-3.5 h-3.5 text-emerald-600" />}
              General Access
            </label>
            <select
              value={visibility}
              disabled={!isOwner || busy}
              onChange={(e) => handleVisibilityChange(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white disabled:bg-slate-100"
            >
              <option value={1}>Private (Only Owner &amp; explicitly added recipients)</option>
              <option value={2}>Shared Only (Owner + emails/employees listed below)</option>
              <option value={3}>Org-Wide View (All employees can view &amp; download)</option>
              <option value={4}>Org-Wide Edit (All employees can view &amp; edit together)</option>
            </select>
          </div>

          {isOwner && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 overflow-hidden">
              <div className="flex border-b border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setShareTab('email')}
                  className={`flex-1 py-2 font-semibold border-b-2 ${
                    shareTab === 'email' ? 'border-navy-800 text-navy-900' : 'border-transparent text-slate-500'
                  }`}
                >
                  Share by Email (Work / Personal / Client / Vendor)
                </button>
                <button
                  type="button"
                  onClick={() => setShareTab('directory')}
                  className={`flex-1 py-2 font-semibold border-b-2 ${
                    shareTab === 'directory' ? 'border-navy-800 text-navy-900' : 'border-transparent text-slate-500'
                  }`}
                >
                  Internal Directory (Employees / Teams)
                </button>
              </div>

              {shareTab === 'email' ? (
                <form onSubmit={handleAddEmailShare} className="p-3 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[220px]">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={receiverEmail}
                        onChange={(e) => setReceiverEmail(e.target.value)}
                        placeholder="e.g. harishprabu.s@vsolv.co.in or personal/client/vendor email"
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
                      />
                    </div>
                    <select
                      value={emailPerm}
                      onChange={(e) => setEmailPerm(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
                    >
                      <option value={3}>Editor</option>
                      <option value={1}>Viewer</option>
                      <option value={2}>Commenter</option>
                    </select>
                    <select
                      value={expiryDays}
                      onChange={(e) => setExpiryDays(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
                      title="Link Expiry"
                    >
                      <option value="">No Expiry</option>
                      <option value="7">7 Days</option>
                      <option value="30">30 Days</option>
                      <option value="90">90 Days</option>
                    </select>
                    <button
                      type="submit"
                      disabled={!receiverEmail.trim() || busy}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 disabled:opacity-40 text-white font-semibold"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Share
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-3 space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={targetQuery}
                        onChange={(e) => {
                          setTargetQuery(e.target.value);
                          setSelectedTarget(null);
                        }}
                        placeholder="Search employee name, code, email, team, org..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
                      />
                    </div>
                    <select
                      value={permChoice}
                      onChange={(e) => setPermChoice(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white"
                    >
                      <option value={3}>Editor</option>
                      <option value={1}>Viewer</option>
                      <option value={2}>Commenter</option>
                    </select>
                    <button
                      type="button"
                      disabled={!selectedTarget || busy}
                      onClick={handleAddDirectoryShare}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-navy-800 hover:bg-navy-900 disabled:opacity-40 text-white font-semibold"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>

                  {targetQuery.trim() && !selectedTarget && targets.length > 0 && (
                    <div className="max-h-36 overflow-y-auto bg-white rounded-md border border-slate-200 divide-y divide-slate-100">
                      {targets.map((t) => (
                        <button
                          key={`${t.target_type}-${t.target_id}`}
                          type="button"
                          onClick={() => {
                            setSelectedTarget(t);
                            setTargetQuery(t.label);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-sky-50 flex items-center justify-between"
                        >
                          <span className="font-medium text-slate-800">{t.label}</span>
                          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {t.target_type_label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Active Access List */}
          <div className="space-y-1.5">
            <div className="font-semibold text-slate-700">Share Access &amp; Sender/Receiver Audit</div>
            {loading ? (
              <div className="text-slate-400 py-3">Loading access list...</div>
            ) : shares.length === 0 ? (
              <div className="text-slate-400 py-2">No explicit shares added yet.</div>
            ) : (
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md">
                {shares.map((s) => {
                  const personalLink = s.access_token
                    ? `${window.location.origin}/?sheet=${workbook.share_uid}&access_token=${encodeURIComponent(s.access_token)}`
                    : shareUrl;
                  return (
                    <div key={s.id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-800 truncate">{s.target_label}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] uppercase font-bold">
                            {s.target_type_label}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {s.sender_email
                            ? `Shared by ${s.shared_by_name || ''} (${s.sender_email})`
                            : s.shared_by_name
                              ? `Shared by ${s.shared_by_name}`
                              : ''}
                          {s.expires_at ? ` · Expires ${s.expires_at}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                          {s.permission_label}
                        </span>
                        {s.access_token && (
                          <button
                            type="button"
                            onClick={() => copyText(`tok-${s.id}`, personalLink)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium"
                            title="Copy direct invite link for this email"
                          >
                            {copiedId === `tok-${s.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            Link
                          </button>
                        )}
                        {s.target_email && (
                          isOwner ? (
                            <button
                              type="button"
                              disabled={resendingId !== null || busy}
                              onClick={() => handleResendEmail(s.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 disabled:opacity-45"
                              title={`Send spreadsheet invite email to ${s.target_email}`}
                            >
                              <Mail className="w-3.5 h-3.5 text-emerald-700" />
                              {resendingId === s.id ? 'Sending...' : 'Send Mail'}
                            </button>
                          ) : (
                            <a
                              href={`mailto:${encodeURIComponent(s.target_email)}?subject=${encodeURIComponent(`Shared Report Sheet: ${workbook.title}`)}&body=${encodeURIComponent(`Open report sheet:\n${personalLink}`)}`}
                              className="p-1 rounded border border-slate-200 hover:bg-slate-100 text-slate-700"
                              title={`Email invite to ${s.target_email}`}
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </a>
                          )
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveShare(s.id)}
                            className="text-rose-600 hover:text-rose-800 p-1"
                            title="Revoke access"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Copy Base Link */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
            <div className="text-[11px] text-slate-500 truncate font-mono">{shareUrl}</div>
            <button
              type="button"
              onClick={() => copyText('base', shareUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 hover:bg-slate-50 font-semibold text-slate-700 shrink-0"
            >
              {copiedId === 'base' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'base' ? 'Copied Link' : 'Copy Sheet Link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
