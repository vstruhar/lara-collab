import type { ButtonProps } from '@mantine/core';
import { Button } from '@mantine/core';
import { IconSquare, IconSquareCheckFilled } from '@tabler/icons-react';
import classes from './css/FilterButton.module.css';

export default function FilterButton({
  selected,
  children,
  ...props
}: { selected: boolean; children: React.ReactNode } & ButtonProps & { onClick: () => void }) {
  const Indicator = selected ? IconSquareCheckFilled : IconSquare;
  return (
    <Button
      className={classes.button}
      aria-pressed={selected}
      variant={selected ? 'light' : 'subtle'}
      c={selected ? 'var(--accent)' : 'var(--secondary)'}
      radius='md'
      justify='flex-start'
      size='xs'
      fullWidth
      leftSection={
        <Indicator
          size={16}
          stroke={1.6}
        />
      }
      h={32}
      {...props}
    >
      {children}
    </Button>
  );
}
