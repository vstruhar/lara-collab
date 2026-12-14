import { Label } from '@/components/Label';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import { isOverdue } from '@/utils/task';
import { getInitials } from '@/utils/user';
import { Draggable } from '@hello-pangea/dnd';
import { Link } from '@inertiajs/react';
import { Avatar, Group, Text, Tooltip, UnstyledButton, rem } from '@mantine/core';
import TaskActions from '../TaskActions';
import classes from './css/TaskCard.module.css';

export default function TaskCard({ task, index }) {
  const { openEditTask } = useTaskDrawerStore();

  return (
    <Draggable
      draggableId={'task-' + task.id}
      index={index}
      isDragDisabled={!can('reorder task')}
    >
      {provided => (
        <div
          {...provided.draggableProps}
          ref={provided.innerRef}
          className={`${classes.task} ${task.completed_at !== null && classes.completed}`}
        >
          {task.priority && (
            <Tooltip
              label={task.priority.label + ' priority'}
              withArrow
              openDelay={300}
            >
              <div
                className={classes.priorityIndicator}
                style={{ backgroundColor: task.priority.color }}
              />
            </Tooltip>
          )}
          <div {...(can('reorder task') && provided.dragHandleProps)}>
            <Group
              wrap='nowrap'
              justify='start'
              align='start'
              gap='xs'
            >
              <Text
                className={classes.name}
                size='sm'
                component={UnstyledButton}
                fw={500}
                c={isOverdue(task) && task.completed_at === null ? 'var(--danger)' : ''}
                onClick={() => openEditTask(task)}
              >
                #{task.number + ': ' + task.name}
              </Text>
            </Group>

            <Group
              wrap='nowrap'
              justify='space-between'
            >
              <Group
                wrap='wrap'
                style={{ rowGap: rem(3), columnGap: rem(12) }}
                mt={5}
              >
                {task.labels.map(label => (
                  <Label
                    key={label.id}
                    name={label.name}
                    color={label.color}
                    size={11}
                  />
                ))}
              </Group>

              {task.assigned_to_user && (
                <Tooltip
                  label={task.assigned_to_user.name}
                  openDelay={1000}
                  withArrow
                >
                  <Link
                    href={route('users.edit', task.assigned_to_user.id)}
                    style={{ textDecoration: 'none' }}
                  >
                    <Avatar
                      src={task.assigned_to_user.avatar}
                      radius='xl'
                      size={26}
                      color='blue'
                    >
                      {getInitials(task.assigned_to_user.name)}
                    </Avatar>
                  </Link>
                </Tooltip>
              )}

              {(can('archive task') || can('restore task')) && (
                <TaskActions
                  task={task}
                  className={classes.actions}
                />
              )}
            </Group>
          </div>
        </div>
      )}
    </Draggable>
  );
}
