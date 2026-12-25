import type { DraggableLocation } from '@hello-pangea/dnd';
import type { StoreApi } from 'zustand';
import type {
  Board,
  Task,
  TaskGroup,
  TaskForm,
  TaskComment,
  TimeLog,
  Upload,
  Attachment,
  HistoryEntry,
} from '@/types';

export type GroupStore = {
  groups: TaskGroup[];
  setGroups(groups: TaskGroup[]): void;
  findTaskGroup(id: number): TaskGroup | undefined;
  reorderGroup(from: number, to: number): Promise<void>;
  addTaskGroupLocally(group: TaskGroup): void;
  updateTaskGroupLocally(group: TaskGroup): void;
  removeTaskGroupLocally(id: number): void;
  restoreTaskGroupLocally(group: TaskGroup): void;
  reorderTaskGroupLocally(ids: (number | string)[]): void;
};

export type TaskStore = {
  tasks: Board['groupedTasks'];
  remaining: Record<number, number>;
  setTasks(
    tasks: Board['groupedTasks'],
    remaining?: Record<number, number>,
    opened?: Task | null
  ): void;
  appendTasks(groupId: number, page: { tasks: Task[]; remaining: number }): void;
  findTask(id?: number, tasks?: Board['groupedTasks']): Task | null;
  updateTaskProperty<K extends keyof TaskForm & keyof Task>(
    task: Task,
    field: K,
    value: TaskForm[K],
    board?: Pick<Board, 'priorities' | 'usersWithAccessToProject' | 'labels'>
  ): Promise<void>;
  complete(task: Task, checked: boolean): Promise<void>;
  reorderTask(source: DraggableLocation, destination: DraggableLocation): void;
  moveTask(source: DraggableLocation, destination: DraggableLocation): void;
  uploadAttachments(task: Task, files: Upload[]): Promise<void>;
  deleteAttachment(task: Task, index: number): Promise<void>;
  comments: TaskComment[];
  fetchComments(task: Task, onFinish: () => void): Promise<void>;
  saveComment(
    task: Task,
    comment: string,
    onSuccess: () => void,
    internal?: boolean
  ): Promise<void>;
  history: HistoryEntry[];
  historyHasMore: boolean;
  fetchHistory(task: Task, page: number, onFinish?: (error?: unknown) => void): Promise<void>;
  saveTimeLog(
    task: Task,
    value: string,
    details?: Pick<TimeLog, 'work_date' | 'description'>,
    id?: number
  ): Promise<boolean>;
  deleteTimerLog(task: Task, id: number): Promise<void>;
  startTimer(task: Task): Promise<void>;
  stopTimer(task: Pick<Task, 'id' | 'project_id'>, id: number): Promise<void>;
  addTaskLocally(task: Task): void;
  updateTaskLocally(
    id: number,
    property: keyof Task,
    value: Task[keyof Task],
    relatedData?: Partial<Task> | null
  ): void;
  removeTaskLocally(id: number): void;
  restoreTaskLocally(groupId: number, task: Task): void;
  addCommentLocally(comment: TaskComment): void;
  addAttachmentsLocally(files: Attachment[]): void;
  removeAttachmentLocally(taskId: number, id: number): void;
  addTimeLogLocally(log: TimeLog): void;
  removeTimeLogLocally(taskId: number, id: number): void;
  reorderTaskLocally(groupId: number, ids: (number | string)[]): void;
  moveTaskLocally(from: number, to: number, ids: (number | string)[], id: number): void;
  replaceGroupTasksLocally(groupId: number, tasks: Task[]): void;
};
export type Slice<S, K extends keyof S> = (
  set: StoreApi<S>['setState'],
  get: () => S
) => Pick<S, K>;
