import type { Task as TaskRecord, Person } from '@/types';
import FormLink from '@/components/FormLink';
import { Label } from '@/components/Label';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useTasksStore from '@/hooks/store/useTasksStore';
import { date } from '@/utils/datetime';
import { getInitials } from '@/utils/user';
import { Draggable } from '@hello-pangea/dnd';
import { Avatar, Checkbox, Tooltip, UnstyledButton } from '@mantine/core';
import { IconCalendar, IconFlagFilled, IconGripVertical } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useSelection } from '../BulkActions';
import TaskActions from '../TaskActions';
import SubtaskCount from '../../SubtaskCount';
import classes from '../css/TaskList.module.css';

function Assignee({ user }: { user: Person | null }) {
  if (!user) return <span className={classes.missing}>Unassigned</span>;
  const editable = can('edit user');
  const wrapperProps = { className: classes.user, 'aria-label': user.name };
  const content = (
    <>
      <Avatar
        size={26}
        radius='xl'
        color='blue'
        src={user.avatar}
      >
        {getInitials(user.name)}
      </Avatar>
      <span>{user.name}</span>
    </>
  );
  return (
    <Tooltip
      label={user.name}
      openDelay={450}
    >
      {editable ? (
        <FormLink
          {...wrapperProps}
          formRoute='users.edit'
          params={user.id}
        >
          {content}
        </FormLink>
      ) : (
        <span {...wrapperProps}>{content}</span>
      )}
    </Tooltip>
  );
}

export default function TaskRow({ task, index }: { task: TaskRecord; index: number }) {
  const complete = useTasksStore(state => state.complete);
  const openEditTask = useTaskDrawerStore(state => state.openEditTask);
  const selection = useSelection(task, classes.check);
  const { assigned_to_user: user, priority } = task;
  const due = task.due_on?.slice(0, 10);
  const done = task.completed_at !== null;
  const canMove = can('reorder task');
  const today = dayjs();
  const deadline = due && dayjs(due);
  const overdue = !!deadline && !done && deadline.isBefore(today, 'day');

  return (
    <Draggable
      draggableId={'task-' + task.id}
      index={index}
      isDragDisabled={!canMove}
    >
      {(provided, snapshot) => (
        <div
          {...provided.draggableProps}
          ref={provided.innerRef}
          className={classes.row}
          data-done={done}
          data-dragging={snapshot.isDragging}
        >
          {canMove && (
            <div
              {...provided.dragHandleProps}
              aria-label={`Move task #${task.number}`}
              className={classes.handle}
            >
              <IconGripVertical size={17} />
            </div>
          )}
          {selection ?? (
            <Checkbox
              className={classes.check}
              size='sm'
              radius='xl'
              color='green'
              checked={done}
              disabled={!can('complete task')}
              aria-label={`Complete ${task.name}`}
              onChange={event => complete(task, event.currentTarget.checked)}
            />
          )}
          <div className={classes.content}>
            <UnstyledButton
              className={classes.open}
              onClick={() => openEditTask(task)}
            >
              <span className={classes.number}>#{task.number}</span>
              <span className={classes.name}>{task.name}</span>
              <SubtaskCount items={task.subtasks} />
            </UnstyledButton>
            {!!task.labels.length && (
              <div className={classes.labels}>
                {task.labels.map(label => (
                  <div
                    className={classes.label}
                    key={label.id}
                    style={{ '--label-color': label.color }}
                  >
                    <Label
                      name={label.name}
                      color={label.color}
                      size={12}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className={classes.details}>
            <div
              className={classes.priority}
              data-empty={!priority}
            >
              {priority ? (
                <span
                  title={priority.label + ' priority'}
                  className={classes.flag}
                >
                  <IconFlagFilled
                    size={16}
                    color={priority.color}
                    aria-label='Priority'
                  />
                  <span>{priority.label}</span>
                </span>
              ) : (
                <span
                  className={classes.missing}
                  aria-label='No priority'
                >
                  —
                </span>
              )}
            </div>
            <div
              className={classes.due}
              data-empty={!due}
            >
              {deadline ? (
                <time
                  dateTime={due}
                  data-overdue={overdue}
                  aria-label={`${overdue ? 'Overdue' : 'Due'} ${date(due)}`}
                >
                  <IconCalendar
                    size={16}
                    aria-hidden
                  />
                  {deadline.isSame(today, 'day')
                    ? 'Today'
                    : deadline.format(deadline.year() === today.year() ? 'MMM D' : 'MMM D, YYYY')}
                </time>
              ) : (
                <span
                  className={classes.missing}
                  aria-label='No due date'
                >
                  —
                </span>
              )}
            </div>
            <div
              className={classes.assignee}
              data-empty={!user}
            >
              <Assignee user={user} />
            </div>
          </div>
          {(can('archive task') || can('create task')) && (
            <TaskActions
              task={task}
              className={classes.actions}
            />
          )}
        </div>
      )}
    </Draggable>
  );
}
