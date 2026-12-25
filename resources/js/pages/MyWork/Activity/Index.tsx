import type { Activity, ActivityEntry } from './activity';
import type { Option } from '@/types';
import CountFilters from '@/components/CountFilters';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import Layout from '@/layouts/MainLayout';
import { router, usePage, useRemember } from '@inertiajs/react';
import {
  Button,
  CloseButton,
  Loader,
  Select,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconActivity, IconChevronDown, IconFolder, IconSearch } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import { activityFilters, filterActivity } from './activity';
import ActivityItem from './ActivityItem';
import classes from './css/Index.module.css';

function ActivityDay({ date, entries }: { date: string; entries: ActivityEntry[] }) {
  const [collapsed, setCollapsed] = useState(false);
  const day = dayjs(date);
  const today = dayjs();
  const heading = day.isSame(today, 'day')
    ? 'Today'
    : day.isSame(today.subtract(1, 'day'), 'day')
      ? 'Yesterday'
      : day.format('dddd');
  const id = 'activity-' + date;
  return (
    <section aria-labelledby={id + '-title'}>
      <h2
        id={id + '-title'}
        className={classes.day}
      >
        <UnstyledButton
          className={classes.toggle}
          aria-expanded={!collapsed}
          aria-controls={id}
          onClick={() => setCollapsed(!collapsed)}
        >
          <IconChevronDown
            size={16}
            aria-hidden
          />
          {heading}
          <time dateTime={date}>
            {day.format(day.isSame(today, 'year') ? 'MMMM D' : 'MMM D, YYYY')}
          </time>
          <span className={classes.total}>
            {entries.length} {entries.length === 1 ? 'update' : 'updates'}
          </span>
        </UnstyledButton>
      </h2>
      <ol
        id={id}
        hidden={collapsed}
        className={classes.entries}
      >
        {entries.map(entry => (
          <ActivityItem
            key={entry.id}
            entry={entry}
          />
        ))}
      </ol>
    </section>
  );
}

function ActivityIndex() {
  const { activities, dropdowns } = usePage<{
    activities: Activity[];
    dropdowns: { projects: Option[] };
  }>().props;
  const [search, setSearch] = useRemember('', 'Activity.search');
  const [filter, setFilter] = useRemember('all', 'Activity.filter');
  const [pending, setPending] = useState<string | null>(null);
  const project = route().params.project || '0';
  const { days, counts } = filterActivity(activities, search, filter);
  const filtered = filter !== 'all' || Boolean(search.trim());

  function changeProject(value: string | null) {
    if (!value || value === project) return;
    setPending(value);
    router.get(route('my-work.activity.index'), value === '0' ? {} : { project: value }, {
      preserveState: true,
      replace: true,
      onFinish: () => setPending(null),
    });
  }

  function reset() {
    setSearch('');
    setFilter('all');
    if (!activities.length) changeProject('0');
  }

  return (
    <div className={classes.page}>
      <div className={classes.heading}>
        <Title>Project activity</Title>
        <div className={classes.tools}>
          <TextInput
            className={classes.search}
            placeholder='Search activity'
            aria-label='Search activity'
            value={search}
            leftSection={<IconSearch size={17} />}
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
          <Select
            aria-label='Filter by project'
            className={classes.project}
            classNames={{ dropdown: classes.dropdown }}
            maxDropdownHeight={300}
            allowDeselect={false}
            searchable
            onFocus={event => event.currentTarget.select()}
            nothingFoundMessage='No projects found'
            placeholder='All projects'
            leftSection={<IconFolder size={17} />}
            rightSection={
              pending ? (
                <Loader
                  size={15}
                  aria-label='Loading activity'
                />
              ) : (
                <IconChevronDown size={15} />
              )
            }
            data={dropdowns.projects}
            value={pending ?? project}
            disabled={Boolean(pending)}
            onChange={changeProject}
          />
        </div>
      </div>
      <CountFilters
        label='Filter activity by type'
        options={activityFilters}
        counts={counts}
        value={filter}
        onChange={setFilter}
      />
      <div
        className={classes.feed}
        aria-busy={Boolean(pending)}
      >
        {days.size ? (
          Array.from(days, ([date, entries]) => (
            <ActivityDay
              date={date}
              entries={entries}
              key={[date, project, filter, search].join(':')}
            />
          ))
        ) : (
          <div
            className={classes.empty}
            role='status'
          >
            <EmptyWithIcon
              title={filtered ? 'No matching activity' : 'No activity yet'}
              subtitle={
                filtered
                  ? 'Try another search or activity type.'
                  : project !== '0'
                    ? 'This project has no recent updates.'
                    : 'Updates from your projects will appear here.'
              }
              icon={filtered ? IconSearch : IconActivity}
            />
            {(filtered || project !== '0') && (
              <Button
                variant='light'
                onClick={reset}
                disabled={Boolean(pending)}
              >
                {activities.length || project === '0' ? 'Clear filters' : 'Show all projects'}
              </Button>
            )}
          </div>
        )}
      </div>
      {activities.length === 100 && (
        <p className={classes.limit}>
          This feed includes the latest 100 updates for{' '}
          {project === '0' ? 'all projects' : 'this project'}.
        </p>
      )}
    </div>
  );
}

ActivityIndex.layout = (page: React.ReactNode) => <Layout title='Activity'>{page}</Layout>;
export default ActivityIndex;
