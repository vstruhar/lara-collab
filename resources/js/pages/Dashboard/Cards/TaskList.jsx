import TaskGroupLabel from '@/components/TaskGroupLabel';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { Group, Text, UnstyledButton } from '@mantine/core';
import { IconCalendarExclamation, IconCircleCheck, IconClock } from '@tabler/icons-react';
import classes from '../css/Index.module.css';

export default function TaskList({ tasks, overdue }) {
  const [expanded, setExpanded] = useState(false);
  const limit = 5;
  if (!tasks.length) {
    return (
      <div className={classes.empty}>
        <IconCircleCheck
          size={34}
          stroke={1.5}
        />
        <Text>{overdue ? 'No overdue tasks' : 'No recent assignments'}</Text>
      </div>
    );
  }
  const TimeIcon = overdue ? IconCalendarExclamation : IconClock;
  return (
    <div className={classes.tasks}>
      {(expanded ? tasks : tasks.slice(0, limit)).map(task => {
        const time = overdue ? task.due_on : task.assigned_at;
        return (
          <Link
            key={task.id}
            href={route('projects.tasks.open', [task.project_id, task.id])}
            className={classes.row}
          >
            <div className={classes.details}>
              <Text
                fw={600}
                fz={15}
                lineClamp={2}
              >
                {task.name}
              </Text>
              <Group
                mt={6}
                gap={9}
                wrap='nowrap'
              >
                <TaskGroupLabel>{task.task_group.name}</TaskGroupLabel>
                <Text
                  size='xs'
                  c='dimmed'
                  truncate
                >
                  {task.project.name}
                </Text>
              </Group>
            </div>
            <time
              className={classes.time}
              data-overdue={overdue}
              title={dateTime(time)}
            >
              <TimeIcon size={15} /> {diffForHumans(time)}
            </time>
          </Link>
        );
      })}
      {tasks.length > limit && (
        <UnstyledButton
          className={classes.expand}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? 'Show fewer tasks'
            : `Show ${tasks.length - limit} more ${tasks.length === limit + 1 ? 'task' : 'tasks'}`}
        </UnstyledButton>
      )}
    </div>
  );
}
