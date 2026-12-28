import type {
  Task,
  TaskGroup,
  TaskComment,
  Attachment,
  TimeLog,
  InboxItem,
  Project,
} from '@/types';
import { hasRoles } from '@/utils/user';
import { router, usePage } from '@inertiajs/react';
import { showNotification } from '@mantine/notifications';
import debounce from 'lodash/debounce';
import useNotificationsStore from './store/useNotificationsStore';
import useTaskDrawerStore from './store/useTaskDrawerStore';
import useTaskGroupsStore from './store/useTaskGroupsStore';
import useTasksStore from './store/useTasksStore';

const viewingArchive = () => route().params?.archived !== undefined;

export default function useWebSockets() {
  const {
    auth: { user },
  } = usePage().props;
  const { addNotification } = useNotificationsStore();
  const {
    addTaskLocally,
    updateTaskLocally,
    removeTaskLocally,
    restoreTaskLocally,
    addCommentLocally,
    addAttachmentsLocally,
    removeAttachmentLocally,
    addTimeLogLocally,
    removeTimeLogLocally,
    reorderTaskLocally,
    moveTaskLocally,
    replaceGroupTasksLocally,
  } = useTasksStore();
  const {
    addTaskGroupLocally,
    updateTaskGroupLocally,
    removeTaskGroupLocally,
    restoreTaskGroupLocally,
    reorderTaskGroupLocally,
  } = useTaskGroupsStore();

  const initUserWebSocket = () => {
    const channelName = `App.Models.User.${user!.id}`;

    window.Echo.private(channelName).notification((notification: Omit<InboxItem, 'created_at'>) => {
      addNotification(notification);

      showNotification({
        title: notification.title,
        message: notification.subtitle,
        autoClose: 8000,
      });
    });

    return () => window.Echo.leave(channelName);
  };

  const handleCommentCreated = (event: { comment: TaskComment }) => {
    const edit = useTaskDrawerStore.getState().edit;

    if (!edit.opened || Number(event.comment?.task_id) !== Number(edit.task?.id)) {
      return;
    }

    addCommentLocally(event.comment);
  };

  const handleTaskGroupRestored = (event: { taskGroup: TaskGroup; tasks: Task[] }) => {
    if (viewingArchive()) {
      removeTaskGroupLocally(event.taskGroup?.id);
      return;
    }

    restoreTaskGroupLocally(event.taskGroup);
    replaceGroupTasksLocally(event.taskGroup?.id, event.tasks);
  };

  const handleTaskRemoved = (event: { taskId: number }) => {
    removeTaskLocally(event.taskId);

    const edit = useTaskDrawerStore.getState().edit;

    if (edit.opened && Number(edit.task?.id) === Number(event.taskId)) {
      useTaskDrawerStore.getState().closeEditTask();
    }
  };

  const listenToTaskEvents = (channel: ReturnType<typeof window.Echo.private>) => {
    channel
      .listen('Task\\TaskCreated', (event: { task: Task }) => {
        if (!viewingArchive()) addTaskLocally(event.task);
      })
      .listen(
        'Task\\TaskUpdated',
        (event: {
          taskId: number;
          property: keyof Task;
          value: Task[keyof Task];
          relatedData: Partial<Task> | null;
        }) => updateTaskLocally(event.taskId, event.property, event.value, event.relatedData)
      )
      .listen('Task\\TaskRestored', (event: { groupId: number; task: Task }) => {
        if (viewingArchive()) removeTaskLocally(event.task.id);
        else restoreTaskLocally(event.groupId, event.task);
      })
      .listen('Task\\AttachmentsUploaded', (event: { attachments: Attachment[] }) =>
        addAttachmentsLocally(event.attachments)
      )
      .listen('Task\\AttachmentDeleted', (event: { taskId: number; attachmentId: number }) =>
        removeAttachmentLocally(event.taskId, event.attachmentId)
      )
      .listen('Task\\TimeLogCreated', (event: { timeLog: TimeLog }) =>
        addTimeLogLocally(event.timeLog)
      )
      .listen('Task\\TimeLogDeleted', (event: { taskId: number; timeLogId: number }) =>
        removeTimeLogLocally(event.taskId, event.timeLogId)
      )
      .listen('Task\\CommentCreated', handleCommentCreated);
  };

  const initProjectWebSocket = (project: Pick<Project, 'id'>) => {
    const projectChannel = window.Echo.private(`App.Models.Project.${project.id}`);
    const isClient = hasRoles(user, ['client']);

    // Archive events carry only IDs and a bulk archive emits one event per task.
    const refreshArchive = debounce(() => {
      if (viewingArchive()) router.reload({ only: ['taskGroups', 'groupedTasks'] });
    }, 150);
    const handleTaskArchived = (event: { taskId: number }) => {
      if (viewingArchive()) refreshArchive();
      else handleTaskRemoved(event);
    };

    listenToTaskEvents(projectChannel);

    projectChannel
      .listen('Task\\TaskDeleted', handleTaskArchived)
      .listen('Task\\TaskOrderChanged', (event: { groupId: number; taskIds: number[] }) =>
        reorderTaskLocally(event.groupId, event.taskIds)
      )
      .listen(
        'Task\\TaskGroupChanged',
        (event: { fromGroupId: number; toGroupId: number; taskIds: number[]; taskId: number }) =>
          moveTaskLocally(event.fromGroupId, event.toGroupId, event.taskIds, event.taskId)
      )
      .listen('TaskGroup\\TaskGroupCreated', (event: { taskGroup: TaskGroup }) => {
        if (!viewingArchive()) addTaskGroupLocally(event.taskGroup);
      })
      .listen('TaskGroup\\TaskGroupUpdated', (event: { taskGroup: TaskGroup }) =>
        updateTaskGroupLocally(event.taskGroup)
      )
      .listen('TaskGroup\\TaskGroupDeleted', (event: { taskGroupId: number }) => {
        if (viewingArchive()) refreshArchive();
        else removeTaskGroupLocally(event.taskGroupId);
      })
      .listen('TaskGroup\\TaskGroupOrderChanged', (event: { taskGroupIds: number[] }) =>
        reorderTaskGroupLocally(event.taskGroupIds)
      );

    if (isClient) {
      projectChannel.listen(
        'Task\\TaskVisibilityChanged',
        (event: { hidden: boolean; taskId: number; task: Task }) => {
          if (event.hidden) {
            handleTaskRemoved(event);
            return;
          }

          if (!viewingArchive()) addTaskLocally(event.task);
        }
      );
      projectChannel.listen('TaskGroup\\TaskGroupRestored', handleTaskGroupRestored);
    } else {
      const internalChannel = window.Echo.private(`App.Models.Project.${project.id}.internal`);

      if (user!.permissions.includes('view comments')) {
        window.Echo.private(`App.Models.Project.${project.id}.team-comments`).listen(
          'Task\\CommentCreated',
          handleCommentCreated
        );
      }
      listenToTaskEvents(internalChannel);
      internalChannel
        .listen('Task\\TaskDeleted', handleTaskArchived)
        .listen('TaskGroup\\TaskGroupRestored', handleTaskGroupRestored);
    }

    return () => {
      refreshArchive.cancel();
      window.Echo.leave(`App.Models.Project.${project.id}`);

      if (!isClient) {
        window.Echo.leave(`App.Models.Project.${project.id}.internal`);
        window.Echo.leave(`App.Models.Project.${project.id}.team-comments`);
      }
    };
  };

  return { initUserWebSocket, initProjectWebSocket };
}
