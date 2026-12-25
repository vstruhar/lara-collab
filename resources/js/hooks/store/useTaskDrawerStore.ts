import type { Task } from '@/types';
import { replaceUrlWithoutReload } from '@/utils/route';
import { produce } from 'immer';
import { create } from 'zustand';

type Drawer = {
  create: { opened: boolean; group_id: number | null; template?: number };
  edit: { opened: boolean; task: Partial<Task> };
  openCreateTask(groupId?: number | null, template?: number): void;
  openEditTask(task: Task): void;
  closeCreateTask(): void;
  closeEditTask(): void;
};
const useTaskDrawerStore = create<Drawer>((set, get) => ({
  create: {
    opened: false,
    group_id: null,
  },
  edit: {
    opened: false,
    task: {},
  },
  openCreateTask: (groupId = null, template) => {
    return set(
      produce<Drawer>(state => {
        state.create = { opened: true, group_id: groupId, ...(template && { template }) };
      })
    );
  },
  closeCreateTask: () => {
    return set(
      produce<Drawer>(state => {
        state.create.opened = false;
        state.create.group_id = null;
      })
    );
  },
  openEditTask: task => {
    replaceUrlWithoutReload(route('projects.tasks.open', [task.project_id, task.id]));

    return set(
      produce<Drawer>(state => {
        state.edit.opened = true;
        state.edit.task = task;
      })
    );
  },
  closeEditTask: () => {
    replaceUrlWithoutReload(route('projects.tasks', get().edit.task.project_id));

    return set(
      produce<Drawer>(state => {
        state.edit.opened = false;
      })
    );
  },
}));

export default useTaskDrawerStore;
