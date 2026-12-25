import type { Task } from '@/types';
import type { TaskStore } from './types';
import createTaskAttachmentsSlice from '@/hooks/store/tasks/TaskAttachmentsSlice';
import createTaskCommentsSlice from '@/hooks/store/tasks/TaskCommentsSlice';
import createTaskHistorySlice from '@/hooks/store/tasks/TaskHistorySlice';
import createTaskTimeLogsSlice from '@/hooks/store/tasks/TaskTimeLogsSlice';
import createTaskWebSocketUpdatesSlice from '@/hooks/store/tasks/TaskWebSocketUpdatesSlice';
import { move, reorder } from '@/utils/reorder';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { produce } from 'immer';
import { create } from 'zustand';

async function saveTaskOrder(action: 'move' | 'reorder', data: object) {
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
    alert(
      axios.isAxiosError(error) && error.response?.status === 409
        ? 'This task has already moved.'
        : 'Failed to save task order.'
    );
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
  findTask: id => {
    for (const groupId in get().tasks) {
      const task = get().tasks[groupId].find(i => i.id === id);

      if (task) {
        return task;
      }
    }
    return null;
  },
  updateTaskProperty: async (task, property, value) => {
    try {
      const { data } = await axios.put<{
        value: Task[keyof Task];
        relatedData: Partial<Task> | null;
      }>(
        route('projects.tasks.update', [task.project_id, task.id]),
        { [property]: value },
        { progress: false }
      );

      get().updateTaskLocally(task.id, property, data.value, data.relatedData);
    } catch (e) {
      console.error(e);
      alert('Failed to save task property change');
    }
  },

  complete: (task, checked) => {
    const newState = checked ? true : null;
    const index = get().tasks[task.group_id].findIndex(i => i.id === task.id);

    axios
      .post(route('projects.tasks.complete', [task.project_id, task.id]), { completed: checked })
      .catch(() => alert('Failed to save task completed action'));

    return set(
      produce<TaskStore>(state => {
        state.tasks[task.group_id][index].completed_at = newState;
      })
    );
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
    return saveTaskOrder('reorder', data);
  },
  moveTask: (source, destination) => {
    const sourceGroupId = +source.droppableId.split('-')[1];
    const destinationGroupId = +destination.droppableId.split('-')[1];
    const movedTask = get().tasks[sourceGroupId]?.[source.index];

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
    return saveTaskOrder('move', data);
  },
}));

export default useTasksStore;
