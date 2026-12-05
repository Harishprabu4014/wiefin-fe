import type {
  AttendanceReport,
  BugMovementReport,
  DynamicWorkReport,
  HubMetaResponse,
  SmartReportResponse,
  SprintStoryData,
} from '../types/reports';

export const DEMO_HUB_META: HubMetaResponse = {
  status: 'success',
  teams: [
    { id: 1, code: 'TM001', name: 'UI Team' },
    { id: 2, code: 'TM002', name: 'Backend Team' },
    { id: 3, code: 'TM003', name: 'CRM & FA Team' },
    { id: 4, code: 'TM004', name: 'QA Testing Team' },
  ],
  clients: [
    { id: 2, code: 'CLI002', name: 'KVB' },
    { id: 3, code: 'CLI003', name: 'VBHC' },
    { id: 4, code: 'CLI004', name: 'NARC' },
  ],
  projects: [
    { id: 10, code: 'PRJ010', name: 'AP Micro' },
    { id: 11, code: 'PRJ011', name: 'FA' },
    { id: 12, code: 'PRJ012', name: 'ECF Micro' },
    { id: 13, code: 'PRJ013', name: 'REMS' },
  ],
  modules: [
    { id: 20, code: 'MOD020', name: 'AP Maker' },
    { id: 21, code: 'MOD021', name: 'Asset Transfer' },
    { id: 22, code: 'MOD022', name: 'ECF Inventory' },
    { id: 23, code: 'MOD023', name: 'Premise Screen' },
  ],
  branches: [
    { id: 1, code: 'B001', name: 'CO - OMR' },
    { id: 2, code: 'B002', name: 'KVB-EMC' },
  ],
  sprints: [
    { id: 54, code: 'SPR054', name: 'Sprint 54 - Nov Push', start_day: '2026-11-01', end_day: '2026-11-15' },
    { id: 55, code: 'SPR055', name: 'Sprint 55 - Dec Release', start_day: '2026-12-01', end_day: '2026-12-15' },
  ],
  task_statuses: [
    { value: 0, name: 'Yet to Start' },
    { value: 1, name: 'Work in Progress' },
    { value: 2, name: 'Completed' },
    { value: 3, name: 'Hold' },
    { value: 5, name: 'Verified' },
    { value: 6, name: 'Reopen' },
    { value: 10, name: 'Tested' },
  ],
  issue_statuses: [
    { id: 1, name: 'Open' },
    { id: 2, name: 'Valid' },
    { id: 3, name: 'Invalid' },
    { id: 4, name: 'Duplicate' },
    { id: 6, name: 'Reopen' },
  ],
};

export const DEMO_DYNAMIC_UI: DynamicWorkReport = {
  status: 'success',
  filters: { search: 'ui', from_date: '2026-11-01', to_date: '2026-11-30', include_unmapped: true, timezone: 'UTC' },
  resolved_teams: [{ id: 1, code: 'TM001', name: 'UI Team' }],
  resolved_employees: [
    { id: 129, code: 'VS0129', name: 'HARISH KUMAR D' },
    { id: 269, code: 'VS0269', name: 'Muthu Mariammal M' },
    { id: 318, code: 'VS0318', name: 'Akash P' },
  ],
  summary: {
    total_members: 3,
    active_members: 3,
    total_clients: 2,
    clients_list: ['KVB', 'VBHC'],
    total_modules: 3,
    modules_list: ['AP Maker', 'Asset Transfer', 'ECF Inventory'],
    total_stories: 2,
    total_tasks: 4,
    story_mapped_tasks: 2,
    unmapped_tasks: 2,
    total_bugs: 3,
    story_mapped_bugs: 1,
    unmapped_bugs: 2,
    total_hours: 17.5,
    task_status_counts: { Verified: 2, Tested: 1, 'Work in Progress': 1 },
    bug_status_counts: { Valid: 2, Open: 1 },
  },
  employee_matrix: [
    {
      emp_id: 129, emp_code: 'VS0129', emp_name: 'HARISH KUMAR D', team_names: 'UI Team',
      clients_worked: 'KVB', projects_worked: 'AP Micro, FA', modules_worked: 'AP Maker, Asset Transfer',
      story_tasks_count: 1, unmapped_tasks_count: 1, total_tasks: 2, bugs_count: 1,
      verified_count: 2, tested_count: 0, wip_count: 0, reopen_count: 0, total_hours: 8.5,
    },
    {
      emp_id: 269, emp_code: 'VS0269', emp_name: 'Muthu Mariammal M', team_names: 'UI Team',
      clients_worked: 'KVB', projects_worked: 'ECF Micro', modules_worked: 'ECF Inventory',
      story_tasks_count: 1, unmapped_tasks_count: 0, total_tasks: 1, bugs_count: 1,
      verified_count: 0, tested_count: 1, wip_count: 0, reopen_count: 0, total_hours: 5.0,
    },
    {
      emp_id: 318, emp_code: 'VS0318', emp_name: 'Akash P', team_names: 'UI Team',
      clients_worked: 'VBHC', projects_worked: 'AP Micro', modules_worked: 'AP Maker',
      story_tasks_count: 0, unmapped_tasks_count: 1, total_tasks: 1, bugs_count: 1,
      verified_count: 0, tested_count: 0, wip_count: 1, reopen_count: 0, total_hours: 4.0,
    },
  ],
  records: [
    {
      record_type: 'Task', mapping_status: 'Story-Mapped', attribution_source: 'StoryTeamMapping',
      team_name: 'UI Team', employee_code: 'VS0129', employee_name: 'HARISH KUMAR D',
      sprint_code: 'SPR054', sprint_name: 'Sprint 54', story_code: 'STR501', story_name: 'AP GST & HSN UI Polish',
      client_name: 'KVB', project_name: 'AP Micro', module_name: 'AP Maker',
      bug_code: 'BUG17028', bug_name: 'Auto-fetch HSN/SAC code and GST rate based on selected products',
      bug_type: 'Bug Fix', bug_status: 'Valid',
      bug_status_history: 'Open (by D. POORNIMA on 2026-10-29 07:33)\n-> Valid (by Subash V on 2026-10-29 13:05)',
      task_code: 'TSK76828', task_name: 'Implement HSN/SAC auto-fetch UI selector on AP Maker',
      task_type: 'Bug Fix', task_status: 'Verified',
      planned_start_date: '2026-11-04', planned_end_date: '2026-11-06',
      actual_from_date: '2026-11-04', actual_to_date: '2026-11-06', created_date: '2026-11-04 07:45',
      task_status_timeline: 'Created (by Subash V on 2026-11-04 07:45)\n-> Assigned (by HARISH KUMAR D on 2026-11-04 08:10)\n-> Work in Progress (by HARISH KUMAR D on 2026-11-04 09:00)\n-> Completed (by HARISH KUMAR D on 2026-11-06 11:20)\n-> Verified (by KOWSALYA S on 2026-11-06 14:15)',
      wip_by_date: 'HARISH KUMAR D on 2026-11-04 09:00', completed_by_date: 'HARISH KUMAR D on 2026-11-06 11:20',
      verified_by_date: 'KOWSALYA S on 2026-11-06 14:15', returned_by_date: '-', hold_by_date: '-', tested_by_date: '-',
      release_log_code: 'LOG18066', pipeline_release_status: 'DO - Deployed', total_hours: 5.5,
    },
    {
      record_type: 'Task', mapping_status: 'Unmapped (No Story)', attribution_source: 'Assignee -> TeamMembers',
      team_name: 'UI Team', employee_code: 'VS0129', employee_name: 'HARISH KUMAR D',
      sprint_code: '-', sprint_name: '-', story_code: 'No Story', story_name: 'Unmapped (No Story)',
      client_name: 'KVB', project_name: 'FA', module_name: 'Asset Transfer',
      bug_code: '-', bug_name: '-', bug_type: '-', bug_status: '-', bug_status_history: '-',
      task_code: 'TSK78275', task_name: 'CBS date and value time UI + payload update on expense entries',
      task_type: 'Enhancement', task_status: 'Verified',
      planned_start_date: '2026-11-26', planned_end_date: '2026-11-26',
      actual_from_date: '2026-11-26', actual_to_date: '2026-11-26', created_date: '2026-11-26 06:34',
      task_status_timeline: 'Created (by HARISH KUMAR D on 2026-11-26 06:34)\n-> Completed (by HARISH KUMAR D on 2026-11-26 08:20)\n-> Verified (by HARI KRISHNAN M on 2026-11-26 09:40)',
      wip_by_date: '-', completed_by_date: 'HARISH KUMAR D on 2026-11-26 08:20',
      verified_by_date: 'HARI KRISHNAN M on 2026-11-26 09:40', returned_by_date: '-', hold_by_date: '-', tested_by_date: '-',
      release_log_code: 'LOG18832', pipeline_release_status: 'DO - Yet to Release', total_hours: 3.0,
    },
    {
      record_type: 'Task', mapping_status: 'Story-Mapped', attribution_source: 'StoryTeamMapping',
      team_name: 'UI Team', employee_code: 'VS0269', employee_name: 'Muthu Mariammal M',
      sprint_code: 'SPR054', sprint_name: 'Sprint 54', story_code: 'STR502', story_name: 'ECF Final Submit Relocation',
      client_name: 'KVB', project_name: 'ECF Micro', module_name: 'ECF Inventory',
      bug_code: 'BUG16817', bug_name: 'Relocate final submit button directly below credit line',
      bug_type: 'Bug Fix', bug_status: 'Valid',
      bug_status_history: 'Open (by D. POORNIMA on 2026-10-16 13:54)\n-> Valid (by Akash P on 2026-10-23 11:34)',
      task_code: 'TSK76579', task_name: 'Relocate ECF submit button & preserve approver state',
      task_type: 'Bug Fix', task_status: 'Tested',
      planned_start_date: '2026-11-10', planned_end_date: '2026-11-12',
      actual_from_date: '2026-11-10', actual_to_date: '2026-11-12', created_date: '2026-11-10 07:42',
      task_status_timeline: 'Created (by Akash P on 2026-10-23 11:34)\n-> Assigned (by Muthu Mariammal M on 2026-10-30 07:42)\n-> Completed (by Muthu Mariammal M on 2026-10-30 07:42)\n-> Verified (by Siddarth.G on 2026-10-30 09:21)\n-> Tested (by Viswanath T on 2026-11-27 05:34)',
      wip_by_date: '-', completed_by_date: 'Muthu Mariammal M on 2026-10-30 07:42',
      verified_by_date: 'Siddarth.G on 2026-10-30 09:21', returned_by_date: '-', hold_by_date: '-', tested_by_date: 'Viswanath T on 2026-11-27 05:34',
      release_log_code: 'LOG18068', pipeline_release_status: 'DO - Deployed', total_hours: 5.0,
    },
    {
      record_type: 'Task', mapping_status: 'Unmapped (No Story)', attribution_source: 'Assignee -> TeamMembers',
      team_name: 'UI Team', employee_code: 'VS0318', employee_name: 'Akash P',
      sprint_code: '-', sprint_name: '-', story_code: 'No Story', story_name: 'Unmapped (No Story)',
      client_name: 'VBHC', project_name: 'AP Micro', module_name: 'AP Maker',
      bug_code: 'BUG17530', bug_name: 'Branch approver GST payment alert modal alignment',
      bug_type: 'New', bug_status: 'Open',
      bug_status_history: 'Open (by J SAI VENKATESH on 2026-11-17 10:45)',
      task_code: 'TSK78310', task_name: 'Update responsive modal dialog spacing on AP Maker',
      task_type: 'Enhancement', task_status: 'Work in Progress',
      planned_start_date: '2026-11-18', planned_end_date: '2026-11-20',
      actual_from_date: '2026-11-18', actual_to_date: '-', created_date: '2026-11-18 09:15',
      task_status_timeline: 'Created (by Akash P on 2026-11-18 09:15)\n-> Work in Progress (by Akash P on 2026-11-18 09:30)',
      wip_by_date: 'Akash P on 2026-11-18 09:30', completed_by_date: '-', verified_by_date: '-',
      returned_by_date: '-', hold_by_date: '-', tested_by_date: '-',
      release_log_code: '-', pipeline_release_status: '-', total_hours: 4.0,
    },
  ],
  unmapped_audit: [],
};
DEMO_DYNAMIC_UI.unmapped_audit = DEMO_DYNAMIC_UI.records.filter((r) => r.mapping_status !== 'Story-Mapped');

export const DEMO_ATTENDANCE_KVB: AttendanceReport = {
  status: 'success',
  filters: { location: 'kvb', from_date: '2026-10-01', to_date: '2026-10-31', report_type: 'violations' },
  summary: {
    total_employees: 34, kvb_employees: 34, oMR_employees: 0,
    total_records_evaluated: 718, flagged_violations: 368,
    late_check_ins: 280, early_check_outs: 142, both_late_and_early: 54,
    present_days: 718, leave_days: 38,
  } as any,
  employee_summary: [
    { emp_id: 116, emp_code: 'VS0267', emp_name: 'S. SAI ANAND', location_group: 'KVB', branch_info: 'KVB-EMC (B002)', designation: 'Developer', present_days: 22, late_check_in_days: 4, early_check_out_days: 2, both_days: 1, total_violations: 5, leave_days: 1, cr_count: 2 },
    { emp_id: 93, emp_code: 'VS0136', emp_name: 'DINESH.R', location_group: 'KVB', branch_info: 'KVB-EMC (B002)', designation: 'Developer', present_days: 23, late_check_in_days: 6, early_check_out_days: 1, both_days: 0, total_violations: 7, leave_days: 0, cr_count: 1 },
    { emp_id: 101, emp_code: 'VS0167', emp_name: 'J.SAI VENKATESH', location_group: 'KVB', branch_info: 'KVB Stationed (CO - OMR)', designation: 'Support', present_days: 21, late_check_in_days: 2, early_check_out_days: 3, both_days: 0, total_violations: 5, leave_days: 2, cr_count: 1 },
  ],
  records: [
    { date: '2026-10-06', day: 'Tuesday', emp_id: 116, emp_code: 'VS0267', emp_name: 'S. SAI ANAND', location_group: 'KVB', branch_info: 'KVB-EMC (B002)', actual_check_in: '10:18:42 AM', actual_check_out: '07:12:15 PM', late_mins: 19, early_mins: 0, is_late: true, is_early: false, violation_type: 'Late Check-In', leave_status: 'No Leave', cr_applied: true, cr_status: 'Approved', cr_requested_in: '10:00:00 AM', cr_requested_out: '07:00:00 PM', cr_reason: 'Traffic delay near Ekkattuthangal', assessment: 'Late Check-In (+19m) - CR Approved' },
    { date: '2026-10-14', day: 'Wednesday', emp_id: 93, emp_code: 'VS0136', emp_name: 'DINESH.R', location_group: 'KVB', branch_info: 'KVB-EMC (B002)', actual_check_in: '10:25:10 AM', actual_check_out: '06:42:00 PM', late_mins: 26, early_mins: 18, is_late: true, is_early: true, violation_type: 'Late Check-In & Early Check-Out', leave_status: 'No Leave', cr_applied: false, cr_status: null, cr_requested_in: null, cr_requested_out: null, cr_reason: null, assessment: 'Late (+26m) & Early Out (-18m)' },
    { date: '2026-10-21', day: 'Wednesday', emp_id: 101, emp_code: 'VS0167', emp_name: 'J.SAI VENKATESH', location_group: 'KVB', branch_info: 'KVB Stationed (CO - OMR)', actual_check_in: '09:54:00 AM', actual_check_out: '06:15:30 PM', late_mins: 0, early_mins: 45, is_late: false, is_early: true, violation_type: 'Early Check-Out', leave_status: 'Evening Permission (2 hrs)', cr_applied: false, cr_status: null, cr_requested_in: null, cr_requested_out: null, cr_reason: null, assessment: 'Early Check-Out (-45m) - Covered by Evening Permission' },
  ],
};

export const DEMO_BUG_MOVEMENT: BugMovementReport = {
  status: 'success',
  filters: { timezone: 'UTC', bug_codes_count: 62, log_codes_count: 6 },
  summary: {
    unique_bugs: 67, valid_bugs: 60, open_bugs: 7, invalid_or_duplicate_bugs: 0,
    bugs_with_tasks: 60, bugs_without_tasks: 7, standalone_tasks: 1, total_tasks: 63,
    task_status_counts: { Verified: 30, Tested: 31, Reopen: 2 }, missing_input_codes: [],
  },
  log_resolutions: [
    { log_code: 'LOG18081', section: 'FA', release_log_description: 'KVB fa', task_code: 'TSK76565, TSK76567', classification: 'Bug-Against Task', resolved_bug_code: 'BUG16575', bug_status: 'Valid', task_status: 'Verified' },
    { log_code: 'LOG18082', section: 'FA', release_log_description: 'KVB FA', task_code: 'TSK74610', classification: 'Bug-Against Task', resolved_bug_code: 'BUG15956', bug_status: 'Valid', task_status: 'Verified' },
    { log_code: 'LOG18832', section: 'FA - Harish', release_log_description: 'TSK78275 KVB BE', task_code: 'TSK78275', classification: 'Standalone Task (No Bug/Issue)', resolved_bug_code: 'N/A (Standalone Task)', bug_status: 'N/A', task_status: 'Verified' },
    { log_code: 'LOG18828', section: 'Deepak', release_log_description: 'TSK78244', task_code: 'TSK78244', classification: 'Bug-Against Task', resolved_bug_code: 'BUG17282', bug_status: 'Valid', task_status: 'Verified' },
    { log_code: 'LOG18771', section: 'Aakash', release_log_description: 'TSK78130- #17761', task_code: 'TSK78132', classification: 'Bug-Against Task', resolved_bug_code: 'BUG15898', bug_status: 'Valid', task_status: 'Verified' },
    { log_code: 'LOG18772', section: 'Aakash', release_log_description: 'TSK78130- #17761', task_code: 'TSK78130', classification: 'Bug-Against Task', resolved_bug_code: 'BUG17755', bug_status: 'Valid', task_status: 'Verified' },
  ],
  section_summary: [
    { section: 'ECF - AP', input_items: 'BUG17028, BUG16817, ...', input_count: 16, resolved_bugs: 16, standalone_tasks: 0, valid_bugs: 16, open_bugs: 0, total_tasks: 17, task_status_breakdown: 'Verified: 1, Tested: 16' },
    { section: 'FA (LOG)', input_items: 'LOG18081, LOG18082', input_count: 2, resolved_bugs: 2, standalone_tasks: 0, valid_bugs: 2, open_bugs: 0, total_tasks: 3, task_status_breakdown: 'Verified: 3' },
    { section: 'FA - Harish', input_items: 'LOG18832', input_count: 1, resolved_bugs: 0, standalone_tasks: 1, valid_bugs: 0, open_bugs: 0, total_tasks: 1, task_status_breakdown: 'Verified: 1' },
  ],
  bug_summary: [],
  records: [
    {
      section: 'Deepak Mail - Nov 23', input_reference: 'BUG17605', client_name: 'KVB', module_app: 'JV/JW / JV/JW MICRO',
      classification: 'Bug-Against Task', bug_code: 'BUG17605', bug_name: 'In JW summary screen, status & vendor search validation fix',
      bug_type: 'Bug Fix', bug_priority: 'Normal', bug_created_by: 'UMA DEVI P', bug_created_date: '2026-11-20 07:44',
      bug_status: 'Valid', bug_status_history: 'Open (by UMA DEVI P on 2026-11-20 07:44)\n-> Valid (by Deepak Harish T.M on 2026-11-23 07:05)',
      validated_by: 'Valid: Deepak Harish T.M on 2026-11-23 07:05', total_tasks: 1,
      task_code: 'TSK78042', task_name: 'Fix JW summary vendor filter and validation handling', assigned_to: 'Deepak Harish T.M',
      task_status: 'Verified', assigned_date: 'Deepak Harish T.M on 2026-11-23 07:06',
      planned_start_date: '2026-11-23', planned_completed_date: '2026-11-23', actual_from_date: '2026-11-23', actual_to_date: '2026-11-23',
      task_status_timeline: 'Created (by Deepak Harish T.M on 2026-11-23 07:05)\n-> Assigned (by Deepak Harish T.M on 2026-11-23 07:06)\n-> Completed (by Deepak Harish T.M on 2026-11-23 07:06)\n-> Verified (by Subash V on 2026-11-23 07:40)',
      wip_by_date: '-', completed_by_date: 'Deepak Harish T.M on 2026-11-23 07:06', verified_by_date: 'Subash V on 2026-11-23 07:40',
      returned_by_date: '-', hold_by_date: '-', tested_by_date: '-', release_log_code: 'LOG18735', pipeline_release_history: 'DO - Yet to Release',
    },
    {
      section: 'FA - Harish', input_reference: 'LOG18832 -> Standalone', client_name: 'KVB', module_app: 'FA / FA',
      classification: 'Standalone Task (No Bug Linked)', bug_code: 'N/A (Standalone Task)', bug_name: 'No Bug/Issue Linked (Standalone Task)',
      bug_type: 'Enhancement', bug_priority: '-', bug_created_by: 'HARISH KUMAR D', bug_created_date: '2026-11-26 06:34',
      bug_status: 'N/A', bug_status_history: 'No Bug/Issue Linked (Standalone Task created directly in TaskReport)', validated_by: 'N/A', total_tasks: 1,
      task_code: 'TSK78275', task_name: '1. For expenses and category change entries update cbs date and value time', assigned_to: 'HARISH KUMAR D',
      task_status: 'Verified', assigned_date: '2026-11-26', planned_start_date: '2026-11-26', planned_completed_date: '2026-11-26',
      actual_from_date: '2026-11-26', actual_to_date: '2026-11-26',
      task_status_timeline: 'Created (by HARISH KUMAR D on 2026-11-26 06:34)\n-> Completed (by HARISH KUMAR D on 2026-11-26 08:20)\n-> Verified (by HARI KRISHNAN M on 2026-11-26 09:40)',
      wip_by_date: '-', completed_by_date: 'HARISH KUMAR D on 2026-11-26 08:20', verified_by_date: 'HARI KRISHNAN M on 2026-11-26 09:40',
      returned_by_date: '-', hold_by_date: '-', tested_by_date: '-', release_log_code: 'LOG18832', pipeline_release_status: 'DO - Yet to Release' as any, pipeline_release_history: 'DO - Yet to Release (by HARISH KUMAR D on 2026-11-26 07:06)',
    } as any,
  ],
  email_summary:
    'Subject: KVB Production Movement Report - Post Nov 16 Push\n\nHi Team,\n\n- Unique Bugs Tracked: 67 (Valid: 60, Open: 7)\n- Standalone Tasks: 1 (LOG18832 -> TSK78275)\n- Total Linked Tasks: 63 (Verified: 30, Tested: 31, Reopen: 2)',
};

export const DEMO_SPRINT_STORY: SprintStoryData = {
  sprint: {
    sprint_id: 54,
    sprint_name: 'Sprint 54 - Nov Push',
    status: 'Active',
    start_date: '2026-11-01',
    end_date: '2026-11-15',
    aggregations: {
      total_stories: 6,
      total_tasks: 28,
      completed_tasks: 25,
      verified_tasks: 21,
      completion_pct: 89,
    },
  },
  stories: [
    {
      story_id: 501,
      story_code: 'STR501',
      story_name: 'AP GST & HSN UI Polish',
      team_name: 'UI Team',
      total_tasks: 5,
      completed_tasks: 5,
      status: 'Completed',
      tasks: [
        { task_code: 'TSK76828', task_name: 'HSN/SAC auto-fetch selector', assignee: 'HARISH KUMAR D', task_status: 'Verified', client: 'KVB', module: 'AP Maker', hours: 5.5 },
        { task_code: 'TSK76829', task_name: 'GST rate validation pill', assignee: 'Akash P', task_status: 'Verified', client: 'KVB', module: 'AP Maker', hours: 3.0 },
      ],
    },
    {
      story_id: 502,
      story_code: 'STR502',
      story_name: 'ECF Final Submit Relocation',
      team_name: 'UI Team',
      total_tasks: 4,
      completed_tasks: 3,
      status: 'Work in Progress',
      tasks: [
        { task_code: 'TSK76579', task_name: 'Move submit button below credit line', assignee: 'Muthu Mariammal M', task_status: 'Tested', client: 'KVB', module: 'ECF Inventory', hours: 5.0 },
      ],
    },
  ],
};

export function runDemoSmartSearch(rawQuery: string, _overrides: Record<string, unknown> = {}): SmartReportResponse {
  const q = rawQuery.trim().toLowerCase();

  if (q.includes('att') || q.includes('late') || q.includes('early') || q.includes('punch')) {
    return {
      status: 'success',
      resolved_query: {
        raw_query: rawQuery,
        report_type: 'attendance',
        extracted_codes: { bugs: [], logs: [], tasks: [], employees: [] },
        matched_entities: [{ type: 'branch', id: 2, code: 'B002', label: q.includes('omr') ? 'CO - OMR (B001)' : 'KVB-EMC (B002)', confidence: 'exact' }],
        ambiguous_matches: [],
        date_range: { from_date: '2026-10-01', to_date: '2026-10-31', phrase: q.includes('oct') ? 'oct 2026' : 'Oct 2026' },
        applied_filters: { location: q.includes('omr') ? 'omr' : 'kvb', report_type: q.includes('late') ? 'late_check_in' : q.includes('early') ? 'early_check_out' : 'violations' },
        notes: ['Demo Mode preview using sample KVB/OMR dataset.'],
      },
      report_data: DEMO_ATTENDANCE_KVB,
    };
  }

  if (q.includes('bug') || q.includes('log') || q.includes('push') || q.includes('nov 16')) {
    return {
      status: 'success',
      resolved_query: {
        raw_query: rawQuery,
        report_type: 'bug_movement',
        extracted_codes: { bugs: ['BUG17028', 'BUG17605'], logs: ['LOG18081', 'LOG18832'], tasks: [], employees: [] },
        matched_entities: [{ type: 'client', id: 2, code: 'CLI002', label: 'KVB (CLI002)', confidence: 'exact' }],
        ambiguous_matches: [],
        date_range: { from_date: '2026-11-16', to_date: '2026-12-03', phrase: 'after nov 16' },
        applied_filters: { include_email_summary: true },
        notes: ['Demo Mode preview showing LOG->BUG resolution and Standalone Task handling.'],
      },
      report_data: DEMO_BUG_MOVEMENT,
    };
  }

  const isHarsh = q.includes('harsh') || q.includes('harish');
  if (isHarsh) {
    const filteredRecords = DEMO_DYNAMIC_UI.records.filter((r) => r.employee_name.includes('HARISH'));
    return {
      status: 'success',
      resolved_query: {
        raw_query: rawQuery,
        report_type: 'dynamic_work',
        extracted_codes: { bugs: [], logs: [], tasks: [], employees: [] },
        matched_entities: [{ type: 'employee', id: 129, code: 'VS0129', name: 'HARISH KUMAR D', label: 'HARISH KUMAR D (VS0129)', confidence: q.includes('harsh') ? 'fuzzy' : 'exact', matched_token: q.includes('harsh') ? 'harsh' : 'harish' }],
        ambiguous_matches: [{ type: 'employee', id: 347, code: 'VS0425', name: 'Deepak Harish T.M', label: 'Deepak Harish T.M (VS0425)', confidence: 'fuzzy' }],
        date_range: { from_date: '2026-11-01', to_date: '2026-11-30', phrase: q.includes('oct') ? 'oct 2026' : 'this month' },
        applied_filters: { emp_id: [129], include_unmapped: true },
        notes: [q.includes('harsh') ? "Auto-matched 'harsh' -> HARISH KUMAR D (VS0129) (fuzzy match)" : 'Matched HARISH KUMAR D (VS0129)'],
      },
      report_data: {
        ...DEMO_DYNAMIC_UI,
        resolved_teams: [{ id: 1, code: 'TM001', name: 'UI Team' }],
        resolved_employees: [{ id: 129, code: 'VS0129', name: 'HARISH KUMAR D' }],
        employee_matrix: DEMO_DYNAMIC_UI.employee_matrix.filter((e) => e.emp_id === 129),
        records: filteredRecords,
        unmapped_audit: filteredRecords.filter((r) => r.mapping_status !== 'Story-Mapped'),
        summary: {
          ...DEMO_DYNAMIC_UI.summary,
          total_members: 1,
          active_members: 1,
          total_tasks: 2,
          story_mapped_tasks: 1,
          unmapped_tasks: 1,
          total_bugs: 1,
          total_hours: 8.5,
        },
      },
    };
  }

  return {
    status: 'success',
    resolved_query: {
      raw_query: rawQuery || 'ui',
      report_type: 'dynamic_work',
      extracted_codes: { bugs: [], logs: [], tasks: [], employees: [] },
      matched_entities: [{ type: 'team', id: 1, code: 'TM001', name: 'UI Team', label: 'UI Team (TM001)', confidence: 'exact', matched_token: 'ui' }],
      ambiguous_matches: [],
      date_range: { from_date: '2026-11-01', to_date: '2026-11-30', phrase: 'Nov 2026 (Demo)' },
      applied_filters: { team_id: [1], include_unmapped: true },
      notes: ['Demo Mode: showing Story-Mapped + Unmapped (No Story) tasks for UI Team.'],
    },
    report_data: DEMO_DYNAMIC_UI,
  };
}
