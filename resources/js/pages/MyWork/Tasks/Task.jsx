import { Label } from '@/components/Label';
import TaskGroupLabel from '@/components/TaskGroupLabel';
import { date } from '@/utils/datetime';
import { isOverdue } from '@/utils/task';
import { Link } from '@inertiajs/react';
import { Group, Text } from '@mantine/core';
import { IconCalendar } from '@tabler/icons-react';
import classes from './css/Task.module.css';

export default function Task({ task }) {
  return (
    <Link
      className={classes.task}
      href={route('projects.tasks.open', [task.project_id, task.id])}
    >
      <div className={classes.details}>
        <Text
          size='sm'
          fw={600}
        >
          <span>#{task.number}</span> {task.name}
        </Text>
        <Group
          mt={6}
          gap='sm'
        >
          <TaskGroupLabel>{task.task_group.name}</TaskGroupLabel>
          {task.priority && (
            <Label
              name={task.priority.label}
              color={task.priority.color}
            />
          )}
          {task.labels.map(label => (
            <Label
              key={label.id}
              name={label.name}
              color={label.color}
            />
          ))}
        </Group>
      </div>
      {task.due_on && (
        <Group
          gap={5}
          fz='xs'
          fw={500}
          c={isOverdue(task) ? 'var(--danger)' : 'dimmed'}
        >
          <IconCalendar size={15} />
          {isOverdue(task) ? 'Overdue' : 'Due'} {date(task.due_on)}
        </Group>
      )}
    </Link>
  );
}
