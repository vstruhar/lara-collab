import type { Slice, TaskStore } from '../types';
import type { Attachment } from '@/types';
import { onUploadProgress } from '@/utils/axios';
import { previewTask } from '../boardChanges';
import { mutationFailed } from '@/utils/mutation';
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
    const deleteId = task.attachments[index].id;
    const clear = previewTask(task.id, current => {
      current.attachments = current.attachments.filter(item => item.id !== deleteId);
    });
    try {
      await axios.delete(
        route('projects.tasks.attachments.destroy', [task.project_id, task.id, deleteId])
      );

      get().removeAttachmentLocally(task.id, deleteId);
    } catch {
      mutationFailed('delete attachment');
    } finally {
      clear();
    }
  },
});

export default createTaskAttachmentsSlice;
