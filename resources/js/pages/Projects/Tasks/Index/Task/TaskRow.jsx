import { Label } from '@/components/Label';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useTasksStore from '@/hooks/store/useTasksStore';
import { isOverdue } from '@/utils/task';
import { getInitials } from '@/utils/user';
import { Draggable } from '@hello-pangea/dnd';
import { Link } from '@inertiajs/react';
import { Avatar, Checkbox, Group, Tooltip, UnstyledButton } from '@mantine/core';
import { IconGripVertical } from '@tabler/icons-react';
import TaskActions from '../TaskActions';
import classes from './css/TaskRow.module.css';

export default function TaskRow({ task, index }) {
  const { complete } = useTasksStore();
  const { openEditTask } = useTaskDrawerStore();
  const user = task.assigned_to_user;
  const done = task.completed_at !== null;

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
          className={classes.task}
          data-done={done}
        >
          {task.priority && (
            <Tooltip
              label={task.priority.label + ' priority'}
              withArrow
            >
              <div
                className={classes.priorityIndicator}
                style={{ backgroundColor: task.priority.color }}
              />
            </Tooltip>
          )}
          {can('reorder task') && (
            <div
              {...provided.dragHandleProps}
              className={classes.dragHandle}
            >
              <IconGripVertical
                size={18}
                stroke={1.5}
              />
            </div>
          )}
          <Checkbox
            size='sm'
            radius='xl'
            color='green'
            checked={done}
            disabled={!can('complete task')}
            aria-label={`Complete ${task.name}`}
            onChange={e => complete(task, e.currentTarget.checked)}
          />
          <div className={classes.content}>
            <UnstyledButton
              className={classes.name}
              c={isOverdue(task) && !done ? 'var(--danger)' : undefined}
              onClick={() => openEditTask(task)}
            >
              <span>#{task.number}</span> {task.name}
            </UnstyledButton>
            {task.labels.length > 0 && (
              <Group gap={8}>
                {task.labels.map(label => (
                  <Label
                    key={label.id}
                    name={label.name}
                    color={label.color}
                  />
                ))}
              </Group>
            )}
          </div>
          {user && (
            <Tooltip
              label={user.name}
              withArrow
            >
              <Avatar
                component={Link}
                href={route('users.edit', user.id)}
                aria-label={user.name}
                size={27}
                radius='xl'
                src={user.avatar}
                color='blue'
              >
                {getInitials(user.name)}
              </Avatar>
            </Tooltip>
          )}
          {(can('archive task') || can('restore task')) && <TaskActions task={task} />}
        </div>
      )}
    </Draggable>
  );
}
