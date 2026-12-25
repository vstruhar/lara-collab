import type { PaperProps } from '@mantine/core';
import { Paper } from '@mantine/core';
import classes from './css/Card.module.css';

export default function Card({
  children,
  ...props
}: PaperProps & React.HTMLAttributes<HTMLElement>) {
  return (
    <Paper
      component='section'
      radius='md'
      className={classes.card}
      {...props}
    >
      {children}
    </Paper>
  );
}
