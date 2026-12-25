import type { AssignedProject, AssignmentSource } from './assignments';
import CountFilters from '@/components/CountFilters';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import useTaskFilters from '@/hooks/useTaskFilters';
import Layout from '@/layouts/MainLayout';
import { Link, usePage, useRemember } from '@inertiajs/react';
import {
  ActionIcon,
  Button,
  CloseButton,
  Menu,
  TextInput,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import {
  IconArrowUpRight,
  IconArrowsSort,
  IconCheck,
  IconChevronDown,
  IconChevronsDown,
  IconChevronsUp,
  IconCircleCheck,
  IconFolder,
  IconSearch,
  IconStarFilled,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import { assignmentsFor, dateFilters, filterAssignments } from './assignments';
import Task, { useOpenAssignments } from './Task';
import classes from './css/Index.module.css';

function SortMenu() {
  const { prioritySort, sortHighToLow, sortLowToHigh, clearPrioritySort } = useTaskFilters();
  const choices = [
    { value: null, label: 'Due date', action: clearPrioritySort },
    { value: 'asc', label: 'Highest priority first', action: sortHighToLow },
    { value: 'desc', label: 'Lowest priority first', action: sortLowToHigh },
  ];
  const selected = choices.find(choice => choice.value === prioritySort) || choices[0];

  return (
    <Menu
      position='bottom-end'
      width={220}
    >
      <Menu.Target>
        <Button
          variant='default'
          className={classes.sort}
          aria-label={'Sort tasks by ' + selected.label.toLowerCase()}
          leftSection={<IconArrowsSort size={17} />}
          rightSection={<IconChevronDown size={15} />}
        >
          <span className={classes.sortLabel}>{selected.label}</span>
          <span className={classes.compact}>Sort</span>
        </Button>
      </Menu.Target>
      <Menu.Dropdown className={classes.menu}>
        <Menu.Label>Sort within projects</Menu.Label>
        {choices.map(choice => (
          <Menu.Item
            key={choice.label}
            onClick={choice.action}
            rightSection={
              choice === selected && (
                <IconCheck
                  size={16}
                  aria-label='Selected'
                />
              )
            }
          >
            {choice.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

function ProjectSection({
  project,
  expanded,
  toggle,
  today,
}: {
  project: AssignedProject;
  expanded: boolean;
  toggle: () => void;
  today: string;
}) {
  const panelId = 'project-tasks-' + project.id;
  const projectLink = 'Open ' + project.name;
  return (
    <section aria-labelledby={panelId + '-title'}>
      <div className={classes.project}>
        <h2 id={panelId + '-title'}>
          <UnstyledButton
            className={classes.toggle}
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={toggle}
          >
            <IconChevronDown
              className={classes.chevron}
              size={16}
              aria-hidden
            />
            <IconFolder
              className={classes.folder}
              size={19}
              aria-hidden
            />
            <span className={classes.projectName}>{project.name}</span>
            {project.favorite && (
              <IconStarFilled
                className={classes.favorite}
                size={15}
                aria-label='Favorite'
              />
            )}
            <span className={classes.count}>{project.tasks.length}</span>
            {project.client_company && (
              <span className={classes.client}>{project.client_company.name}</span>
            )}
          </UnstyledButton>
        </h2>
        <Tooltip
          label={projectLink}
          openDelay={350}
        >
          <ActionIcon
            component={Link}
            href={route('projects.tasks', project.id)}
            variant='subtle'
            color='gray'
            c='var(--secondary)'
            aria-label={projectLink}
            size='lg'
          >
            <IconArrowUpRight
              className={classes.arrow}
              size={17}
            />
          </ActionIcon>
        </Tooltip>
      </div>
      <div
        id={panelId}
        hidden={!expanded}
      >
        {expanded &&
          project.tasks.map(task => (
            <Task
              key={task.subtask ? 'step-' + task.subtask.id : task.id}
              task={task}
              today={today}
            />
          ))}
      </div>
    </section>
  );
}

function TaskList({
  projects,
  filtered,
  today,
}: {
  projects: AssignedProject[];
  filtered: boolean;
  today: string;
}) {
  const [saved, setSaved] = useRemember<number[] | null>(null, 'MyTasks.collapsed');
  const [hiddenMatches, setHiddenMatches] = useState<number[]>([]);
  const favorites = projects.some(project => project.favorite);
  const collapsed = filtered
    ? hiddenMatches
    : (saved ??
      projects
        .filter((project, i) => (favorites ? !project.favorite : i > 0))
        .map(project => project.id));
  const setCollapsed = filtered ? setHiddenMatches : setSaved;
  const allClosed = projects.every(project => collapsed.includes(project.id));
  const label = allClosed ? 'Expand all projects' : 'Collapse all projects';
  const ToggleIcon = allClosed ? IconChevronsDown : IconChevronsUp;

  function toggle(id: number) {
    setCollapsed(
      collapsed.includes(id) ? collapsed.filter(item => item !== id) : [...collapsed, id]
    );
  }

  return (
    <div className={classes.list}>
      <div className={classes.columns}>
        <div className={classes.summary}>
          <Tooltip
            label={label}
            openDelay={350}
          >
            <ActionIcon
              aria-label={label}
              variant='subtle'
              color='gray'
              c='var(--secondary)'
              onClick={() => setCollapsed(allClosed ? [] : projects.map(project => project.id))}
            >
              <ToggleIcon size={17} />
            </ActionIcon>
          </Tooltip>
          <span className={classes.desktop}>Task</span>
          <span className={classes.mobile}>
            {projects.length} {projects.length === 1 ? 'project' : 'projects'}
          </span>
        </div>
        <span>Group</span>
        <span>Priority</span>
        <span>Due date</span>
      </div>
      {projects.map(project => (
        <ProjectSection
          key={project.id}
          project={project}
          today={today}
          expanded={!collapsed.includes(project.id)}
          toggle={() => toggle(project.id)}
        />
      ))}
    </div>
  );
}

const TasksIndex = () => {
  const { projects: source, auth } = usePage<{
    projects: (Omit<AssignedProject, 'tasks'> & { tasks: AssignmentSource[] })[];
  }>().props;
  const open = useOpenAssignments();
  const projects = source.map(project => ({
    ...project,
    tasks: assignmentsFor(project.tasks, auth.user!.id).filter(open),
  }));
  const [search, setSearch] = useRemember('', 'MyTasks.search');
  const [filter, setFilter] = useRemember('all', 'MyTasks.filter');
  const today = dayjs().format('YYYY-MM-DD');
  const { visible, counts } = filterAssignments(projects, search, filter, today);
  const hasTasks = projects.some(project => project.tasks.length);
  const filtered = filter !== 'all' || !!search.trim();

  return (
    <div className={classes.page}>
      <div className={classes.heading}>
        <Title>Assigned to me</Title>
        {hasTasks && (
          <div className={classes.tools}>
            <TextInput
              className={classes.search}
              aria-label='Search tasks'
              placeholder='Search tasks'
              leftSection={<IconSearch size={17} />}
              value={search}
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
            <SortMenu />
          </div>
        )}
      </div>
      {hasTasks && (
        <CountFilters
          label='Filter by due date'
          options={dateFilters}
          counts={counts}
          value={filter}
          onChange={setFilter}
          alertKey='overdue'
        />
      )}
      {visible.length ? (
        <TaskList
          key={filter + ':' + search.trim()}
          projects={visible}
          filtered={filtered}
          today={today}
        />
      ) : (
        <div className={classes.empty}>
          <EmptyWithIcon
            title={hasTasks ? 'No matching tasks' : 'All caught up'}
            subtitle={
              hasTasks
                ? 'Try a different search or due date.'
                : 'You have no open tasks assigned to you.'
            }
            icon={hasTasks ? IconSearch : IconCircleCheck}
          />
          {hasTasks && (
            <Button
              variant='light'
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

TasksIndex.layout = (page: React.ReactNode) => <Layout title='My tasks'>{page}</Layout>;
export default TasksIndex;
