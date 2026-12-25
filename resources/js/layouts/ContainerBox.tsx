import type { PaperProps } from '@mantine/core';
import { Paper } from '@mantine/core';
import classes from './css/ContainerBox.module.css';

export default function ContainerBox({ children, ...props }: React.PropsWithChildren<PaperProps>) {
  return (
    <Paper
      px={{ base: 16, sm: 28 }}
      py={{ base: 16, sm: 24 }}
      radius='md'
      className={classes.box}
      {...props}
    >
      {children}
    </Paper>
  );
}
