import ArchivedFilterButton from '@/components/ArchivedFilterButton';
import ClearFiltersButton from '@/components/ClearFiltersButton';
import SearchInput from '@/components/SearchInput';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useTaskFilters from '@/hooks/useTaskFilters';
import usePreferences from '@/hooks/usePreferences';
import { reloadWithQuery } from '@/utils/route';
import { Link, usePage } from '@inertiajs/react';
import { ActionIcon, Button, Group, Text, Title, Tooltip } from '@mantine/core';
import {
  IconFilter,
  IconLayoutKanban,
  IconLayoutList,
  IconNote,
  IconPlus,
} from '@tabler/icons-react';

export default function Header({ drawerFilters, openDrawer }) {
  const { project } = usePage().props;
  const { tasksView, setTasksView } = usePreferences();
  const { hasFilters, prioritySort } = useTaskFilters();
  const { openCreateTask } = useTaskDrawerStore();
  const usingFilters = hasFilters || prioritySort !== null;

  return (
    <>
      <Group
        justify='space-between'
        mb='lg'
        gap='sm'
      >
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
        {can('create task') && (
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => openCreateTask()}
          >
            Add task
          </Button>
        )}
      </Group>
      <Group gap={8}>
        <SearchInput
          placeholder='Search tasks'
          search={search => reloadWithQuery({ search }, true)}
          style={{ flex: '1 1 150px', maxWidth: '280px', minWidth: 0 }}
        />
        {drawerFilters && (
          <Tooltip label='Filters'>
            <ActionIcon
              aria-label='Filters'
              variant={usingFilters ? 'light' : 'default'}
              size='lg'
              onClick={openDrawer}
            >
              <IconFilter size={18} />
            </ActionIcon>
          </Tooltip>
        )}
        {usingFilters && <ClearFiltersButton />}
        {can('view notes') && (
          <Tooltip label='Notes'>
            <ActionIcon
              aria-label='Notes'
              variant='default'
              size='lg'
              component={Link}
              href={route('projects.notes', project.id)}
            >
              <IconNote size={18} />
            </ActionIcon>
          </Tooltip>
        )}
        <ArchivedFilterButton />
        <ActionIcon.Group>
          {[
            ['list', 'List', IconLayoutList],
            ['kanban', 'Kanban', IconLayoutKanban],
          ].map(([value, label, Icon]) => (
            <Tooltip
              key={value}
              label={label + ' view'}
            >
              <ActionIcon
                aria-label={label + ' view'}
                aria-pressed={tasksView === value}
                size='lg'
                variant={tasksView === value ? 'filled' : 'default'}
                onClick={() => setTasksView(value)}
              >
                <Icon
                  size={19}
                  stroke={2}
                />
              </ActionIcon>
            </Tooltip>
          ))}
        </ActionIcon.Group>
      </Group>
    </>
  );
}
