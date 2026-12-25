import { IconFolderFilled } from '@tabler/icons-react';
import classes from './css/ProjectFolder.module.css';

const colors = ['blue', 'violet', 'cyan', 'indigo', 'teal', 'grape'];

export default function ProjectFolder({
  id,
  size = 44,
  className = '',
}: {
  id: number;
  size?: number;
  className?: string;
}) {
  const color = colors[(id - 1) % colors.length];
  return (
    <span
      className={classes.folder + ' ' + className}
      style={{ color: `var(--mantine-color-${color}-6)` }}
      aria-hidden
    >
      <IconFolderFilled size={size} />
    </span>
  );
}
