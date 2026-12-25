import type { useInbox } from '@/hooks/store/useNotificationsStore';
import { dateTime } from '@/utils/datetime';
import { Link } from '@inertiajs/react';
import { ActionIcon, Button, Tooltip, VisuallyHidden } from '@mantine/core';
import {
  IconAt,
  IconBell,
  IconCalendarClock,
  IconCheck,
  IconCheckbox,
  IconChecks,
  IconFolder,
  IconMessageCircle,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useRef } from 'react';
import classes from './css/Notification.module.css';

type Inbox = ReturnType<typeof useInbox>;
const icons = {
  deadline: IconCalendarClock,
  other: IconBell,
  mention: IconAt,
  comment: IconMessageCircle,
  task: IconCheckbox,
};

function shortTime(value: string) {
  const date = dayjs(value);
  const now = dayjs();
  const minutes = now.diff(date, 'minute');
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + 'm ago';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago';
  return date.format(date.isSame(now, 'year') ? 'MMM D' : 'MMM D, YYYY');
}

export function notificationKind(type = '') {
  if (type.endsWith('MentionedUserNotification')) return 'mention';
  if (type.endsWith('CommentCreatedNotification')) return 'comment';
  if (type.endsWith('TaskDeadlineNotification')) return 'deadline';
  if (type.endsWith('TaskCreatedNotification')) return 'task';
  return 'other';
}

export function MarkAllRead({ inbox, compact = false }: { inbox: Inbox; compact?: boolean }) {
  return (
    <Button
      variant={compact ? 'subtle' : 'default'}
      size={compact ? 'xs' : 'sm'}
      leftSection={
        <IconChecks
          size={compact ? 16 : 18}
          aria-hidden
        />
      }
      disabled={!inbox.unreadCount || inbox.busy}
      loading={inbox.markingAll}
      onClick={event => {
        event.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true });
        inbox.markAllAsRead();
      }}
    >
      Mark all as read
    </Button>
  );
}

export default function Notification({
  item,
  markAsRead,
  onOpen,
  compact = false,
}: {
  item: Inbox['items'][number];
  markAsRead: Inbox['markAsRead'];
  onOpen?: () => void;
  compact?: boolean;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const kind = notificationKind(item.type);
  const Icon = icons[kind] || IconBell;
  const project = item.subtitle?.match(/^On "(.+)" project$/)?.[1];
  const mark = () => markAsRead(item.id);

  return (
    <li
      className={classes.row}
      data-unread={item.unread}
      data-compact={compact}
    >
      <Link
        ref={link}
        href={item.link}
        className={classes.link}
        onClick={() => {
          if (item.unread) mark();
          onOpen?.();
        }}
      >
        <span
          className={classes.icon}
          data-kind={kind}
        >
          <Icon
            size={compact ? 18 : 21}
            aria-hidden
          />
        </span>
        <span className={classes.body}>
          <span className={classes.title}>
            {item.unread && <VisuallyHidden>Unread. </VisuallyHidden>}
            {item.title}
          </span>
          <span className={classes.meta}>
            <span className={classes.details}>
              {project && (
                <IconFolder
                  size={15}
                  aria-hidden
                />
              )}
              <span>{project || item.subtitle}</span>
            </span>
            <time
              dateTime={item.created_at}
              title={dateTime(item.created_at)}
            >
              {compact ? shortTime(item.created_at) : dayjs(item.created_at).format('HH:mm')}
            </time>
          </span>
        </span>
      </Link>
      {item.unread && (
        <Tooltip
          label='Mark as read'
          openDelay={300}
          position='left'
        >
          <ActionIcon
            className={classes.read}
            aria-label={'Mark as read, ' + item.title}
            variant='subtle'
            size='lg'
            radius='xl'
            loading={item.pending}
            aria-disabled={item.pending || item.markingAll}
            onClick={() => {
              link.current?.focus({ preventScroll: true });
              mark();
            }}
          >
            <IconCheck
              size={17}
              aria-hidden
            />
          </ActionIcon>
        </Tooltip>
      )}
    </li>
  );
}
