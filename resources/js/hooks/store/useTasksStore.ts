import type { Task } from '@/types';
import type { TaskStore } from './types';
import createTaskAttachmentsSlice from '@/hooks/store/tasks/TaskAttachmentsSlice';
import createTaskCommentsSlice from '@/hooks/store/tasks/TaskCommentsSlice';
import createTaskHistorySlice from '@/hooks/store/tasks/TaskHistorySlice';
import createTaskTimeLogsSlice from '@/hooks/store/tasks/TaskTimeLogsSlice';
import createTaskWebSocketUpdatesSlice from '@/hooks/store/tasks/TaskWebSocketUpdatesSlice';
import { previewTask } from './boardChanges';
import { mutationFailed } from '@/utils/mutation';
import { PricingType } from '@/utils/enums';
import { move, reorder } from '@/utils/reorder';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { produce } from 'immer';
import { create } from 'zustand';

// Show every edit immediately, but send writes to the same field in order.
const saves = new Map<string, Promise<void>>();

async function saveField(
  id: number,
  field: keyof Task,
  patch: Partial<Task>,
  save: () => Promise<void>
) {
  const clear = previewTask(id, task => Object.assign(task, patch));
  const key = id + ':' + field;
  const previous = saves.get(key);
  const request = (previous ? previous.then(save) : save()).catch(error => {
    const validation = axios.isAxiosError(error) && error.response?.status === 422;
    mutationFailed('update task', validation ? error.response?.data?.message : undefined);
  });
  saves.set(key, request);
  await request;
  if (saves.get(key) === request) saves.delete(key);
  clear();
}

async function saveTaskOrder(action: 'move' | 'reorder', data: object, rollback: () => void) {
  try {
    const response = await axios.post<{ stale?: boolean }>(
      route('projects.tasks.' + action, [route().params.project]),
      data,
      {
        progress: false,
      }
    );
    if (!response.data.stale) return;
  } catch (error) {
    rollback();
    const conflict = axios.isAxiosError(error) && error.response?.status === 409;
    mutationFailed('save task order', conflict ? 'This task has already moved.' : undefined);
    if (!conflict) return;
  }
  router.reload({ only: ['taskGroups', 'groupedTasks', 'remainingTasks', 'openedTask'] });
}

const useTasksStore = create<TaskStore>((set, get) => ({
  ...createTaskAttachmentsSlice(set, get),
  ...createTaskTimeLogsSlice(set, get),
  ...createTaskCommentsSlice(set, get),
  ...createTaskHistorySlice(set, get),
  ...createTaskWebSocketUpdatesSlice(set, get),

  tasks: {},
  remaining: {},
  setTasks: (groupedTasks, remainingTasks, openedTask) => {
    const tasks = { ...groupedTasks };
    const remaining = { ...remainingTasks };

    if (openedTask) {
      const id = openedTask.group_id;
      const group = tasks[id] ?? [];
      if (!group.some(task => task.id === openedTask.id)) {
        tasks[id] = [...group, openedTask];
      }
    }

    set({ tasks, remaining });
  },
  appendTasks: (groupId, page) =>
    set(
      produce<TaskStore>(state => {
        const group = state.tasks[groupId];
        const ids = new Set(group.map(task => task.id));
        group.push(...page.tasks.filter(task => !ids.has(task.id)));
        state.remaining[groupId] = page.remaining;
      })
    ),
  findTask: (id, tasks = get().tasks) => {
    for (const groupId in tasks) {
      const task = tasks[groupId].find(i => i.id === id);

      if (task) {
        return task;
      }
    }
    return null;
  },
  updateTaskProperty: (task, property, value, board) => {
    const patch: Partial<Task> = { [property]: value };
    if (property === 'group_id') patch.group_id = Number(value);
    if (property === 'priority_id') {
      patch.priority_id = value ? Number(value) : null;
      patch.priority = board?.priorities.find(item => item.id === patch.priority_id) ?? null;
    }
    if (property === 'assigned_to_user_id') {
      patch.assigned_to_user_id = value ? Number(value) : null;
      patch.assigned_to_user =
        board?.usersWithAccessToProject.find(user => user.id === patch.assigned_to_user_id) ?? null;
    }
    if (property === 'labels' && Array.isArray(value)) {
      const ids = value.map(Number);
      patch.labels = (board?.labels ?? task.labels).filter(label => ids.includes(label.id));
    }
    if (property === 'subscribed_users' && Array.isArray(value)) {
      const ids = value.map(Number);
      patch.subscribed_users = (board?.usersWithAccessToProject ?? task.subscribed_users).filter(
        user => ids.includes(user.id)
      );
    }
    if (property === 'pricing_type' && value === PricingType.HOURLY) patch.fixed_price = null;
    return saveField(task.id, property, patch, async () => {
      const { data } = await axios.put<{
        value: Task[keyof Task];
        relatedData: Partial<Task> | null;
      }>(
        route('projects.tasks.update', [task.project_id, task.id]),
        { [property]: value },
        { progress: false }
      );

      get().updateTaskLocally(task.id, property, data.value, data.relatedData);
    });
  },

  complete: (task, checked) => {
    const completed_at = checked ? true : null;
    return saveField(task.id, 'completed_at', { completed_at }, async () => {
      await axios.post(route('projects.tasks.complete', [task.project_id, task.id]), {
        completed: checked,
      });
      get().updateTaskLocally(task.id, 'completed_at', completed_at);
    });
  },
  reorderTask: (source, destination) => {
    const sourceGroupId = +source.droppableId.split('-')[1];
    const sourceTasks = get().tasks[sourceGroupId] ?? [];
    const movedTask = sourceTasks[source.index];

    if (!movedTask) {
      return;
    }

    const result = reorder(sourceTasks, source.index, destination.index);

    const data = {
      ids: result.map(item => item.id),
      group_id: sourceGroupId,
      task_id: movedTask.id,
    };

    set(
      produce<TaskStore>(state => {
        state.tasks[sourceGroupId] = result;
      })
    );
    return saveTaskOrder('reorder', data, () => {
      if (get().tasks[sourceGroupId]?.[destination.index]?.id === movedTask.id) {
        get().reorderTaskLocally(
          sourceGroupId,
          sourceTasks.map(task => task.id)
        );
      }
    });
  },
  moveTask: (source, destination) => {
    const sourceGroupId = +source.droppableId.split('-')[1];
    const destinationGroupId = +destination.droppableId.split('-')[1];
    const sourceTasks = get().tasks[sourceGroupId] ?? [];
    const movedTask = sourceTasks[source.index];

    if (!movedTask) {
      return;
    }

    const result = move(
      get().tasks,
      sourceGroupId,
      destinationGroupId,
      source.index,
      destination.index
    );

    const data = {
      ids: result[destinationGroupId].map(item => item.id),
      from_group_id: sourceGroupId,
      to_group_id: destinationGroupId,
      task_id: movedTask.id,
    };

    set(
      produce<TaskStore>(state => {
        state.tasks[sourceGroupId] = result[sourceGroupId];
        state.tasks[destinationGroupId] = result[destinationGroupId];
      })
    );
    return saveTaskOrder('move', data, () => {
      if (get().findTask(movedTask.id)?.group_id === destinationGroupId) {
        get().moveTaskLocally(
          destinationGroupId,
          sourceGroupId,
          sourceTasks.map(task => task.id),
          movedTask.id
        );
      }
    });
  },
}));

export default useTasksStore;
