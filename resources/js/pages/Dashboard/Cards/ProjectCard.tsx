import type { ProjectSummary } from '@/types';
import ProjectFolder from '@/components/ProjectFolder';
import { Link } from '@inertiajs/react';
import { Progress } from '@mantine/core';
import { IconStarFilled } from '@tabler/icons-react';
import classes from '../css/Index.module.css';

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const {
    all_tasks_count: total,
    completed_tasks_count: done,
    overdue_tasks_count: late,
  } = project;
  const percent = total ? (done / total) * 100 : 0;
  const complete = total > 0 && done === total;
  const Wrapper = can('view tasks') ? Link : 'div';

  return (
    <Wrapper
      href={can('view tasks') ? route('projects.tasks', project.id) : undefined}
      className={classes.project}
    >
      <ProjectFolder
        project={project}
        size={36}
      />
      <div className={classes.details}>
        <div className={classes.line}>
          <div className={classes.name}>
            {project.name}
            {project.favorite && (
              <IconStarFilled
                size={14}
                className={classes.star}
                aria-label='Favorite'
              />
            )}
          </div>
          {total > 0 && (
            <strong className={classes.percent}>
              {complete ? 100 : Math.min(99, Math.round(percent))}%
            </strong>
          )}
        </div>
        <div className={classes.meta}>
          {project.client_company && (
            <span className={classes.client}>{project.client_company.name}</span>
          )}
          <span>{total ? `${done} of ${total} done` : 'No tasks yet'}</span>
          {late > 0 && <span className={classes.late}>{late} overdue</span>}
        </div>
        <Progress
          value={percent}
          aria-label={'Task completion for ' + project.name}
          color={complete ? 'teal' : 'blue'}
          size={5}
          radius='xl'
          mt={9}
          className={classes.track}
        />
      </div>
    </Wrapper>
  );
}
