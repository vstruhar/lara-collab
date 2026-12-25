import type { Board } from '@/types';
import ArchivedFilterButton from '@/components/ArchivedFilterButton';
import ClearFiltersButton from '@/components/ClearFiltersButton';
import SearchInput from '@/components/SearchInput';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useTaskFilters from '@/hooks/useTaskFilters';
import usePreferences from '@/hooks/usePreferences';
import { reloadWithQuery } from '@/utils/route';
import { Link, usePage } from '@inertiajs/react';
import { Button, Text, Title, UnstyledButton } from '@mantine/core';
import { IconFilter, IconLayoutKanban, IconList, IconNote, IconPlus } from '@tabler/icons-react';
import { SelectTasks } from './BulkActions';
import classes from './css/Header.module.css';

export default function Header({ openDrawer }: { openDrawer: () => void }) {
  const { project } = usePage<Board>().props;
  const { tasksView, setTasksView } = usePreferences();
  const { hasFilters, filters, prioritySort } = useTaskFilters();
  const { openCreateTask } = useTaskDrawerStore();
  const count =
    filters.groups.length +
    filters.assignees.length +
    filters.labels.length +
    [filters.not_set, filters.overdue, filters.status, prioritySort].filter(Boolean).length;

  return (
    <div className={classes.header}>
      <div className={classes.heading}>
        <Title>
          {project.name}
          {project.archived_at && (
            <Text
              ml='sm'
              span
              c='var(--danger)'
            >
              (archived)
            </Text>
          )}
        </Title>
        {can('view notes') && (
          <Button
            aria-label='Notes'
            variant='default'
            component={Link}
            href={route('projects.notes', project.id)}
            className={classes.notes}
          >
            <IconNote size={17} />
            <span className={classes.notesLabel}>Notes</span>
          </Button>
        )}
        {can('create task') && (
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => openCreateTask()}
          >
            Add task
          </Button>
        )}
      </div>
      <div className={classes.toolbar}>
        <SearchInput
          placeholder='Search tasks'
          search={search => reloadWithQuery({ search }, true)}
          className={classes.search}
        />
        <Button
          aria-label='Filters'
          variant={count ? 'light' : 'default'}
          onClick={openDrawer}
          leftSection={<IconFilter size={17} />}
          rightSection={count ? <span className={classes.count}>{count}</span> : null}
        >
          Filters
        </Button>
        {(hasFilters || prioritySort) && <ClearFiltersButton />}
        <ArchivedFilterButton />
        <SelectTasks />
        <div
          className={classes.views}
          role='group'
          aria-label='Task view'
        >
          {(
            [
              ['list', 'List', IconList],
              ['kanban', 'Kanban', IconLayoutKanban],
            ] as const
          ).map(([value, label, Icon]) => (
            <UnstyledButton
              key={value}
              aria-label={label + ' view'}
              aria-pressed={tasksView === value}
              title={label + ' view'}
              onClick={() => setTasksView(value)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </UnstyledButton>
          ))}
        </div>
      </div>
    </div>
  );
}
