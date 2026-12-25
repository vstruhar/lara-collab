import type { Slice, TaskStore } from '../types';
import type { TimeLog } from '@/types';
import { convertToMinutes } from '@/utils/timer';
import { previewTask } from '../boardChanges';
import { mutationFailed } from '@/utils/mutation';
import axios from 'axios';

const createTaskTimeLogsSlice: Slice<
  TaskStore,
  'saveTimeLog' | 'deleteTimerLog' | 'startTimer' | 'stopTimer'
> = (set, get) => ({
  saveTimeLog: async (task, value, details, id) => {
    try {
      const params = [task.project_id, task.id];
      const { data } = await axios.request<{ timeLog: TimeLog }>({
        method: id ? 'patch' : 'post',
        url: id
          ? route('projects.tasks.time-logs.update', [...params, id])
          : route('projects.tasks.time-logs.store', params),
        data: { minutes: convertToMinutes(value), ...details },
        progress: true,
      });
      get().addTimeLogLocally(data.timeLog);
      return true;
    } catch (e) {
      console.error(e);
      alert(
        axios.isAxiosError(e)
          ? (e.response?.data?.message ?? 'Failed to save time log')
          : 'Failed to save time log'
      );
      return false;
    }
  },
  deleteTimerLog: async (task, deleteId) => {
    const clear = previewTask(task.id, current => {
      current.time_logs = current.time_logs.filter(item => item.id !== deleteId);
    });
    try {
      await axios.delete(
        route('projects.tasks.time-logs.destroy', [task.project_id, task.id, deleteId])
      );
      get().removeTimeLogLocally(task.id, deleteId);
    } catch {
      mutationFailed('delete time log');
    } finally {
      clear();
    }
  },
  startTimer: async task => {
    try {
      const { data } = await axios.post<{ timeLog: TimeLog }>(
        route('projects.tasks.time-logs.timer.start', [task.project_id, task.id]),
        {},
        { progress: true }
      );
      get().addTimeLogLocally(data.timeLog);
    } catch (e) {
      console.error(e);
      alert('Failed to start timer');
    }
  },
  stopTimer: async (task, timeLogId) => {
    try {
      const { data } = await axios.post<{ timeLog: TimeLog }>(
        route('projects.tasks.time-logs.timer.stop', [task.project_id, task.id, timeLogId]),
        {},
        { progress: true }
      );
      get().addTimeLogLocally(data.timeLog);
    } catch (e) {
      console.error(e);
      alert('Failed to stop timer');
    }
  },
});

export default createTaskTimeLogsSlice;
