export type Named = { id: number; name: string };

export type Person = Named & { avatar: string | null };

export type User = Person & {
  email: string;
  phone: string | null;
  job_title: string | null;
  rate?: number | null;
  roles: string[];
};

export type AuthUser = Omit<User, 'phone' | 'rate'> & { permissions: string[] };

export type Company = Named & {
  address: string | null;
  postal_code: string | null;
  city: string | null;
  country_id: number | null;
  currency_id: number | null;
  email: string | null;
  phone: string | null;
  web: string | null;
  iban: string | null;
  swift: string | null;
  business_id: string | null;
  tax_id: string | null;
  vat: string | null;
};

export type ProjectIdentity = Named & {
  icon_color: string | null;
  icon_path: string | null;
};

export type ProjectSummary = ProjectIdentity & {
  description: string | null;
  favorite: boolean;
  client_company: Named;
  budget?: {
    hours: number | null;
    minutes: number;
    amount: number | null;
    charges: number;
    currency: string | null;
  };
  users_with_access: (Person & { roles: string[]; reason: string })[];
  all_tasks_count: number;
  completed_tasks_count: number;
  overdue_tasks_count: number;
};

export type ProjectNote = {
  id: number;
  title: string;
  content: string | null;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
};

export type InboxItem = {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  link: string;
  created_at: string;
};

export type Label = Named & { color: string };

export type Priority = { id: number; label: string; color: string; order: number };

export type TaskGroup = Named & {
  project_id: number;
  order_column: number;
  color: string | null;
  archived_at: string | null;
};

export type Project = Named & { archived_at?: string | null; default_pricing_type: string };

export type Attachment = Pick<File, 'name' | 'type' | 'size'> & {
  id: number;
  task_id: number;
  url: string;
  thumb_url?: string;
};

export type Upload = Attachment | (File & { id?: never; url?: never });
export type ActiveTimer = Named & { task_id: number; project_id: number; timer_start: number };
export type TimeLog = {
  id: number;
  task_id: number;
  user_id: number;
  user: Person;
  minutes: number | null;
  timer_start: number | null;
  work_date?: string | null;
  description?: string | null;
  created_at: string;
};

export type TaskComment = {
  internal: boolean;
  id: number;
  task_id: number;
  content: string;
  user: Person & { job_title?: string | null };
  created_at: string;
};

export type Subtask = Named & {
  completed_at?: string | null;
  completed?: boolean;
  assigned_to_user_id?: number | string | null;
  assignee?: Named | null;
};

export type Task = Named & {
  recurrence: { frequency: 'weekly' | 'monthly'; next_on: string } | null;
  number: number;
  project_id: number;
  group_id: number;
  order_column: number;
  created_at: string;
  created_by_user: Person | null;
  assigned_to_user: Person | null;
  assigned_to_user_id: number | null;
  description: string | null;
  pricing_type: string;
  estimation: number | null;
  priority_id: number | null;
  priority: Priority | null;
  fixed_price: number | null;
  due_on: string | null;
  completed_at: string | true | null;
  hidden_from_clients: boolean;
  billable: boolean;
  subscribed_users: Person[];
  labels: Label[];
  subtasks: Subtask[];
  attachments: Attachment[];
  time_logs: TimeLog[];
};

export type Board = {
  project: Project;
  taskGroups: TaskGroup[];
  groupedTasks: Record<number, Task[]>;
  remainingTasks?: Record<number, number>;
  openedTask?: Task | null;
  usersWithAccessToProject: (Person & { roles: string[] })[];
  labels: Label[];
  priorities: Priority[];
  currency: { symbol: string | null } | null;
};

export type TaskForm = {
  recurrence?: Task['recurrence'];
  group_id: string | number | null;
  assigned_to_user_id: string | number | null;
  name: string;
  description: string;
  pricing_type: string | null;
  estimation: string | number;
  priority_id: number | string | null;
  fixed_price: string | number;
  due_on: string | null;
  hidden_from_clients: boolean;
  billable: boolean;
  subscribed_users: string[];
  labels: number[];
  subtasks: Subtask[];
  newSubtask: string;
  attachments: Upload[];
};

export type Sort = Record<string, string>;
export type Option = { value: string; label: string };

export type Paginated<T> = {
  data: T[];
  meta: { last_page: number; current_page: number; from: number; to: number; total: number };
};

export type HistoryItem = Named & { color?: string | null };
type Change<F, V> = { field: F; old: V | null; new: V | null };

export type HistoryEntry = {
  id: string;
  type: string;
  user: Person | null;
  mcp: boolean;
  created_at: string;
} & (
  | Change<null, null>
  | Change<
      'name' | 'due_on' | 'pricing_type' | 'completed_at' | 'archived_at' | 'description',
      string
    >
  | Change<'billable' | 'hidden_from_clients', boolean>
  | Change<'estimation' | 'fixed_price', number | string>
  | Change<'priority_id', { id: number; label: string; color: string | null }>
  | Change<'assigned_to_user_id' | 'group_id', Named>
  | Change<'labels' | 'subscribed_users', HistoryItem[]>
  | Change<'subtask', Subtask>
  | Change<'subtask_order', number[]>
  | Change<'comment' | 'attachment' | 'time_log' | 'position', string>
);
