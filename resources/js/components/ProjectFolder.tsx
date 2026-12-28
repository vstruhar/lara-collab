import type { ProjectIdentity } from '@/types';
import { IconFolderFilled } from '@tabler/icons-react';
import classes from './css/ProjectFolder.module.css';

const colors = ['blue', 'violet', 'cyan', 'indigo', 'teal', 'grape'];

export function colorFor(id: number) {
  return colors[(id - 1) % colors.length];
}

export default function ProjectFolder({
  project,
  color,
  size = 44,
  className = '',
}: {
  project?: ProjectIdentity;
  color?: string;
  size?: number;
  className?: string;
}) {
  if (project?.icon_path) {
    return (
      <img
        src={'/storage/' + project.icon_path}
        alt=''
        width={size}
        height={size}
        className={classes.image + ' ' + className}
      />
    );
  }

  return (
    <span
      className={classes.folder + ' ' + className}
      style={{
        color: project
          ? (project.icon_color ?? `var(--mantine-color-${colorFor(project.id)}-6)`)
          : color,
      }}
      aria-hidden
    >
      <IconFolderFilled size={size} />
    </span>
  );
}
