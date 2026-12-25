import dayjs from 'dayjs';
import type { Named, Person } from '@/types';

type Description = { action: string; subject: string; detail?: string };
export type Activity = {
  id: number;
  type: 'tasks' | 'comments' | 'projects';
  user: Person | null;
  title: string;
  subtitle: string;
  project: Named | null;
  task: (Named & { number: number }) | null;
  comment?: string | null;
  created_at: string;
};
export type ActivityEntry = Activity & { description?: Description | null };

export const activityFilters = {
  all: 'All activity',
  tasks: 'Tasks',
  comments: 'Comments',
  projects: 'Projects',
};

const actions: Record<string, string> = {
  'New task': 'created',
  'New project': 'created the project',
  'New comment': 'commented on',
  'Internal comment': 'left a team-only comment on',
  'Task description was changed': 'updated the description of',
  'Assigned user was removed': 'removed the assignee from',
  'Due date was removed': 'removed the due date from',
  'Task was completed': 'completed',
  'Task was set to uncompleted': 'reopened',
  'Task was archived': 'archived',
  'Project was archived': 'archived the project',
  'Task was unarchived': 'restored',
  'Project was unarchived': 'restored the project',
  'Attachment was uploaded': 'uploaded a file to',
  'Attachments where uploaded': 'uploaded files to',
  'Attachments were uploaded': 'uploaded files to',
};

// The observer stores historical names, dates and assignments only in the subtitle.
// Keep the original message for events that don't match a known format.
export function describeActivity({
  title,
  subtitle,
  user,
}: Pick<Activity, 'title' | 'subtitle' | 'user'>): Description | null | undefined {
  if (!user) return null;
  if (title === 'Task name was changed' || title === 'Project name was changed') {
    const rename = subtitle.match(/^from "(.+)" to "(.+)" by /s);
    return rename && { action: `renamed ${rename[1]} to`, subject: rename[2] };
  }

  const subject = subtitle.match(/"(.+)"/s)?.[1];
  if (!subject) return null;

  if (title === 'Assigned user to task') {
    const assignee = subtitle.match(/" was assigned to (.+) by /s)?.[1];
    return assignee ? { action: 'assigned', subject, detail: 'to ' + assignee } : null;
  }
  if (title === 'Due date was set on task' || title === 'Estimation was set') {
    const value = subtitle.match(/^to (.+?) on "/)?.[1];
    const action = title === 'Estimation was set' ? 'set the estimate for' : 'set the due date for';
    return value ? { action, subject, detail: 'to ' + value } : null;
  }
  return actions[title] ? { action: actions[title], subject } : null;
}

export function filterActivity(activities: Activity[], search: string, filter: string) {
  const counts = { all: 0, tasks: 0, comments: 0, projects: 0 };
  const days = new Map<string, ActivityEntry[]>();
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

  for (const activity of activities) {
    const { type, task, project, user, title, subtitle, comment } = activity;
    const description = describeActivity(activity);
    if (terms.length) {
      const text = [
        title,
        subtitle,
        description?.action,
        user?.name,
        project?.name,
        comment,
        task?.name,
        task && '#' + task.number,
      ]
        .join(' ')
        .toLowerCase();
      if (!terms.every(term => text.includes(term))) continue;
    }
    counts.all++;
    counts[type]++;
    if (filter !== 'all' && type !== filter) continue;

    // Use the same local calendar day as the displayed time, including near midnight.
    const date = dayjs(activity.created_at).format('YYYY-MM-DD');
    if (!days.has(date)) days.set(date, []);
    days.get(date)!.push({ ...activity, description });
  }

  return { counts, days };
}
