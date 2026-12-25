import type { Slice, TaskStore } from '../types';
import type { Attachment } from '@/types';
import { onUploadProgress } from '@/utils/axios';
import axios from 'axios';

const createTaskAttachmentsSlice: Slice<TaskStore, 'uploadAttachments' | 'deleteAttachment'> = (
  _set,
  get
) => ({
  uploadAttachments: async (task, files) => {
    try {
      const { data } = await axios.postForm<{ files: Attachment[] }>(
        route('projects.tasks.attachments.upload', [task.project_id, task.id]),
        { attachments: files.filter(i => i.id === undefined) },
        { onUploadProgress }
      );

      get().addAttachmentsLocally(data.files);
    } catch (e) {
      console.error(e);
      alert((axios.isAxiosError(e) && e.response?.data?.message) || 'Failed to upload attachments');
    }
  },
  deleteAttachment: async (task, index) => {
    try {
      const deleteId = task.attachments[index].id;
      await axios.delete(
        route('projects.tasks.attachments.destroy', [task.project_id, task.id, deleteId]),
        { progress: true }
      );

      get().removeAttachmentLocally(task.id, deleteId);
    } catch (e) {
      console.error(e);
      alert('Failed to delete attachment');
    }
  },
});

export default createTaskAttachmentsSlice;
