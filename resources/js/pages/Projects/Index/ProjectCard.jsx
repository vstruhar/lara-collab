import { getInitials } from '@/utils/user';
import { Link } from '@inertiajs/react';
import { Avatar, Group, Progress, Text, Tooltip } from '@mantine/core';
import { IconFolder } from '@tabler/icons-react';
import ToggleFavorite from './FavoriteToggle';
import ProjectCardActions from './ProjectCardActions';
import classes from './css/ProjectCard.module.css';

export default function ProjectCard({ item }) {
  const {
    completed_tasks_count: done,
    overdue_tasks_count: overdue,
    all_tasks_count: total,
    users_with_access: users,
  } = item;
  const completedPercent = total ? (done / total) * 100 : 0;

  return (
    <article className={classes.card}>
      <Group
        align='center'
        gap='sm'
        wrap='nowrap'
      >
        <IconFolder
          size={26}
          color='var(--accent)'
          stroke={1.8}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Link
            href={route('projects.tasks', item.id)}
            className={classes.link}
          >
            {item.name}
          </Link>
          <Text
            size='xs'
            c='dimmed'
          >
            {item.client_company?.name}
          </Text>
        </div>
        <ToggleFavorite item={item} />
      </Group>
      <Text
        fz='sm'
        c='var(--secondary)'
        my='lg'
        style={{ flex: 1 }}
      >
        {item.description}
      </Text>
      <Group
        justify='space-between'
        gap={4}
      >
        <Text
          size='sm'
          fw={500}
        >
          {done} of {total} tasks
        </Text>
        <Text
          size='sm'
          fw={600}
        >
          {Math.round(completedPercent)}%
        </Text>
      </Group>
      <Progress.Root
        mt={8}
        radius='xl'
        size={7}
        bg='var(--subtle)'
      >
        <Progress.Section
          value={completedPercent}
          color='blue'
          aria-label='Completed tasks'
        />
        <Progress.Section
          value={total ? (overdue / total) * 100 : 0}
          color='red'
          aria-label='Overdue tasks'
        />
      </Progress.Root>
      <Group
        justify='space-between'
        mt='lg'
        gap='xs'
        wrap='nowrap'
      >
        <Avatar.Group
          spacing={7}
          className={classes.people}
        >
          {users.slice(0, 4).map(user => (
            <Tooltip
              key={user.id}
              label={user.name}
              openDelay={300}
            >
              <Avatar
                src={user.avatar}
                alt={user.name}
                color='blue'
                size={29}
                radius='xl'
              >
                {getInitials(user.name)}
              </Avatar>
            </Tooltip>
          ))}
          {users.length > 4 && (
            <Avatar
              size={29}
              radius='xl'
            >
              +{users.length - 4}
            </Avatar>
          )}
        </Avatar.Group>
        {overdue > 0 && (
          <Text
            size='xs'
            c='var(--danger)'
            ml='auto'
          >
            {overdue} overdue
          </Text>
        )}
        <ProjectCardActions item={item} />
      </Group>
    </article>
  );
}
