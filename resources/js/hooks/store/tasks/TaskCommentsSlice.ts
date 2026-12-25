import type { Slice, TaskStore } from '../types';
import type { TaskComment } from '@/types';
import axios from 'axios';

const createTaskCommentsSlice: Slice<TaskStore, 'comments' | 'fetchComments' | 'saveComment'> = (
  set,
  get
) => {
  let requestId = 0;

  return {
    comments: [],
    fetchComments: async (task, onFinish) => {
      const current = ++requestId;
      set({ comments: [] });
      try {
        const { data } = await axios.get<TaskComment[]>(
          route('projects.tasks.comments', [task.project_id, task.id])
        );
        if (current !== requestId) return;

        // Keep live comments received while the initial list was loading.
        const ids = new Set(get().comments.map(comment => comment.id));
        set({ comments: [...get().comments, ...data.filter(comment => !ids.has(comment.id))] });
      } catch (e) {
        if (current !== requestId) return;
        console.error(e);
        alert('Failed to load comments');
      } finally {
        if (current === requestId) onFinish();
      }
    },
    saveComment: async (task, comment, onSuccess, internal = false) => {
      const current = requestId;
      try {
        const { data } = await axios.post<{ comment: TaskComment }>(
          route('projects.tasks.comments.store', [task.project_id, task.id]),
          { content: comment, internal },
          { progress: true }
        );
        if (current !== requestId) return;
        onSuccess();
        get().addCommentLocally(data.comment);
      } catch (e) {
        console.error(e);
        alert('Failed to save comment');
      }
    },
  };
};

export default createTaskCommentsSlice;
