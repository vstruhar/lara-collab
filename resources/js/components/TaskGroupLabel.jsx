import { Pill } from '@mantine/core';

export default function TaskGroupLabel(props) {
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
