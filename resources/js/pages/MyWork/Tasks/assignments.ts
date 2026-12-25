import type { Named, Task } from '@/types';
export type Assignment = Pick<
  Task,
  'id' | 'name' | 'project_id' | 'number' | 'due_on' | 'labels' | 'priority'
> & { task_group: Named | null; project?: Named; assigned_at?: string; subtask?: Named };
export type AssignmentSource = Assignment &
  Pick<Task, 'assigned_to_user_id' | 'completed_at'> & { subtasks: Named[] };

export function assignmentsFor(tasks: AssignmentSource[], userId: number): Assignment[] {
  return tasks.flatMap(task => {
    const own = task.assigned_to_user_id === userId && !task.completed_at;
    return [...(own ? [task] : []), ...task.subtasks.map(subtask => ({ ...task, subtask }))];
  });
}
export type AssignedProject = Named & {
  client_company: Named | null;
  favorite: boolean;
  tasks: Assignment[];
};
type SearchProject = {
  name: string;
  client_company?: { name: string } | null;
  tasks: {
    name: string;
    subtask?: Named;
    number: number;
    due_on: string | null;
    task_group?: { name: string } | null;
    priority?: { label: string } | null;
    labels: { name: string }[];
  }[];
};
export const dateFilters = {
  all: 'All tasks',
  overdue: 'Overdue',
  today: 'Today',
  upcoming: 'Upcoming',
  undated: 'No date',
};

// Due dates are calendar days, even when Laravel serializes them at midnight UTC.
export function duePeriod(due: string | null, today: string) {
  if (!due) return 'undated';
  const day = due.slice(0, 10);
  if (day === today) return 'today';
  return day < today ? 'overdue' : 'upcoming';
}

export function filterAssignments<T extends SearchProject>(
  projects: T[],
  search: string,
  filter: string,
  today: string
) {
  const counts = { all: 0, overdue: 0, today: 0, upcoming: 0, undated: 0 };
  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const visible: T[] = [];

  for (const project of projects) {
    const tasks = project.tasks.filter(task => {
      if (terms.length) {
        const text = [
          project.name,
          project.client_company?.name,
          '#' + task.number,
          task.name,
          task.subtask?.name,
          task.task_group?.name,
          task.priority?.label,
          ...task.labels.map(label => label.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!terms.every(term => text.includes(term))) return false;
      }
      const period = duePeriod(task.due_on, today);
      counts.all++;
      counts[period]++;
      return filter === 'all' || period === filter;
    });
    if (tasks.length) visible.push({ ...project, tasks });
  }
  return { visible, counts };
}
