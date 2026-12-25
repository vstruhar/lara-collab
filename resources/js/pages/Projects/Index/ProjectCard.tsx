import type { ProjectSummary } from '@/types';
import ProjectFolder from '@/components/ProjectFolder';
import { money } from '@/utils/currency';
import { getInitials } from '@/utils/user';
import { Link } from '@inertiajs/react';
import { Avatar, Progress, Spoiler, Tooltip, Text } from '@mantine/core';
import { IconCircleCheck, IconClockExclamation } from '@tabler/icons-react';
import ToggleFavorite from './FavoriteToggle';
import ProjectCardActions from './ProjectCardActions';
import classes from './css/ProjectCard.module.css';

const colors = ['blue', 'violet', 'cyan', 'indigo', 'teal', 'grape'];
const colorFor = (id: number) => colors[(id - 1) % colors.length];

function Team({ users }: { users: ProjectSummary['users_with_access'] }) {
  const extra = users.slice(4);
  return (
    <Avatar.Group
      className={classes.people}
      spacing={7}
      aria-label='People with access'
    >
      {users.slice(0, 4).map(user => (
        <Tooltip
          key={user.id}
          label={user.name}
          openDelay={300}
        >
          <Avatar
            src={user.avatar}
            alt={user.name}
            aria-label={user.name}
            color={colorFor(user.id)}
            size={31}
            radius='xl'
          >
            {getInitials(user.name)}
          </Avatar>
        </Tooltip>
      ))}
      {extra.length > 0 && (
        <Tooltip
          label={extra.map(user => user.name).join(', ')}
          multiline
          maw={280}
          openDelay={300}
        >
          <Avatar
            size={31}
            radius='xl'
            aria-label={extra.length + ' more people'}
          >
            +{extra.length}
          </Avatar>
        </Tooltip>
      )}
    </Avatar.Group>
  );
}

function Budget({
  used,
  limit,
  currency,
}: {
  used: number;
  limit: number;
  currency?: string | null;
}) {
  const percent = (used / limit) * 100;
  const format = (n: number) =>
    currency === undefined
      ? n.toFixed(2) + ' h'
      : currency
        ? money(n, currency)
        : (n / 100).toFixed(2);
  const warning =
    percent >= 100 ? 'var(--danger)' : percent >= 80 ? 'light-dark(#974800, #ffbb71)' : 'dimmed';
  return (
    <>
      <Text
        size='xs'
        mt={10}
        fw={500}
        c={warning}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {format(used)} of {format(limit)}
        {percent >= 100 ? ' · Limit reached' : percent >= 80 ? ' · Near limit' : ''}
      </Text>
      <Progress
        aria-label={currency === undefined ? 'Hours budget used' : 'Billing budget used'}
        mt={5}
        className={classes.track}
        color={percent >= 100 ? 'red' : percent >= 80 ? 'orange' : 'teal'}
        value={Math.min(100, percent)}
        size={5}
        radius='xl'
      />
    </>
  );
}

export default function ProjectCard({ item, list }: { item: ProjectSummary; list: boolean }) {
  const {
    completed_tasks_count: done,
    overdue_tasks_count: overdue,
    all_tasks_count: total,
  } = item;
  const percent = total ? (done / total) * 100 : 0;
  const complete = total > 0 && done === total;

  return (
    <article
      className={classes.card}
      data-list={list}
    >
      <div className={classes.identity}>
        <ProjectFolder
          id={item.id}
          className={classes.folder}
        />
        <div>
          <h2>
            <Link
              href={route('projects.tasks', item.id)}
              className={classes.link}
            >
              {item.name}
            </Link>
          </h2>
          <div className={classes.client}>{item.client_company?.name}</div>
        </div>
      </div>
      <div className={classes.actions}>
        <ToggleFavorite item={item} />
        <ProjectCardActions item={item} />
      </div>

      {!list && item.description && (
        <Spoiler
          className={classes.description}
          maxHeight={44}
          showLabel='Show more'
          hideLabel='Show less'
        >
          {item.description}
        </Spoiler>
      )}

      <div className={classes.progress}>
        <div className={classes.summary}>
          <span>
            {total ? (
              <>
                <strong>
                  {done} of {total}
                </strong>{' '}
                {list ? 'done' : total === 1 ? 'task complete' : 'tasks complete'}
              </>
            ) : (
              'No tasks yet'
            )}
          </span>
          {total > 0 && <strong>{complete ? 100 : Math.min(99, Math.round(percent))}%</strong>}
        </div>
        <Progress
          value={percent}
          aria-label={'Task completion for ' + item.name}
          color={complete ? 'teal' : 'blue'}
          size={6}
          radius='xl'
          mt={8}
          className={classes.track}
        />
        {item.budget?.hours && (
          <Budget
            used={item.budget.minutes / 60}
            limit={item.budget.hours}
          />
        )}
        {item.budget?.amount && (
          <Budget
            used={item.budget.charges}
            limit={item.budget.amount}
            currency={item.budget.currency}
          />
        )}
      </div>

      <Team users={item.users_with_access} />
      <div className={classes.status}>
        {overdue > 0 ? (
          <span className={classes.overdue}>
            <IconClockExclamation
              size={15}
              aria-hidden
            />
            {overdue} overdue
          </span>
        ) : complete ? (
          <span className={classes.complete}>
            <IconCircleCheck
              size={15}
              aria-hidden
            />
            Completed
          </span>
        ) : total ? (
          <span>{total - done} open</span>
        ) : (
          list && <span>—</span>
        )}
      </div>
    </article>
  );
}
