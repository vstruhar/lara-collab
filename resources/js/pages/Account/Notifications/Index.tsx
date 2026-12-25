import Card from '@/components/Card';
import CountFilters from '@/components/CountFilters';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import Notification, { MarkAllRead, notificationKind } from '@/components/Notification';
import { useInbox } from '@/hooks/store/useNotificationsStore';
import Layout from '@/layouts/MainLayout';
import { useRemember } from '@inertiajs/react';
import { Button, CloseButton, TextInput, Title } from '@mantine/core';
import { IconAt, IconBell, IconChecks, IconSearch } from '@tabler/icons-react';
import dayjs from 'dayjs';
import classes from './css/Index.module.css';

const filters = { all: 'All', unread: 'Unread', mentions: 'Mentions' };

function DateHeading({ date, count }: { date: string; count: number }) {
  const day = dayjs(date);
  const today = dayjs();
  const heading = day.isSame(today, 'day')
    ? 'Today'
    : day.isSame(today.subtract(1, 'day'), 'day')
      ? 'Yesterday'
      : day.format('dddd');

  return (
    <h2 className={classes.date}>
      {heading}
      <time dateTime={date}>
        {day.format(day.isSame(today, 'year') ? 'MMMM D' : 'MMM D, YYYY')}
      </time>
      <span>
        {count} {count === 1 ? 'notification' : 'notifications'}
      </span>
    </h2>
  );
}

function NotificationsIndex() {
  const inbox = useInbox();
  const [search, setSearch] = useRemember('', 'Notifications.search');
  const [filter, setFilter] = useRemember('all', 'Notifications.filter');
  const query = search.trim().toLowerCase();
  const results = inbox.items.filter(item =>
    [item.title, item.subtitle].some(value => value?.toLowerCase().includes(query))
  );
  const lists: Record<string, typeof results> = {
    all: results,
    unread: results.filter(item => item.unread),
    mentions: results.filter(item => notificationKind(item.type) === 'mention'),
  };
  const days = new Map<string, typeof results>();
  for (const item of lists[filter]) {
    const date = dayjs(item.created_at).format('YYYY-MM-DD');
    if (!days.has(date)) days.set(date, []);
    days.get(date)!.push(item);
  }

  return (
    <div className={classes.page}>
      <div className={classes.heading}>
        <Title>Notifications</Title>
        <TextInput
          className={classes.search}
          placeholder='Search notifications'
          aria-label='Search notifications'
          value={search}
          leftSection={
            <IconSearch
              size={17}
              aria-hidden
            />
          }
          onChange={event => setSearch(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === 'Escape') setSearch('');
          }}
          rightSection={
            search && (
              <CloseButton
                aria-label='Clear search'
                onClick={() => setSearch('')}
              />
            )
          }
        />
        <MarkAllRead inbox={inbox} />
      </div>
      <CountFilters
        label='Filter notifications'
        options={filters}
        counts={{
          all: results.length,
          unread: lists.unread.length,
          mentions: lists.mentions.length,
        }}
        value={filter}
        onChange={setFilter}
      />
      <Card>
        {days.size ? (
          Array.from(days, ([date, items]) => (
            <section
              key={date}
              className={classes.group}
            >
              <DateHeading
                date={date}
                count={items.length}
              />
              <ol className={classes.list}>
                {items.map(item => (
                  <Notification
                    key={item.id}
                    item={item}
                    markAsRead={inbox.markAsRead}
                  />
                ))}
              </ol>
            </section>
          ))
        ) : (
          <div
            className={classes.empty}
            role='status'
          >
            {query ? (
              <EmptyWithIcon
                title='No matching notifications'
                subtitle='Try another name, task or project.'
                icon={IconSearch}
              />
            ) : filter === 'unread' ? (
              <EmptyWithIcon
                title='You’re all caught up'
                subtitle='You have no unread notifications.'
                icon={IconChecks}
              />
            ) : filter === 'mentions' ? (
              <EmptyWithIcon
                title='No mentions yet'
                subtitle='You’ll see mentions from tasks and comments here.'
                icon={IconAt}
              />
            ) : (
              <EmptyWithIcon
                title='No notifications yet'
                subtitle='New tasks, comments and mentions will appear here.'
                icon={IconBell}
              />
            )}
            {(query || filter !== 'all') && (
              <Button
                variant='light'
                onClick={() => {
                  setSearch('');
                  setFilter('all');
                }}
              >
                {query ? 'Clear filters' : 'Show all notifications'}
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

NotificationsIndex.layout = (page: React.ReactNode) => (
  <Layout title='Notifications'>{page}</Layout>
);
export default NotificationsIndex;
