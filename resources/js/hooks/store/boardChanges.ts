import type { Board, Task, TaskGroup } from '@/types';
import { mutationOptions } from '@/utils/mutation';
import { router } from '@inertiajs/react';
import { produce } from 'immer';
import { useMemo } from 'react';
import { create } from 'zustand';

type Lists = { tasks: Board['groupedTasks']; groups: TaskGroup[] };
type Change = (board: Lists) => void;

// Keep each pending change separate so rollback retains loaded pages, live edits and other requests.
const usePending = create<Change[]>(() => []);

export function unloadedTasks(tasks: Lists['tasks'], incoming: Task[]) {
  const ids = new Set(Object.values(tasks).flatMap(group => group.map(task => Number(task.id))));
  return incoming.filter(task => {
    if (!task || ids.has(Number(task.id))) return false;
    ids.add(Number(task.id));
    return true;
  });
}

export function useBoardLists(tasks: Lists['tasks'], groups: TaskGroup[]) {
  const pending = usePending();
  return useMemo(() => {
    if (!pending.length) return { tasks, groups };
    return produce({ tasks, groups }, board => pending.forEach(change => change(board)));
  }, [tasks, groups, pending]);
}

function preview(change: Change) {
  usePending.setState(current => [...current, change], true);
  return () => usePending.setState(current => current.filter(item => item !== change), true);
}

export function changeTasks(ids: number[], update?: (task: Task) => void): Change {
  return ({ tasks }) => {
    const moved: Task[] = [];
    for (const group of Object.values(tasks)) {
      for (let i = group.length - 1; i >= 0; i--) {
        const task = group[i];
        if (!ids.includes(task.id)) continue;
        const from = task.group_id;
        update?.(task);
        if (!update || task.group_id !== from) group.splice(i, 1);
        if (task.group_id !== from) moved.push(task);
      }
    }
    for (const task of moved) (tasks[task.group_id] ??= []).unshift(task);
  };
}

export function previewTask(id: number, update: (task: Task) => void) {
  return preview(changeTasks([id], update));
}

export function boardMutation(action: string, change: Change, finish?: () => void) {
  let clear: () => void;
  return {
    ...mutationOptions(action),
    async: true,
    onStart: () => {
      clear = preview(change);
    },
    onFinish: () => {
      clear?.();
      finish?.();
    },
  };
}

export function changeArchive(item: Task | TaskGroup, restore: boolean) {
  const task = 'group_id' in item;
  const resource = task ? 'projects.tasks' : 'projects.task-groups';
  const url = route(resource + (restore ? '.restore' : '.destroy'), [item.project_id, item.id]);
  const action = (restore ? 'restore' : 'archive') + (task ? ' task' : ' task group');
  const options = boardMutation(
    action,
    task
      ? changeTasks([item.id])
      : board => {
          board.groups = board.groups.filter(group => group.id !== item.id);
        }
  );
  if (restore) router.post(url, {}, options);
  else router.delete(url, options);
}
