import type { Task as TaskRecord } from '@/types';
import FormLink from '@/components/FormLink';
import { Label } from '@/components/Label';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import { date } from '@/utils/datetime';
import { isOverdue } from '@/utils/task';
import { getInitials } from '@/utils/user';
import { Draggable } from '@hello-pangea/dnd';
import { Avatar, Group, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { IconCalendar, IconCircleCheck, IconFlag } from '@tabler/icons-react';
import { useSelection } from '../BulkActions';
import TaskActions from '../TaskActions';
import SubtaskCount from '../../SubtaskCount';
import classes from './css/TaskCard.module.css';

export default function TaskCard({ task, index }: { task: TaskRecord; index: number }) {
  const { openEditTask } = useTaskDrawerStore();
  const selection = useSelection(task);
  const { assigned_to_user: user, priority } = task;
  const due = task.due_on?.slice(0, 10);
  const done = task.completed_at !== null;
  const overdue = due && !done && isOverdue(task);

  return (
    <Draggable
      draggableId={'task-' + task.id}
      index={index}
      isDragDisabled={!can('reorder task')}
    >
      {(provided, snapshot) => (
        <div
          {...provided.draggableProps}
          ref={provided.innerRef}
          className={classes.task}
          data-done={done}
          data-dragging={snapshot.isDragging}
        >
          <div
            {...provided.dragHandleProps}
            className={classes.handle}
          >
            <Group
              gap={10}
              wrap='nowrap'
              className={classes.meta}
            >
              {selection}
              <span className={classes.number}>#{task.number}</span>
              <SubtaskCount items={task.subtasks} />
              {done && (
                <IconCircleCheck
                  size={16}
                  aria-label='Completed'
                />
              )}
              {priority && (
                <Group
                  gap={5}
                  wrap='nowrap'
                  miw={0}
                  title={priority.label + ' priority'}
                >
                  <IconFlag
                    size={15}
                    color={priority.color}
                    aria-label='Priority'
                  />
                  <Text
                    size='xs'
                    fw={600}
                    truncate
                  >
                    {priority.label}
                  </Text>
                </Group>
              )}
              {(can('archive task') || can('create task')) && (
                <TaskActions
                  task={task}
                  className={classes.actions}
                />
              )}
            </Group>

            <UnstyledButton
              className={classes.name}
              onClick={() => openEditTask(task)}
            >
              {task.name}
            </UnstyledButton>

            {task.labels.length > 0 && (
              <Group
                gap={6}
                mt={10}
              >
                {task.labels.map(label => (
                  <div
                    key={label.id}
                    className={classes.label}
                    style={{ '--label-color': label.color }}
                  >
                    <Label
                      name={label.name}
                      color={label.color}
                      size={12}
                    />
                  </div>
                ))}
              </Group>
            )}

            {(user || due) && (
              <Group
                gap={8}
                wrap='nowrap'
                className={classes.footer}
              >
                {user && (
                  <Tooltip
                    label={user.name}
                    openDelay={500}
                    withArrow
                  >
                    <FormLink
                      formRoute='users.edit'
                      params={user.id}
                      className={classes.assignee}
                    >
                      <Avatar
                        src={user.avatar}
                        radius='xl'
                        size={25}
                        color='blue'
                      >
                        {getInitials(user.name)}
                      </Avatar>
                      <Text
                        size='xs'
                        fw={500}
                        truncate
                      >
                        {user.name}
                      </Text>
                    </FormLink>
                  </Tooltip>
                )}
                {due && (
                  <time
                    dateTime={due}
                    className={classes.date}
                    data-overdue={overdue}
                    aria-label={`${overdue ? 'Overdue' : 'Due'} ${date(due)}`}
                  >
                    <IconCalendar
                      size={15}
                      aria-hidden
                    />
                    {date(due)}
                  </time>
                )}
              </Group>
            )}
          </div>
        </div>
      )}
    </Draggable>
  );
}
