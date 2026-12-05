export type ReportDomain =
  | 'dynamic_work'
  | 'attendance'
  | 'hrms_attendance_suite'
  | 'bug_movement'
  | 'pipeline_release'
  | 'timesheet'
  | 'sprint_story'
  | 'employee_360'
  | 'saved_vault';

export interface EntityMatch {
  type: 'team' | 'employee' | 'client' | 'module' | 'project' | 'branch' | 'org' | 'sprint' | 'code';
  id: number | string;
  code: string;
  name?: string;
  label: string;
  branch_name?: string;
  org_id?: number | null;
  org_name?: string;
  confidence?: string;
  matched_token?: string;
  recommended_report?: ReportDomain;
}

export interface DisambiguationInfo {
  required: boolean;
  entity_type?: string;
  matched_token?: string;
  message?: string;
  candidates: EntityMatch[];
}

export interface ResolvedQueryMeta {
  raw_query: string;
  normalized_query?: string;
  report_type: ReportDomain;
  detected_intent_label?: string;
  filter_badges?: Array<{ label: string; value: string }>;
  disambiguation?: DisambiguationInfo;
  extracted_codes: {
    bugs: string[];
    logs: string[];
    tasks: string[];
    employees: string[];
  };
  matched_entities: EntityMatch[];
  ambiguous_matches: EntityMatch[];
  date_range: {
    from_date: string | null;
    to_date: string | null;
    phrase: string | null;
  };
  applied_filters: Record<string, unknown>;
  notes: string[];
}

export interface GenericReportColumn {
  key: string;
  label: string;
}

export interface GenericTabularReport {
  status: string;
  report_kind: string;
  title: string;
  filters: Record<string, unknown>;
  summary: Record<string, string | number>;
  columns: GenericReportColumn[];
  records: Array<Record<string, string | number | boolean | null>>;
}

export interface SmartReportResponse {
  status: string;
  needs_selection?: boolean;
  resolved_query: ResolvedQueryMeta;
  report_data: DynamicWorkReport | AttendanceReport | BugMovementReport | GenericTabularReport | null;
}

export interface HubMetaResponse {
  status: string;
  teams: Array<{ id: number; code: string; name: string }>;
  clients: Array<{ id: number; code: string; name: string }>;
  projects: Array<{ id: number; code: string; name: string; display_name?: string | null }>;
  modules: Array<{ id: number; code: string; name: string }>;
  branches: Array<{ id: number; code: string; name: string }>;
  orgs?: Array<{ id: number; code: string; name: string }>;
  sprints: Array<{ id: number; code: string; name: string; start_day?: string; end_day?: string }>;
  task_statuses: Array<{ value: number; name: string }>;
  issue_statuses: Array<{ id: number; name: string }>;
}

export interface ScopedMetaResponse {
  status: string;
  client_id: number | null;
  project_id: number | null;
  projects: Array<{ id: number; code: string; name: string; display_name?: string | null }>;
  modules: Array<{ id: number; code: string; name: string }>;
}

export interface SearchSuggestionsResponse {
  status: string;
  query: string;
  suggested_report_type: ReportDomain;
  detected_intent_label?: string;
  date_range?: { from_date: string | null; to_date: string | null; phrase: string | null };
  suggestions: EntityMatch[];
  examples?: string[];
}

// --- 1. Dynamic Team & Employee Work Delivery ---
export interface EmployeeMatrixRow {
  emp_id: number;
  emp_code: string;
  emp_name: string;
  team_names: string;
  clients_worked: string;
  projects_worked: string;
  modules_worked: string;
  story_tasks_count: number;
  unmapped_tasks_count: number;
  total_tasks: number;
  bugs_count: number;
  verified_count: number;
  tested_count: number;
  wip_count: number;
  reopen_count: number;
  total_hours: number;
}

export interface DynamicWorkRecord {
  record_type: string;
  mapping_status: string;
  attribution_source: string;
  team_name: string;
  employee_code: string;
  employee_name: string;
  sprint_code: string;
  sprint_name: string;
  story_code: string;
  story_name: string;
  client_name: string;
  project_name: string;
  module_name: string;
  bug_code: string;
  bug_name: string;
  bug_type: string;
  bug_status: string;
  bug_status_history: string;
  task_code: string;
  task_name: string;
  task_type: string;
  task_status: string;
  planned_start_date: string;
  planned_end_date: string;
  actual_from_date: string;
  actual_to_date: string;
  created_date: string;
  task_status_timeline: string;
  wip_by_date: string;
  completed_by_date: string;
  verified_by_date: string;
  returned_by_date: string;
  hold_by_date: string;
  tested_by_date: string;
  release_log_code: string;
  pipeline_release_status: string;
  total_hours: number;
}

export interface DynamicWorkReport {
  status: string;
  filters: Record<string, unknown>;
  resolved_teams: Array<{ id: number; code: string; name: string }>;
  resolved_employees: Array<{ id: number; code: string; name: string }>;
  summary: {
    total_members: number;
    active_members: number;
    total_clients: number;
    clients_list: string[];
    total_modules: number;
    modules_list: string[];
    total_stories: number;
    total_tasks: number;
    story_mapped_tasks: number;
    unmapped_tasks: number;
    total_bugs: number;
    story_mapped_bugs: number;
    unmapped_bugs: number;
    total_hours: number;
    task_status_counts: Record<string, number>;
    bug_status_counts: Record<string, number>;
  };
  employee_matrix: EmployeeMatrixRow[];
  records: DynamicWorkRecord[];
  unmapped_audit: DynamicWorkRecord[];
}

// --- 2. Attendance & Punctuality ---
export interface AttendanceEmployeeSummary {
  emp_id: number;
  emp_code: string;
  emp_name: string;
  org_id?: number | null;
  org_name?: string;
  location_group: string;
  branch_info: string;
  designation: string;
  present_days: number;
  late_check_in_days: number;
  early_check_out_days: number;
  both_days: number;
  total_violations: number;
  leave_days: number;
  cr_count: number;
}

export interface AttendanceDailyRecord {
  date: string;
  day: string;
  emp_id: number;
  emp_code: string;
  emp_name: string;
  org_id?: number | null;
  org_name?: string;
  location_group: string;
  branch_info: string;
  designation?: string;
  actual_check_in: string | null;
  actual_check_out: string | null;
  late_mins: number;
  early_mins: number;
  is_late: boolean;
  is_early: boolean;
  violation_type: string;
  leave_status: string;
  cr_applied: boolean;
  cr_status: string | null;
  cr_requested_in: string | null;
  cr_requested_out: string | null;
  cr_reason: string | null;
  assessment: string;
}

export interface AttendanceReport {
  status: string;
  filters: Record<string, unknown>;
  summary: {
    total_employees: number;
    kvb_employees: number;
    omr_employees: number;
    org_counts?: Record<string, number>;
    total_records_evaluated: number;
    flagged_violations: number;
    late_check_ins: number;
    early_check_outs: number;
    both_late_and_early: number;
    present_days: number;
    leave_days: number;
  };
  employee_summary: AttendanceEmployeeSummary[];
  records: AttendanceDailyRecord[];
}

// --- 3. Bug Point & Release Movement Audit ---
export interface BugLogResolution {
  log_code: string;
  section: string;
  release_log_description: string;
  task_code: string;
  classification: string;
  resolved_bug_code: string;
  bug_status: string;
  task_status: string;
}

export interface BugMovementRecord {
  section: string;
  input_reference: string;
  client_name: string;
  module_app: string;
  classification: string;
  bug_code: string;
  bug_name: string;
  bug_type: string;
  bug_priority: string;
  bug_created_by: string;
  bug_created_date: string;
  bug_status: string;
  bug_status_history: string;
  validated_by: string;
  total_tasks: number;
  task_code: string;
  task_name: string;
  assigned_to: string;
  task_status: string;
  assigned_date: string;
  planned_start_date: string;
  planned_completed_date: string;
  actual_from_date: string;
  actual_to_date: string;
  task_status_timeline: string;
  wip_by_date: string;
  completed_by_date: string;
  verified_by_date: string;
  returned_by_date: string;
  hold_by_date: string;
  tested_by_date: string;
  release_log_code: string;
  pipeline_release_history: string;
}

export interface BugMovementReport {
  status: string;
  filters: Record<string, unknown>;
  summary: {
    unique_bugs: number;
    valid_bugs: number;
    open_bugs: number;
    invalid_or_duplicate_bugs: number;
    bugs_with_tasks: number;
    bugs_without_tasks: number;
    standalone_tasks: number;
    total_tasks: number;
    task_status_counts: Record<string, number>;
    missing_input_codes: string[];
  };
  log_resolutions: BugLogResolution[];
  section_summary: Array<{
    section: string;
    input_items: string;
    input_count: number;
    resolved_bugs: number;
    standalone_tasks: number;
    valid_bugs: number;
    open_bugs: number;
    total_tasks: number;
    task_status_breakdown: string;
  }>;
  bug_summary: Array<{
    section: string;
    input_reference: string;
    client_name: string;
    module_app: string;
    classification: string;
    bug_code: string;
    bug_name: string;
    bug_type: string;
    bug_status: string;
    bug_status_history: string;
    validated_by: string;
    total_tasks: number;
    task_codes: string;
    task_statuses: string;
    release_logs: string;
  }>;
  records: BugMovementRecord[];
  email_summary?: string;
}

// --- 4. Sprint & Story Report ---
export interface SprintStoryData {
  sprint?: {
    sprint_id?: string | number;
    sprint_name?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    aggregations?: {
      total_stories?: number;
      total_tasks?: number;
      completed_tasks?: number;
      verified_tasks?: number;
      completion_pct?: number;
    };
  };
  stories?: Array<{
    story_id: string | number;
    story_code: string;
    story_name: string;
    team_name?: string;
    total_tasks: number;
    completed_tasks: number;
    status?: string;
    tasks?: Array<{
      task_code: string;
      task_name: string;
      assignee?: string;
      task_status: string;
      client?: string;
      module?: string;
      hours?: number;
    }>;
  }>;
  [key: string]: unknown;
}

// --- 5. S3 Saved Report Vault & Collaborative Sheets ---
export interface SavedReportPresenceItem {
  emp_id: number | null;
  guest_email?: string | null;
  emp_name: string;
  active_sheet_id?: string | null;
  active_cell?: string;
  cursor_color: string;
}

export interface SavedReportShareItem {
  id: number;
  target_type: number; // 1=Employee, 2=Team, 3=Org, 4=Branch, 5=Email
  target_type_label: string;
  target_id: number | null;
  sender_email?: string | null;
  shared_by_name?: string | null;
  target_email?: string | null;
  target_label: string;
  permission: number; // 1=Viewer, 2=Commenter, 3=Editor, 4=Owner
  permission_label: string;
  access_token?: string | null;
  expires_at?: string | null;
  created_date?: string | null;
}

export interface GuestCollaboratorContext {
  email: string;
  name: string;
  permission: number;
  permission_label: string;
  access_token: string;
}

export interface SavedReportVersionItem {
  id: number;
  version_no: number;
  s3_bucket?: string | null;
  s3_key?: string | null;
  file_name: string;
  file_size_bytes: number;
  change_summary: string;
  created_by?: number | null;
  created_by_name: string;
  created_by_code?: string;
  created_date?: string | null;
}

export interface SavedReportAuditItem {
  id: number;
  version: number;
  sheet_id?: string | null;
  sheet_name?: string | null;
  op_type: string;
  cell_ref: string;
  old_value?: string | null;
  new_value?: string | null;
  actor_name: string;
  actor_code?: string;
  actor_email?: string | null;
  sender_email?: string | null;
  receiver_email?: string | null;
  created_date?: string | null;
}

export interface SavedReportSummary {
  id: number;
  share_uid: string;
  title: string;
  report_domain: string;
  report_kind?: string | null;
  source_query?: string;
  org_id?: number | null;
  org_name?: string | null;
  client_id?: number | null;
  team_id?: number | null;
  visibility: number;
  visibility_label: string;
  current_version: number;
  latest_s3_version: number;
  has_unsaved_s3_changes: boolean;
  latest_s3_bucket?: string | null;
  latest_s3_key?: string | null;
  file_name: string;
  file_size_bytes: number;
  sheet_count: number;
  row_count: number;
  is_locked: boolean;
  status: number;
  permission: number;
  permission_label: string;
  created_by?: number | null;
  created_by_name: string;
  created_by_code?: string;
  created_date?: string | null;
  updated_by?: number | null;
  updated_by_name: string;
  updated_date?: string | null;
  share_count: number;
  active_collaborators: number;
}

export interface SavedReportDetail extends SavedReportSummary {
  sheets: any[];
  truncated?: boolean;
  presences: SavedReportPresenceItem[];
  shares: SavedReportShareItem[];
  applied_filters?: Record<string, unknown>;
}

export interface SavedReportListResponse {
  status: string;
  scope: string;
  total: number;
  page: number;
  limit: number;
  items: SavedReportSummary[];
}

export interface SavedReportSyncResponse {
  status: string;
  current_version: number;
  latest_s3_version: number;
  has_updates: boolean;
  sheets: any[] | null;
  recent_editors: string[];
  presences: SavedReportPresenceItem[];
  is_locked: boolean;
  permission: number;
  permission_label: string;
}

export interface ShareTargetItem {
  target_type: number;
  target_type_label: string;
  target_id: number;
  email?: string | null;
  label: string;
}
