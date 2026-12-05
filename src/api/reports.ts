import { apiRequest, downloadExcelBlob } from './client';
import type {
  AttendanceReport,
  BugMovementReport,
  DynamicWorkReport,
  GenericTabularReport,
  HubMetaResponse,
  ScopedMetaResponse,
  SearchSuggestionsResponse,
  SmartReportResponse,
  SprintStoryData,
} from '../types/reports';

export async function fetchHubMeta(): Promise<HubMetaResponse> {
  return apiRequest<HubMetaResponse>('/taskserv/report_hub/meta', { method: 'GET' });
}

export async function fetchScopedMeta(params: {
  client_id?: string | number;
  project_id?: string | number;
}): Promise<ScopedMetaResponse> {
  return apiRequest<ScopedMetaResponse>('/taskserv/report_hub/meta', {
    method: 'GET',
    params,
  });
}

export async function fetchSearchSuggestions(query: string): Promise<SearchSuggestionsResponse> {
  return apiRequest<SearchSuggestionsResponse>('/taskserv/report_hub/search', {
    method: 'GET',
    params: { q: query },
  });
}

export async function executeSmartReport(payload: Record<string, unknown>): Promise<SmartReportResponse> {
  return apiRequest<SmartReportResponse>('/taskserv/smart_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportSmartExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/taskserv/smart_report', payload, 'Wisefin_Smart_Report.xlsx');
}

export async function fetchDynamicWorkReport(payload: Record<string, unknown>): Promise<DynamicWorkReport> {
  return apiRequest<DynamicWorkReport>('/taskserv/dynamic_team_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportDynamicWorkExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/taskserv/dynamic_team_report', payload, 'Dynamic_Team_Report.xlsx');
}

export async function fetchAttendanceReport(payload: Record<string, unknown>): Promise<AttendanceReport> {
  return apiRequest<AttendanceReport>('/atdserv/kvb_omr_attendance_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportAttendanceExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/atdserv/kvb_omr_attendance_report', payload, 'KVB_OMR_Attendance_Report.xlsx');
}

export async function fetchBugMovementReport(payload: Record<string, unknown>): Promise<BugMovementReport> {
  return apiRequest<BugMovementReport>('/taskserv/bug_movement_audit_report', {
    method: 'POST',
    body: { ...payload, include_email_summary: true },
  });
}

export async function exportBugMovementExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/taskserv/bug_movement_audit_report', payload, 'Bug_Movement_Audit_Report.xlsx');
}

export async function fetchSprintStoryReport(params: Record<string, string | number | undefined>): Promise<SprintStoryData> {
  return apiRequest<SprintStoryData>('/taskserv/sprint_story_report', {
    method: 'GET',
    params: { ...params, format: 'json' },
  });
}

export async function exportSprintStoryExcel(params: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/taskserv/sprint_story_report', params, 'Sprint_Story_Report.xlsx');
}

export async function fetchHrmsAttendanceSuite(payload: Record<string, unknown>): Promise<GenericTabularReport> {
  return apiRequest<GenericTabularReport>('/atdserv/hrms_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportHrmsAttendanceSuiteExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/atdserv/hrms_report', payload, 'Wisefin_HRMS_Attendance_Suite.xlsx');
}

export async function fetchTimesheetReport(payload: Record<string, unknown>): Promise<GenericTabularReport> {
  return apiRequest<GenericTabularReport>('/taskserv/timesheet_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportTimesheetExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/taskserv/timesheet_report', payload, 'Wisefin_Timesheet_Report.xlsx');
}

export async function fetchPipelineReleaseReport(payload: Record<string, unknown>): Promise<GenericTabularReport> {
  return apiRequest<GenericTabularReport>('/taskserv/pipeline_release_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportPipelineReleaseExcel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/taskserv/pipeline_release_report', payload, 'Wisefin_Pipeline_Release_Report.xlsx');
}

export async function fetchEmployee360Report(payload: Record<string, unknown>): Promise<GenericTabularReport> {
  return apiRequest<GenericTabularReport>('/hrmsserv/employee_360_report', {
    method: 'POST',
    body: payload,
  });
}

export async function exportEmployee360Excel(payload: Record<string, unknown>): Promise<void> {
  return downloadExcelBlob('/hrmsserv/employee_360_report', payload, 'Wisefin_Employee360_Report.xlsx');
}
