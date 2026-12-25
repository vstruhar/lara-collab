import EmptyWithIcon from '@/components/EmptyWithIcon';
import Notification, { MarkAllRead } from '@/components/Notification';
import { useInbox } from '@/hooks/store/useNotificationsStore';
import { Link } from '@inertiajs/react';
import { ActionIcon, Indicator, Popover } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowRight, IconBell, IconBellFilled } from '@tabler/icons-react';
import classes from './css/Notifications.module.css';

export default function Notifications() {
  const inbox = useInbox();
  const [opened, { toggle, close }] = useDisclosure();
  const Bell = opened ? IconBellFilled : IconBell;
  const { unreadCount } = inbox;

  return (
    <Popover
      opened={opened}
      onDismiss={close}
      position='bottom-end'
      offset={12}
      withinPortal
      trapFocus
      returnFocus
      width='min(414px, calc(100vw - 24px))'
      transitionProps={{ duration: 120, transition: 'pop-top-right' }}
    >
      <Indicator
        color='red'
        disabled={!unreadCount}
        label={unreadCount > 99 ? '99+' : unreadCount}
        offset={4}
        size={17}
        classNames={{ indicator: classes.badge }}
      >
        <Popover.Target>
          <ActionIcon
            aria-label={`Notifications, ${unreadCount} unread`}
            size='lg'
            variant='subtle'
            color='gray'
            className={classes.bell}
            onClick={toggle}
          >
            <Bell
              size={20}
              aria-hidden
            />
          </ActionIcon>
        </Popover.Target>
      </Indicator>

      <Popover.Dropdown
        className={classes.popup}
        p={0}
      >
        <div className={classes.heading}>
          <h2
            data-autofocus
            tabIndex={-1}
          >
            Notifications
          </h2>
          {unreadCount > 0 && (
            <MarkAllRead
              inbox={inbox}
              compact
            />
          )}
        </div>
        <ol className={classes.list}>
          {inbox.items.length ? (
            inbox.items.slice(0, 6).map(item => (
              <Notification
                key={item.id}
                item={item}
                markAsRead={inbox.markAsRead}
                compact
                onOpen={close}
              />
            ))
          ) : (
            <li className={classes.empty}>
              <EmptyWithIcon
                title='No notifications yet'
                subtitle='New tasks, comments and mentions will appear here.'
                icon={IconBell}
                titleFontSize={16}
                subtitleFontSize={13}
                iconSize={32}
              />
            </li>
          )}
        </ol>
        <Link
          className={classes.footer}
          href={route('notifications')}
          onClick={close}
        >
          View all notifications
          <IconArrowRight
            size={16}
            aria-hidden
          />
        </Link>
      </Popover.Dropdown>
    </Popover>
  );
}
