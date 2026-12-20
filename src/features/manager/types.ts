import {
  AccessLevel,
  AutoAssignLogStatus,
  AutoAssignMode,
  BacklogStatus,
  CapacityType,
  CompanyStatus,
  GitLinkType,
  GitProvider,
  GitPrCheckState,
  GitPrReviewState,
  GitPrStatus,
  PermissionState,
  ProcessTemplate,
  ProjectStatus,
  ProjectMethodology,
  ProjectVisibility,
  SprintStatus,
  UserStatus,
  WorkItemState,
  WorkItemType,
} from '../../constants/enums';

export interface CompanyItem {
  id: string;
  name: string;
  slug: string;
  email_domain: string;
  description: string | null;
  status: CompanyStatus;
  projects_count: number;
  employees_count: number;
  created_at: string;
  updated_at?: string;
}

export interface ProjectItem {
  id: string;
  company_id: string;
  name: string;
  slug: string;
  description: string | null;
  process_template: ProcessTemplate;
  methodology?: ProjectMethodology;
  visibility: ProjectVisibility;
  status: ProjectStatus;
  members_count?: number;
  created_at: string;
}

export interface EmployeeProjectRef {
  id: string;
  name: string;
  role_name: string;
}

export interface EmployeeItem {
  id: string;
  full_name: string;
  email: string;
  access_level: AccessLevel;
  status: UserStatus;
  phone?: string | null;
  job_title?: string | null;
  must_change_password?: boolean;
  last_accessed_at: string | null;
  created_at: string;
  projects: EmployeeProjectRef[];
}

export interface ProjectRoleItem {
  id: string;
  name: string;
  scope: string;
}

export interface ProjectMemberItem {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  access_level: AccessLevel;
  status: UserStatus;
  role_id: string | null;
  role_name: string;
  access_source: 'INDIVIDUAL' | 'TEAM';
  team_id: string | null;
  team_name: string | null;
  assigned_at: string;
}

export interface ProjectAdminItem {
  id: string;
  full_name: string;
  email: string;
  access_level: AccessLevel;
  status: UserStatus;
  assigned_at: string;
}

export interface TeamMemberRef {
  id: string;
  full_name: string;
  email: string;
  is_admin: boolean;
}

export interface TeamItem {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  role_id: string | null;
  work_mode: ProjectMethodology | null;
  role_name: string | null;
  members_count: number;
  admins_count: number;
  members: TeamMemberRef[];
  created_at: string;
}

export interface ProjectGroupItem {
  id: string;
  team_id?: string;
  name: string;
  display_name: string;
  description: string | null;
  scope: string;
  is_system: boolean;
  kind: 'GROUP' | 'TEAM';
  role_id?: string | null;
  members_count: number;
}

export interface PermissionMatrixItem {
  id: string;
  code: string;
  label: string | null;
  description: string | null;
  category: 'General' | 'Boards';
  requires_basic: boolean;
  effect: PermissionState;
}

export interface AreaPathItem {
  id: string;
  project_id: string;
  parent_id: string | null;
  name: string;
  full_path: string;
  created_at: string;
  work_items_count?: number;
  children?: AreaPathItem[];
}

export interface SprintItem {
  id: string;
  project_id: string;
  name: string;
  goal: string | null;
  start_date: string;
  end_date: string;
  status: SprintStatus;
  work_items_count: number;
  completed_items_count: number;
  total_story_points: number;
  completed_story_points: number;
  capacity_points?: number | null;
  capacity_hours?: number | null;
  wip_limits?: Record<string, number>;
  auto_rollover_incomplete?: boolean;
  created_at: string;
}

export interface BacklogItem {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  status: BacklogStatus;
  created_by: string;
  total_items: number;
  completed_items: number;
  pending_items: number;
  created_at: string;
}

export interface BlockerRef {
  id: string;
  title: string;
  state: WorkItemState;
  backlog_order: number;
  assigned_to_name: string | null;
}

export interface DependencyLinkRef {
  link_id: string;
  id: string;
  backlog_order: number;
  type: WorkItemType;
  title: string;
  state: WorkItemState;
  assignee_id?: string | null;
  assignee_name: string | null;
}

export interface DependencyItemNode {
  id: string;
  backlog_order: number;
  title: string;
  type: WorkItemType;
  state: WorkItemState;
  sprint_id: string | null;
  sprint_name: string | null;
  assigned_to: string | null;
  assigned_user: { id: string; full_name: string; email: string } | null;
}

export interface DependencyRow {
  id: string;
  link_id: string;
  is_active_block: boolean;
  created_at: string;
  blocker: DependencyItemNode;
  blocked: DependencyItemNode;
}

export interface DependencySummary {
  total_dependencies: number;
  active_blocks: number;
  unblocked_count: number;
}

export interface WorkItemRow {
  id: string;
  parent_id: string | null;
  area_path_id?: string | null;
  sprint_id?: string | null;
  backlog_id?: string | null;
  assigned_to?: string | null;
  type: WorkItemType;
  title: string;
  description: string | null;
  state: WorkItemState;
  reason?: string | null;
  priority: number;
  story_points: number | null;
  effort?: number | null;
  estimated_hours: number | null;
  remaining_hours?: number | null;
  backlog_order: number;
  tags: string[];
  area_path: string | null;
  sprint_name?: string | null;
  backlog_name?: string | null;
  assignee_name?: string | null;
  assignee_email?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  assigned_by_system?: boolean;
  auto_assigned_at?: string | null;
  is_blocked?: boolean;
  blocked_by_count?: number;
  blocking_count?: number;
  blockers?: BlockerRef[];
  is_waiting_client?: boolean;
  waiting_client_reason?: string | null;
  waiting_client_since?: string | null;
  total_paused_seconds?: number;
  created_at: string;
  updated_at?: string;
}

export interface WorkItemComment {
  id: string;
  work_item_id: string;
  user_id: string;
  content: string;
  author_name: string;
  author_email: string;
  created_at: string;
}

export interface WorkItemLink {
  id: string;
  link_type: 'PARENT' | 'CHILD' | 'RELATED';
  related_id: string;
  related_type: WorkItemType;
  related_title: string;
  related_state: WorkItemState;
  related_order: number;
  created_at: string;
}

export interface WorkItemDetail extends WorkItemRow {
  creator_name?: string | null;
  comments: WorkItemComment[];
  related_items: WorkItemLink[];
  blocked_by?: DependencyLinkRef[];
  blocking?: DependencyLinkRef[];
}

export interface UserPerformanceRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role_name: string;
  total_assigned: number;
  total_completed: number;
  completion_rate: number;
  tasks: number;
  issues: number;
  bugs: number;
  user_stories: number;
  bugs_resolved: number;
  auto_assigned_completed?: number;
  total_effort_points?: number;
  avg_cycle_time_hours: number;
  avg_lead_time_hours: number;
}

export interface CompanyAutoAssignSettings {
  company_id: string;
  mode: AutoAssignMode;
  capacity_type: CapacityType;
  max_active_tasks: number;
  daily_work_hours: number;
  allowed_types: WorkItemType[];
  only_active_sprints: boolean;
  updated_at: string | null;
}

export interface UserCapacityOverrideRow {
  user_id: string;
  full_name: string;
  email: string;
  access_level: AccessLevel;
  status: UserStatus;
  mode: AutoAssignMode | null;
  capacity_type: CapacityType | null;
  max_active_tasks: number | null;
  daily_work_hours: number | null;
  current_active_tasks: number;
  updated_at: string | null;
}

export interface AutoAssignLogRow {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  work_item_id: string;
  project_id: string;
  project_name: string;
  backlog_order: number;
  item_type: WorkItemType;
  item_title: string;
  item_priority: number;
  item_state?: WorkItemState;
  sprint_name?: string | null;
  reason: string;
  status: AutoAssignLogStatus;
  created_at: string;
}

export interface ProjectRepositoryItem {
  id: string;
  company_id: string;
  project_id: string;
  provider: GitProvider;
  name: string;
  repo_url: string;
  default_branch: string;
  auto_transition_on_merge: boolean;
  smart_linking_enabled: boolean;
  status: 'ACTIVE' | 'DISCONNECTED';
  has_api_token?: boolean;
  last_event_at: string | null;
  webhook_url: string;
  webhook_secret?: string;
  created_at: string;
}

export interface CompanyRepositoryItem {
  id: string;
  company_id: string;
  project_id: string;
  project_name: string;
  project_status: ProjectStatus;
  provider: GitProvider;
  name: string;
  repo_url: string;
  default_branch: string;
  auto_transition_on_merge: boolean;
  smart_linking_enabled: boolean;
  status: 'ACTIVE' | 'DISCONNECTED';
  last_event_at: string | null;
  created_at: string;
}

export interface WorkItemDevLink {
  id: string;
  repository_id: string | null;
  repository_name?: string | null;
  provider: GitProvider;
  link_type: GitLinkType;
  external_id: string;
  title: string;
  url: string;
  author_name: string | null;
  author_email: string | null;
  pr_status: GitPrStatus | null;
  source_branch?: string | null;
  target_branch?: string | null;
  review_state?: GitPrReviewState | null;
  checks_state?: GitPrCheckState | null;
  is_draft?: boolean;
  updated_at?: string;
  created_at: string;
}

export interface PullRequestWorkItem {
  id: string;
  backlog_order: number;
  title: string;
  type: WorkItemType;
  state: WorkItemState;
}

export interface PullRequestItem {
  id: string;
  project_id: string;
  project_name: string;
  process_template: ProcessTemplate;
  repository_id: string | null;
  repository_name: string | null;
  provider: GitProvider;
  external_id: string;
  title: string;
  description?: string | null;
  url: string;
  author_name: string | null;
  author_email: string | null;
  author_avatar?: string | null;
  pr_status: GitPrStatus;
  review_state: GitPrReviewState;
  checks_state: GitPrCheckState;
  source_branch: string | null;
  target_branch: string | null;
  is_draft: boolean;
  updated_at: string;
  has_work_item: boolean;
  work_items: PullRequestWorkItem[];
}

export interface ProjectCommitItem {
  id: string;
  company_id: string;
  project_id: string;
  repository_id: string;
  repository_name: string;
  process_template: ProcessTemplate;
  provider: GitProvider;
  sha: string;
  short_sha: string;
  branch: string;
  message: string;
  url: string | null;
  author_name: string | null;
  author_email: string | null;
  files_added: string[];
  files_modified: string[];
  files_removed: string[];
  files_added_count: number;
  files_modified_count: number;
  files_removed_count: number;
  committed_at: string;
  work_items: PullRequestWorkItem[];
}

export interface PullRequestSummary {
  open_count: number;
  merged_count: number;
  closed_count: number;
  changes_requested_count: number;
}

export interface ImportWorkItemData {
  temp_id?: string | null;
  parent_temp_id?: string | null;
  type: string;
  title: string;
  description?: string | null;
  priority: number;
  state: string;
  area_path?: string | null;
  story_points?: number | null;
  estimated_hours?: number | null;
  tags?: string[];
}

export interface ImportPreviewItem {
  row: number;
  valid: boolean;
  errors: string[];
  warnings?: string[];
  data: ImportWorkItemData;
}
