import type { GroupStore } from './types';
import createTaskGroupWebSocketUpdatesSlice from '@/hooks/store/taskGroups/TaskGroupWebSocketUpdatesSlice';
import { mutationFailed } from '@/utils/mutation';
import { reorder } from '@/utils/reorder';
import axios from 'axios';
import { create } from 'zustand';

const useTaskGroupsStore = create<GroupStore>((set, get) => ({
  ...createTaskGroupWebSocketUpdatesSlice(set, get),

  groups: [],
  setGroups: groups => set(() => ({ groups: [...groups] })),
  findTaskGroup: id => {
    return get().groups.find(i => i.id === id);
  },
  reorderGroup: async (fromIndex, toIndex) => {
    const groups = get().groups;
    if (!groups[fromIndex] || !groups[toIndex]) return;
    const result = reorder(groups, fromIndex, toIndex);
    set({ groups: result });
    try {
      await axios.post(route('projects.task-groups.reorder', route().params.project), {
        ids: result.map(i => i.id),
      });
    } catch {
      if (get().groups[toIndex]?.id === groups[fromIndex].id) {
        get().reorderTaskGroupLocally(groups.map(group => group.id));
      }
      mutationFailed('save task group order');
    }
  },
}));

export default useTaskGroupsStore;
