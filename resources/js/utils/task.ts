import dayjs from 'dayjs';
import type { Subtask } from '@/types';

type Change = Omit<Subtask, 'id'>;

export const isOverdue = (task: { due_on: string | null }) => {
  return !!task.due_on && task.due_on.slice(0, 10) < dayjs().format('YYYY-MM-DD');
};

export const completedSubtasks = (items: Pick<Subtask, 'completed' | 'completed_at'>[]) =>
  items.filter(item => item.completed_at || item.completed).length;

export function subtaskChange({
  type,
  old,
  new: item,
}: {
  type?: string;
  old?: Change | null;
  new?: Change | null;
}) {
  if (type === 'subtasks_reordered') return 'reordered the subtasks';
  if (type === 'subtask_deleted' && old) return `deleted subtask “${old.name}”`;
  if (!item) return '';
  if (type === 'subtask_completed') return `completed subtask “${item.name}”`;
  if (type === 'subtask_reopened') return `reopened subtask “${item.name}”`;

  const changes = [];
  if (!old) {
    changes.push(`added ${item.completed ? 'completed ' : ''}subtask “${item.name}”`);
  } else if (old.name !== item.name) {
    changes.push(`renamed subtask “${old.name}” to “${item.name}”`);
  }

  if (old?.assignee?.id !== item.assignee?.id) {
    const subject = changes.length ? 'it' : `subtask “${item.name}”`;
    if (!item.assignee) {
      if (old?.assignee) changes.push(`unassigned ${subject} from ${old.assignee.name}`);
    } else if (!old?.assignee) changes.push(`assigned ${subject} to ${item.assignee.name}`);
    else changes.push(`reassigned ${subject} from ${old.assignee.name} to ${item.assignee.name}`);
  }

  return changes.join(' and ');
}
