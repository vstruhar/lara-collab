import type { ActivityEntry } from './activity';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { getInitials } from '@/utils/user';
import { Link } from '@inertiajs/react';
import { Avatar, Tooltip } from '@mantine/core';
import {
  IconArchive,
  IconArchiveOff,
  IconArrowBackUp,
  IconCalendar,
  IconCheck,
  IconClock,
  IconEdit,
  IconFolder,
  IconMessage,
  IconPaperclip,
  IconPlus,
  IconUserMinus,
  IconUserPlus,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import classes from './css/Index.module.css';

const colors = ['blue', 'violet', 'cyan', 'indigo', 'teal', 'grape'];

function eventIcon({ type, title }: ActivityEntry): [TablerIcon, string] {
  if (type === 'comments') return [IconMessage, 'comment'];
  if (title.endsWith('unarchived')) return [IconArchiveOff, 'change'];
  if (title.endsWith('archived')) return [IconArchive, 'change'];
  if (type === 'projects') return [IconFolder, 'new'];
  if (title.startsWith('Due date')) return [IconCalendar, 'date'];
  if (title.startsWith('Attachment')) return [IconPaperclip, 'comment'];
  switch (title) {
    case 'New task':
      return [IconPlus, 'new'];
    case 'Assigned user to task':
      return [IconUserPlus, 'new'];
    case 'Assigned user was removed':
      return [IconUserMinus, 'change'];
    case 'Task was completed':
      return [IconCheck, 'complete'];
    case 'Task was set to uncompleted':
      return [IconArrowBackUp, 'change'];
    case 'Estimation was set':
      return [IconClock, 'date'];
    default:
      return [IconEdit, 'change'];
  }
}

export default function ActivityItem({ entry }: { entry: ActivityEntry }) {
  const { user, task, project, description, comment, created_at: created } = entry;
  const [Icon, tone] = eventIcon(entry);
  const projectUrl = project && can('view tasks') && route('projects.tasks', project.id);
  const taskUrl = projectUrl && task && route('projects.tasks.open', [project.id, task.id]);
  const url = entry.type === 'projects' ? projectUrl : taskUrl;
  const subject = description?.subject ?? entry.title;
  const projectName = project && (
    <>
      <IconFolder
        size={15}
        aria-hidden
      />
      {project.name}
    </>
  );

  return (
    <li className={classes.event}>
      <div
        className={classes.person}
        aria-hidden
      >
        <Avatar
          src={user?.avatar}
          color={user ? colors[(user.id - 1) % colors.length] : 'gray'}
          radius='xl'
          size={36}
        >
          {user && getInitials(user.name)}
        </Avatar>
        <span
          className={classes.badge}
          data-tone={tone}
        >
          <Icon size={14} />
        </span>
      </div>
      <div className={classes.body}>
        <div className={classes.message}>
          {description && (
            <>
              <strong>{user?.name}</strong> {description.action}{' '}
            </>
          )}
          {url ? (
            <Link
              href={url}
              className={classes.subject}
            >
              {subject}
            </Link>
          ) : (
            <strong>{subject}</strong>
          )}
          {description?.detail && <> {description.detail}</>}
          {!description && <div>{entry.subtitle}</div>}
        </div>
        {comment && <blockquote className={classes.comment}>{comment}</blockquote>}
        {project && entry.type !== 'projects' && (
          <div className={classes.context}>
            {projectUrl ? <Link href={projectUrl}>{projectName}</Link> : <span>{projectName}</span>}
            {task && <span className={classes.number}>#{task.number}</span>}
          </div>
        )}
        <Tooltip
          label={dateTime(created) + ' · ' + diffForHumans(created)}
          openDelay={300}
        >
          <time
            dateTime={created}
            className={classes.time}
          >
            {dayjs(created).format('HH:mm')}
          </time>
        </Tooltip>
      </div>
    </li>
  );
}
