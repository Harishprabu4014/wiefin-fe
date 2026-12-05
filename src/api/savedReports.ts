import { apiRequest, downloadFileGet, guestApiRequest, guestDownloadFileGet, uploadMultipart } from './client';
import type {
  GuestCollaboratorContext,
  SavedReportAuditItem,
  SavedReportDetail,
  SavedReportListResponse,
  SavedReportShareItem,
  SavedReportSyncResponse,
  SavedReportVersionItem,
  ShareTargetItem,
} from '../types/reports';

export async function exportAndSaveReport(payload: {
  report_domain: string;
  filters?: Record<string, unknown>;
  query?: string;
  title?: string;
  visibility?: number;
  org_id?: string | number;
}): Promise<{ status: string; workbook: SavedReportDetail }> {
  return apiRequest('/taskserv/saved_reports/export_and_save', {
    method: 'POST',
    body: payload,
  });
}

export async function uploadXlsxReport(
  file: File,
  title?: string,
  visibility = 3,
  orgId?: string | number,
): Promise<{ status: string; workbook: SavedReportDetail }> {
  const fd = new FormData();
  fd.append('file', file);
  if (title) fd.append('title', title);
  fd.append('visibility', String(visibility));
  if (orgId) fd.append('org_id', String(orgId));
  return uploadMultipart('/taskserv/saved_reports/upload_xlsx', fd);
}

export async function fetchSavedReportsList(params: {
  scope?: 'mine' | 'shared' | 'all' | 'trash';
  q?: string;
  report_domain?: string;
  org_id?: string | number;
  page?: number;
  limit?: number;
}): Promise<SavedReportListResponse> {
  return apiRequest<SavedReportListResponse>('/taskserv/saved_reports', {
    method: 'GET',
    params,
  });
}

export async function fetchSavedWorkbook(identifier: string | number): Promise<{ status: string; workbook: SavedReportDetail }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}`, {
    method: 'GET',
  });
}

export async function updateSavedWorkbookMeta(
  identifier: string | number,
  body: { title?: string; visibility?: number; is_locked?: boolean },
): Promise<{ status: string; workbook: SavedReportDetail }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}`, {
    method: 'PUT',
    body,
  });
}

export async function saveWorkbookOps(
  identifier: string | number,
  body: {
    base_version: number;
    sheets?: any[];
    ops?: any[];
    active_sheet_id?: string;
    active_cell?: string;
  },
): Promise<{
  status: string;
  current_version: number;
  latest_s3_version: number;
  has_unsaved_s3_changes: boolean;
  changed_count: number;
  collisions: Array<{ cell_ref: string; sheet_name: string; other_editor: string }>;
  updated_date?: string | null;
}> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/ops`, {
    method: 'POST',
    body,
  });
}

export async function syncSavedWorkbook(
  identifier: string | number,
  params: { since_version: number; active_sheet_id?: string; active_cell?: string },
): Promise<SavedReportSyncResponse> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/sync`, {
    method: 'GET',
    params,
  });
}

export async function publishS3Version(
  identifier: string | number,
  changeSummary?: string,
): Promise<{ status: string; version: SavedReportVersionItem; workbook: SavedReportDetail }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/save_version`, {
    method: 'POST',
    body: { change_summary: changeSummary || '' },
  });
}

export async function downloadSavedWorkbook(
  identifier: string | number,
  fallbackFilename: string,
  versionNo?: number,
): Promise<void> {
  return downloadFileGet(
    `/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/download`,
    versionNo ? { version: versionNo } : undefined,
    fallbackFilename,
  );
}

export async function duplicateSavedWorkbook(
  identifier: string | number,
): Promise<{ status: string; workbook: SavedReportDetail }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/duplicate`, {
    method: 'POST',
    body: {},
  });
}

export async function fetchWorkbookVersions(
  identifier: string | number,
): Promise<{ status: string; versions: SavedReportVersionItem[] }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/versions`, {
    method: 'GET',
  });
}

export async function restoreWorkbookVersion(
  identifier: string | number,
  versionNo: number,
): Promise<{ status: string; workbook: SavedReportDetail }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/restore/${versionNo}`, {
    method: 'POST',
    body: {},
  });
}

export async function fetchWorkbookAudit(
  identifier: string | number,
): Promise<{ status: string; audit_items: SavedReportAuditItem[] }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/audit`, {
    method: 'GET',
  });
}

export async function fetchWorkbookShares(
  identifier: string | number,
): Promise<{ status: string; visibility: number; visibility_label: string; shares: SavedReportShareItem[] }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/shares`, {
    method: 'GET',
  });
}

export async function upsertWorkbookShare(
  identifier: string | number,
  body: {
    visibility?: number;
    target_type?: number;
    target_id?: number;
    target_email?: string;
    expires_in_days?: number;
    permission?: number;
    share_base_url?: string;
    resend_share_id?: number;
  },
): Promise<{
  status: string;
  visibility: number;
  visibility_label: string;
  shares: SavedReportShareItem[];
  email_status?: { sent: boolean; to?: string; error?: string } | null;
}> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/shares`, {
    method: 'POST',
    body,
  });
}

export async function removeWorkbookShare(
  identifier: string | number,
  shareId: number,
): Promise<{ status: string; shares: SavedReportShareItem[] }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/shares`, {
    method: 'DELETE',
    params: { share_id: shareId },
  });
}

export async function searchShareTargets(q: string): Promise<{ status: string; items: ShareTargetItem[] }> {
  return apiRequest('/taskserv/saved_reports/share_targets', {
    method: 'GET',
    params: { q },
  });
}

export async function deleteSavedWorkbook(identifier: string | number): Promise<{ status: string }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}`, {
    method: 'DELETE',
  });
}

export async function restoreTrashedWorkbook(identifier: string | number): Promise<{ status: string }> {
  return apiRequest(`/taskserv/saved_reports/${encodeURIComponent(String(identifier))}/restore_trash`, {
    method: 'POST',
    body: {},
  });
}

// --- Guest / Invited Email Access ---
export async function verifyGuestSheetEmail(
  shareUid: string,
  email: string,
): Promise<{ status: string; access_token: string; guest: GuestCollaboratorContext; workbook: SavedReportDetail }> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/verify_email`, undefined, {
    method: 'POST',
    body: { email },
  });
}

export async function fetchGuestWorkbook(
  shareUid: string,
  accessToken: string,
): Promise<{ status: string; guest: GuestCollaboratorContext; workbook: SavedReportDetail }> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}`, accessToken, {
    method: 'GET',
  });
}

export async function saveGuestWorkbookOps(
  shareUid: string,
  accessToken: string,
  body: { base_version: number; sheets?: any[]; ops?: any[]; active_sheet_id?: string; active_cell?: string },
): Promise<{
  status: string;
  current_version: number;
  latest_s3_version: number;
  has_unsaved_s3_changes: boolean;
  changed_count: number;
  collisions: Array<{ cell_ref: string; sheet_name: string; other_editor: string }>;
  updated_date?: string | null;
}> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/ops`, accessToken, {
    method: 'POST',
    body,
  });
}

export async function syncGuestWorkbook(
  shareUid: string,
  accessToken: string,
  params: { since_version: number; active_sheet_id?: string; active_cell?: string },
): Promise<SavedReportSyncResponse> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/sync`, accessToken, {
    method: 'GET',
    params,
  });
}

export async function publishGuestS3Version(
  shareUid: string,
  accessToken: string,
  changeSummary?: string,
): Promise<{ status: string; version: SavedReportVersionItem; workbook: SavedReportDetail }> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/save_version`, accessToken, {
    method: 'POST',
    body: { change_summary: changeSummary || '' },
  });
}

export async function downloadGuestWorkbook(
  shareUid: string,
  accessToken: string,
  fallbackFilename: string,
  versionNo?: number,
): Promise<void> {
  return guestDownloadFileGet(
    `/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/download`,
    accessToken,
    versionNo ? { version: versionNo } : undefined,
    fallbackFilename,
  );
}

export async function fetchGuestVersions(
  shareUid: string,
  accessToken: string,
): Promise<{ status: string; versions: SavedReportVersionItem[] }> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/versions`, accessToken, {
    method: 'GET',
  });
}

export async function fetchGuestAudit(
  shareUid: string,
  accessToken: string,
): Promise<{ status: string; audit_items: SavedReportAuditItem[] }> {
  return guestApiRequest(`/taskserv/saved_reports/guest/${encodeURIComponent(shareUid)}/audit`, accessToken, {
    method: 'GET',
  });
}
