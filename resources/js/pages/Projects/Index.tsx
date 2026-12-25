import type { ProjectSummary } from '@/types';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import FormLink from '@/components/FormLink';
import SearchInput from '@/components/SearchInput';
import useAuthorization from '@/hooks/useAuthorization';
import Layout from '@/layouts/MainLayout';
import { reloadWithQuery, reloadWithoutQueryParams } from '@/utils/route';
import { usePage, useRemember } from '@inertiajs/react';
import { Button, Title, UnstyledButton } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import {
  IconArchive,
  IconArchiveOff,
  IconCircleCheck,
  IconClockExclamation,
  IconFolder,
  IconLayoutGrid,
  IconList,
  IconPlus,
  IconSearch,
  IconStar,
} from '@tabler/icons-react';
import ProjectCard from './Index/ProjectCard';
import classes from './Index/css/Index.module.css';

const filters = {
  all: { label: 'All projects' },
  favorites: {
    label: 'Favorites',
    icon: IconStar,
    title: 'No favorites yet',
    subtitle: 'Star a project to keep it here.',
  },
  overdue: {
    label: 'Overdue',
    icon: IconClockExclamation,
    title: 'No overdue projects',
    subtitle: 'No open tasks are past their due date.',
  },
  completed: {
    label: 'Completed',
    icon: IconCircleCheck,
    title: 'No completed projects',
    subtitle: 'Projects appear here once all their tasks are complete.',
  },
};

function ViewSwitcher({ view, onChange }: { view: string; onChange: (view: string) => void }) {
  return (
    <div
      className={classes.views}
      role='group'
      aria-label='Project view'
    >
      {(
        [
          ['grid', 'Grid', IconLayoutGrid],
          ['list', 'List', IconList],
        ] as const
      ).map(([value, label, Icon]) => (
        <UnstyledButton
          key={value}
          aria-label={label + ' view'}
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          title={label + ' view'}
        >
          <Icon
            size={17}
            aria-hidden
          />
          <span>{label}</span>
        </UnstyledButton>
      ))}
    </div>
  );
}

function EmptyProjects({
  filter,
  archived,
  reset,
}: {
  filter: string;
  archived: boolean;
  reset: () => void;
}) {
  const searching = Boolean(route().params.search);
  const empty = searching
    ? {
        icon: IconSearch,
        title: 'No matching projects',
        subtitle: 'Try another project name or clear the filters.',
      }
    : filter !== 'all'
      ? filters[filter as Exclude<keyof typeof filters, 'all'>]
      : archived
        ? {
            icon: IconArchive,
            title: 'No archived projects',
            subtitle: 'Projects you archive will appear here.',
          }
        : {
            icon: IconFolder,
            title: 'No active projects',
            subtitle: can('create project')
              ? 'Create your first project to start organizing tasks.'
              : 'Projects will appear here when you have access.',
          };

  return (
    <div
      className={classes.empty}
      role='status'
    >
      <EmptyWithIcon
        icon={empty.icon}
        title={empty.title}
        subtitle={empty.subtitle}
      />
      {(searching || filter !== 'all') && (
        <Button
          variant='light'
          onClick={reset}
        >
          {searching ? 'Clear filters' : 'Show all projects'}
        </Button>
      )}
    </div>
  );
}

function ProjectsIndex() {
  const { items } = usePage<{ items: ProjectSummary[] }>().props;
  const { isAdmin } = useAuthorization();
  const archived = route().params.archived !== undefined;
  const [filter, setFilter] = useRemember('all', 'Projects.filter');
  const [view, setView] = useLocalStorage({
    key: 'projects-view',
    defaultValue: 'grid',
    getInitialValueInEffect: false,
  });
  const groups: Record<string, ProjectSummary[]> = {
    all: items,
    favorites: items.filter(item => item.favorite),
    overdue: items.filter(item => item.overdue_tasks_count > 0),
    completed: items.filter(
      item => item.all_tasks_count > 0 && item.completed_tasks_count === item.all_tasks_count
    ),
  };
  const visible = groups[filter];

  function toggleArchive() {
    setFilter('all');
    if (archived) reloadWithoutQueryParams({ exclude: ['archived', 'page'] });
    else reloadWithQuery({ archived: 1, page: undefined }, true);
  }

  return (
    <div className={classes.page}>
      <div className={classes.toolbar}>
        <Title>{archived ? 'Archived projects' : 'Active projects'}</Title>
        <SearchInput
          className={classes.search}
          placeholder='Search projects'
          search={search => reloadWithQuery({ search, page: undefined }, true)}
        />
        {isAdmin() && (
          <Button
            className={classes.archive}
            variant='default'
            onClick={toggleArchive}
            leftSection={archived ? <IconArchiveOff size={17} /> : <IconArchive size={17} />}
            aria-label={archived ? 'Show active projects' : 'Show archived projects'}
          >
            {archived ? 'Active' : 'Archived'}
          </Button>
        )}
        {can('create project') && (
          <Button
            className={classes.create}
            component={FormLink}
            formRoute='projects.create'
            leftSection={<IconPlus size={17} />}
            aria-label='Create project'
          >
            Create<span>&nbsp;project</span>
          </Button>
        )}
        <div
          className={classes.filters}
          role='group'
          aria-label='Filter projects'
        >
          {Object.entries(filters).map(([key, { label }]) => (
            <UnstyledButton
              key={key}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              <span>{label}</span>
              <span
                className={classes.count}
                data-late={key === 'overdue' && groups.overdue.length > 0}
              >
                {groups[key].length}
              </span>
            </UnstyledButton>
          ))}
        </div>
        <ViewSwitcher
          view={view}
          onChange={setView}
        />
      </div>
      {visible.length ? (
        <div className={view === 'list' ? classes.list : classes.grid}>
          {view === 'list' && (
            <div
              className={classes.columns}
              aria-hidden
            >
              <span>Project</span>
              <span>Team</span>
              <span>Task progress</span>
              <span>Status</span>
            </div>
          )}
          {visible.map(item => (
            <ProjectCard
              item={item}
              key={item.id}
              list={view === 'list'}
            />
          ))}
        </div>
      ) : (
        <EmptyProjects
          filter={filter}
          archived={archived}
          reset={() => {
            setFilter('all');
            if (route().params.search) reloadWithoutQueryParams({ exclude: ['search', 'page'] });
          }}
        />
      )}
    </div>
  );
}

ProjectsIndex.layout = (page: React.ReactNode) => <Layout title='Projects'>{page}</Layout>;
export default ProjectsIndex;
