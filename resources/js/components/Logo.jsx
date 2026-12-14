import { Group, Text } from '@mantine/core';

export default function Logo() {
  return (
    <Group
      gap={10}
      wrap='nowrap'
    >
      <svg
        width='34'
        height='34'
        viewBox='0 0 34 34'
        aria-hidden='true'
        style={{ color: 'var(--mantine-color-blue-6)' }}
      >
        <rect
          width='34'
          height='34'
          rx='10'
          fill='currentColor'
        />
        <g
          fill='currentColor'
          style={{ color: 'white' }}
        >
          <path d='M5 24 14.5 7.5a1 1 0 0 1 1.75 0l2.7 4.7L12.2 24Z' />
          <path
            d='M15.2 24 21 14a1 1 0 0 1 1.75 0l5.8 10Z'
            opacity='.78'
          />
        </g>
      </svg>
      <Text
        fz={21}
        fw={700}
        lts='-.045em'
      >
        LaraCollab
      </Text>
    </Group>
  );
}
