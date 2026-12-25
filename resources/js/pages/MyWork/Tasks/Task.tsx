import type { Assignment } from './assignments';
import { Label } from '@/components/Label';
import { Link, router } from '@inertiajs/react';
import { Button, Checkbox } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconCalendar,
  IconCalendarExclamation,
  IconChevronRight,
  IconFlag,
} from '@tabler/icons-react';
import axios from 'axios';
import dayjs from 'dayjs';
import { create } from 'zustand';
import { duePeriod } from './assignments';
import classes from './css/Task.module.css';

const useCompleting = create<string[]>(() => []);
const assignmentId = (task: Assignment) =>
  task.subtask ? 'my-step-' + task.subtask.id : 'my-task-' + task.id;

export function useOpenAssignments() {
  const pending = useCompleting();
  return (task: Assignment) => !pending.includes(assignmentId(task));
}

async function saveCompletion(task: Assignment, completed: boolean) {
  const id = assignmentId(task);
  if (completed) useCompleting.setState(current => [...current, id], true);
  const onFinish = () => useCompleting.setState(current => current.filter(key => key !== id), true);
  notifications.hide(id);
  try {
    if (task.subtask) {
      await axios.patch(
        route('projects.tasks.subtasks.update', [task.project_id, task.id, task.subtask.id]),
        { completed }
      );
    } else {
      await axios.post(route('projects.tasks.complete', [task.project_id, task.id]), { completed });
    }
  } catch {
    onFinish();
    notifications.show({
      id,
      closeButtonProps: { 'aria-label': 'Dismiss error' },
      color: 'red',
      message: completed
        ? 'Could not complete task. Please try again.'
        : 'Could not reopen task. Please try again.',
    });
    return;
  }

  if (route().current('dashboard')) {
    router.reload({
      only: ['projects', 'overdueTasks', 'remainingTasks', 'recentlyAssignedTasks'],
      onFinish,
    });
  } else if (route().current('my-work.tasks.index')) {
    router.reload({ only: ['projects'], onFinish });
  } else {
    onFinish();
  }
  if (completed) {
    notifications.show({
      id,
      closeButtonProps: { 'aria-label': 'Dismiss task confirmation' },
      color: 'teal',
      title: task.subtask ? 'Subtask completed' : 'Task completed',
      autoClose: 7000,
      message: (
        <div className={classes.confirmation}>
          <span>{task.subtask?.name ?? task.name}</span>
          <Button
            variant='subtle'
            size='compact-sm'
            onClick={() => saveCompletion(task, false)}
          >
            Undo
          </Button>
        </div>
      ),
    });
  }
}

export function CompleteTask({
  task,
  className = classes.check,
}: {
  task: Assignment;
  className?: string;
}) {
  return (
    <div className={className}>
      <Checkbox
        radius='xl'
        color='green'
        aria-label={'Complete ' + (task.subtask?.name ?? task.name)}
        checked={false}
        onChange={() => saveCompletion(task, true)}
      />
    </div>
  );
}

export function DueDate({ due, today }: { due: string | null; today: string }) {
  if (!due) return <span className={classes.missing}>No date</span>;
  const period = duePeriod(due, today);
  const day = due.slice(0, 10);
  const date = dayjs(day);
  const Icon = period === 'overdue' ? IconCalendarExclamation : IconCalendar;
  const label =
    period === 'today'
      ? 'Today'
      : day === dayjs(today).add(1, 'day').format('YYYY-MM-DD')
        ? 'Tomorrow'
        : date.format(day.slice(0, 4) === today.slice(0, 4) ? 'MMM D' : 'MMM D, YYYY');
  const fullDate = date.format('MMMM D, YYYY');

  return (
    <time
      className={classes.date}
      dateTime={day}
      data-period={period}
      title={fullDate}
      aria-label={(period === 'overdue' ? 'Overdue ' : 'Due ') + fullDate}
    >
      <Icon
        size={16}
        aria-hidden
      />
      {label}
    </time>
  );
}

export default function Task({ task, today }: { task: Assignment; today: string }) {
  return (
    <div className={classes.row}>
      {can('complete task') && <CompleteTask task={task} />}
      <Link
        className={classes.task}
        href={route('projects.tasks.open', [task.project_id, task.id])}
      >
        <div className={classes.details}>
          <span className={classes.number}>#{task.number}</span>
          {task.subtask?.name ?? task.name}
          {task.subtask && <div className={classes.number}>Subtask of {task.name}</div>}
          {!!task.labels.length && (
            <div className={classes.labels}>
              {task.labels.map(label => (
                <div
                  key={label.id}
                  className={classes.label}
                  style={{ '--label': label.color }}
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
        <div className={classes.metadata}>
          {task.task_group ? (
            <span className={classes.group}>{task.task_group.name}</span>
          ) : (
            <span className={classes.missing}>No group</span>
          )}
          {task.priority ? (
            <span className={classes.priority}>
              <IconFlag
                size={16}
                style={{ color: task.priority.color }}
                aria-hidden
              />
              {task.priority.label}
            </span>
          ) : (
            <span className={classes.missing}>No priority</span>
          )}
          <DueDate
            due={task.due_on}
            today={today}
          />
        </div>
        <IconChevronRight
          className={classes.arrow}
          size={16}
          aria-hidden
        />
      </Link>
    </div>
  );
}
