import Card from '@/components/Card';
import Layout from '@/layouts/MainLayout';
import { Link, usePage } from '@inertiajs/react';
import { Group, Tabs, Text, Title } from '@mantine/core';
import { IconArrowRight, IconCalendar, IconFolders } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { ProjectCard } from './Cards/ProjectCard';
import RecentComments from './Cards/RecentComments';
import TaskList from './Cards/TaskList';
import classes from './css/Index.module.css';

function ViewAll({ routeName, label }) {
  return (
    <Link
      className={classes.more}
      href={route(routeName)}
      aria-label={label}
    >
      View all{' '}
      <IconArrowRight
        size={16}
        stroke={2}
      />
    </Link>
  );
}

const Dashboard = () => {
  const { auth, projects, overdueTasks, recentlyAssignedTasks, recentComments } = usePage().props;
  const today = dayjs();
  const greeting = today.hour() < 12 ? 'morning' : today.hour() < 18 ? 'afternoon' : 'evening';

  return (
    <>
      <div className={classes.hero}>
        <Group
          gap={7}
          mb={6}
          c='var(--secondary)'
          fz='sm'
          fw={500}
        >
          <IconCalendar size={17} />
          {today.format('dddd, MMMM D, YYYY')}
        </Group>
        <Title>
          Good {greeting}, {auth.user.name.trim().split(' ')[0]}
        </Title>
      </div>
      <div className={classes.columns}>
        <Card>
          <div className={classes.heading}>
            <Title order={2}>My tasks</Title>
            {can('view tasks') && (
              <ViewAll
                routeName='my-work.tasks.index'
                label='View all my tasks'
              />
            )}
          </div>
          <Tabs defaultValue='recent'>
            <Tabs.List px='lg'>
              <Tabs.Tab value='recent'>Recently assigned</Tabs.Tab>
              <Tabs.Tab
                value='overdue'
                rightSection={<span className={classes.count}>{overdueTasks.length}</span>}
              >
                Overdue
              </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value='recent'>
              <TaskList tasks={recentlyAssignedTasks} />
            </Tabs.Panel>
            <Tabs.Panel value='overdue'>
              <TaskList
                overdue
                tasks={overdueTasks}
              />
            </Tabs.Panel>
          </Tabs>
        </Card>
        <div className={classes.side}>
          <Card>
            <div className={classes.heading}>
              <Title order={2}>Project progress</Title>
              {can('view projects') && (
                <ViewAll
                  routeName='projects.index'
                  label='View all projects'
                />
              )}
            </div>
            <div className={classes.scroll}>
              {projects.map(project => (
                <ProjectCard
                  key={project.id}
                  project={project}
                />
              ))}
              {!projects.length && (
                <div className={classes.empty}>
                  <IconFolders />
                  <Text>No projects yet</Text>
                </div>
              )}
            </div>
          </Card>
          <RecentComments comments={recentComments} />
        </div>
      </div>
    </>
  );
};

Dashboard.layout = page => <Layout title='Dashboard'>{page}</Layout>;
export default Dashboard;
