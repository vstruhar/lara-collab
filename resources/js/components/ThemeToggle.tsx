import { ActionIcon, Tooltip, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { IconMoon, IconSun } from '@tabler/icons-react';

export default function ThemeToggle() {
  const { toggleColorScheme } = useMantineColorScheme({ keepTransitions: true });
  const dark = useComputedColorScheme() === 'dark';
  const Icon = dark ? IconSun : IconMoon;
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <Tooltip
      label={label}
      openDelay={400}
    >
      <ActionIcon
        aria-label={label}
        variant='subtle'
        color='gray'
        size='lg'
        c='var(--secondary)'
        onClick={() => toggleColorScheme()}
      >
        <Icon
          size={20}
          stroke={1.8}
        />
      </ActionIcon>
    </Tooltip>
  );
}
