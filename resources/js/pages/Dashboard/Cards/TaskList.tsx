import type { Assignment as AssignedTask } from '../../MyWork/Tasks/assignments';
import CountFilters from '@/components/CountFilters';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { Link } from '@inertiajs/react';
import { IconCircleCheck, IconClock, IconFlag, IconFolder } from '@tabler/icons-react';
import { CompleteTask, DueDate } from '../../MyWork/Tasks/Task';
import PreviewList from './PreviewList';
import classes from '../css/Index.module.css';

const options = { all: 'All tasks', overdue: 'Overdue', today: 'Today', recent: 'Recent' };
const empty: Record<string, string> = {
  all: 'No open tasks assigned to you',
  overdue: 'No overdue tasks',
  today: 'No tasks due today',
  recent: 'No recent assignments',
};

function Assignment({
  task,
  today,
  recent,
}: {
  task: AssignedTask;
  today: string;
  recent: boolean;
}) {
  const Wrapper = can('view tasks') ? Link : 'div';
  return (
    <div className={classes.row}>
      {can('complete task') && (
        <CompleteTask
          task={task}
          className={classes.check}
        />
      )}
      <Wrapper
        className={classes.task}
        href={
          can('view tasks') ? route('projects.tasks.open', [task.project_id, task.id]) : undefined
        }
      >
        <div className={classes.details}>
          <div className={classes.name}>{task.subtask?.name ?? task.name}</div>
          <div className={classes.meta}>
            <span className={classes.projectName}>
              <IconFolder
                size={15}
                aria-hidden
              />
              {task.project?.name}
            </span>
            <span>
              #{task.number}
              {task.subtask && ' · Subtask of ' + task.name}
            </span>
            {task.task_group && <span className={classes.group}>{task.task_group.name}</span>}
            {task.priority && (
              <span>
                <IconFlag
                  size={14}
                  style={{ color: task.priority.color }}
                  aria-hidden
                />
                {task.priority.label}
              </span>
            )}
          </div>
        </div>
        <div className={classes.date}>
          {recent ? (
            <time
              dateTime={task.assigned_at}
              title={'Assigned ' + dateTime(task.assigned_at)}
            >
              <IconClock
                size={15}
                aria-hidden
              />
              {diffForHumans(task.assigned_at)}
            </time>
          ) : (
            <DueDate
              due={task.due_on}
              today={today}
            />
          )}
        </div>
      </Wrapper>
    </div>
  );
}

export default function TaskList({
  groups,
  filter,
  onChange,
  today,
}: {
  groups: Record<string, AssignedTask[]>;
  filter: string;
  onChange: (key: string) => void;
  today: string;
}) {
  const tasks = groups[filter];
  const counts = Object.fromEntries(
    Object.entries(groups).map(([key, items]) => [key, items.length])
  );
  return (
    <div className={classes.tasks}>
      <div className={classes.filters}>
        <CountFilters
          label='Filter my tasks'
          options={options}
          counts={counts}
          value={filter}
          onChange={onChange}
          alertKey='overdue'
        />
      </div>
      {filter === 'recent' && tasks.length > 0 && (
        <div className={classes.recent}>Most recent assignments</div>
      )}
      {tasks.length ? (
        <PreviewList
          key={filter}
          items={tasks}
          label='tasks'
          limit={6}
        >
          {task => (
            <Assignment
              key={task.subtask ? 'step-' + task.subtask.id : task.id}
              task={task}
              today={today}
              recent={filter === 'recent'}
            />
          )}
        </PreviewList>
      ) : (
        <div
          className={classes.empty}
          role='status'
        >
          <IconCircleCheck aria-hidden />
          {empty[filter]}
        </div>
      )}
    </div>
  );
}
