import type { PillProps } from '@mantine/core';
import { Pill } from '@mantine/core';

export default function TaskGroupLabel(props: PillProps) {
  return (
    <Pill
      size='sm'
      bg='var(--accent-soft)'
      c='var(--accent)'
      fw={600}
      maw='55%'
      {...props}
    />
  );
}
