import { Link } from '@inertiajs/react';
import { Group, RingProgress, Text } from '@mantine/core';
import { IconStarFilled } from '@tabler/icons-react';
import classes from '../css/Index.module.css';

export function ProjectCard({ project }) {
  const {
    all_tasks_count: total,
    completed_tasks_count: done,
    overdue_tasks_count: late,
  } = project;
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <Link
      href={route('projects.tasks', project.id)}
      className={classes.row}
    >
      <RingProgress
        size={68}
        thickness={6}
        roundCaps
        rootColor='var(--subtle)'
        sections={[{ value: percent, color: percent === 100 ? 'teal' : 'blue' }]}
        label={
          <Text
            fz={13}
            fw={700}
            ta='center'
          >
            {percent}%
          </Text>
        }
      />
      <div className={classes.details}>
        <Group
          gap={5}
          wrap='nowrap'
        >
          {project.favorite && (
            <IconStarFilled
              size={15}
              color='var(--mantine-color-yellow-6)'
            />
          )}
          <Text
            fw={600}
            truncate
          >
            {project.name}
          </Text>
        </Group>
        {project.client_company && (
          <Text
            size='xs'
            c='dimmed'
            truncate
          >
            {project.client_company.name}
          </Text>
        )}
        <Text
          fz={13}
          mt={4}
          c='var(--secondary)'
        >
          {done} of {total} tasks completed
          {late > 0 && <span className={classes.late}> · {late} overdue</span>}
        </Text>
      </div>
    </Link>
  );
}
