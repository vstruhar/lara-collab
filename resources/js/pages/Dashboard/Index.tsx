import type { Assignment, AssignmentSource } from '../MyWork/Tasks/assignments';
import type { ProjectSummary } from '@/types';
import type { RecentComment } from './Cards/RecentComments';
import Card from '@/components/Card';
import Layout from '@/layouts/MainLayout';
import { Link, router, usePage, useRemember } from '@inertiajs/react';
import { Title } from '@mantine/core';
import { IconArrowRight, IconCalendar, IconFolders } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useEffect } from 'react';
import { useOpenAssignments } from '../MyWork/Tasks/Task';
import { assignmentsFor, duePeriod } from '../MyWork/Tasks/assignments';
import { ProjectCard } from './Cards/ProjectCard';
import RecentComments from './Cards/RecentComments';
import TaskList from './Cards/TaskList';
import PreviewList from './Cards/PreviewList';
import { listenForDashboardUpdates } from './liveUpdates';
import classes from './css/Index.module.css';

function Heading({
  title,
  routeName,
  label,
}: {
  title: string;
  label?: string;
  routeName?: string | false;
}) {
  return (
    <div className={classes.heading}>
      <Title order={2}>{title}</Title>
      {routeName && (
        <Link
          className={classes.more}
          href={route(routeName)}
          aria-label={label}
        >
          View all{' '}
          <IconArrowRight
            size={16}
            aria-hidden
          />
        </Link>
      )}
    </div>
  );
}

function Welcome({
  user,
  now,
  tasks,
}: {
  user: { name: string };
  now: dayjs.Dayjs;
  tasks: Assignment[];
}) {
  const greeting = now.hour() < 12 ? 'morning' : now.hour() < 18 ? 'afternoon' : 'evening';
  const projectCount = new Set(tasks.map(task => task.project_id)).size;
  return (
    <div className={classes.welcome}>
      <time dateTime={now.format('YYYY-MM-DD')}>
        <IconCalendar
          size={17}
          aria-hidden
        />
        {now.format('dddd, MMMM D, YYYY')}
      </time>
      <Title>
        Good {greeting}, {user.name.trim().split(' ')[0]}
      </Title>
      <p>
        {tasks.length ? (
          <>
            <strong>
              {tasks.length} open {tasks.length === 1 ? 'task' : 'tasks'}
            </strong>{' '}
            across {projectCount} {projectCount === 1 ? 'project' : 'projects'}
          </>
        ) : (
          'You have no open tasks.'
        )}
      </p>
    </div>
  );
}

export default function Dashboard() {
  const { auth, projects, overdueTasks, remainingTasks, recentlyAssignedTasks, recentComments } =
    usePage<{
      projects: ProjectSummary[];
      overdueTasks: AssignmentSource[];
      remainingTasks: AssignmentSource[];
      recentlyAssignedTasks: AssignmentSource[];
      recentComments: RecentComment[];
    }>().props;
  useEffect(() => {
    const channel = window.Echo.private(`App.Models.User.${auth.user!.id}`);
    return listenForDashboardUpdates(channel, router);
  }, [auth.user!.id]);

  const [filter, setFilter] = useRemember('all', 'Dashboard.tasks');
  const now = dayjs();
  const today = now.format('YYYY-MM-DD');
  const open = useOpenAssignments();
  const all = assignmentsFor([...overdueTasks, ...remainingTasks], auth.user!.id).filter(open);
  const groups = {
    all,
    overdue: all.filter(task => duePeriod(task.due_on, today) === 'overdue'),
    today: all.filter(task => duePeriod(task.due_on, today) === 'today'),
    recent: recentlyAssignedTasks.filter(open),
  };

  return (
    <div className={classes.dashboard}>
      <Welcome
        user={auth.user!}
        now={now}
        tasks={all}
      />
      <div className={classes.columns}>
        <Card aria-label='My tasks'>
          <Heading
            title='My tasks'
            routeName={can('view tasks') && 'my-work.tasks.index'}
            label='View all my tasks'
          />
          <TaskList
            groups={groups}
            filter={filter}
            onChange={setFilter}
            today={today}
          />
        </Card>
        <div className={classes.side}>
          <Card aria-label='Project progress'>
            <Heading
              title='Project progress'
              routeName={can('view projects') && 'projects.index'}
              label='View all projects'
            />
            {projects.length ? (
              <PreviewList
                items={projects}
                limit={3}
                label='projects'
              >
                {project => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                  />
                )}
              </PreviewList>
            ) : (
              <div className={classes.empty}>
                <IconFolders aria-hidden />
                No projects yet
              </div>
            )}
          </Card>
          <Card aria-label='Recent comments'>
            <Heading title='Recent comments' />
            <RecentComments comments={recentComments} />
          </Card>
        </div>
      </div>
    </div>
  );
}

Dashboard.layout = (page: React.ReactNode) => <Layout title='Dashboard'>{page}</Layout>;
