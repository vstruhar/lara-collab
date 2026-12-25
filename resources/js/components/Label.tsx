import { Group, Text } from '@mantine/core';

export function Label({ name, color, size = 11 }: { name: string; color: string; size?: number }) {
  return (
    <Group
      gap={5}
      wrap='nowrap'
      miw={0}
    >
      <span
        style={{ backgroundColor: color, width: 7, height: 7, borderRadius: '50%', flexShrink: 0 }}
      />
      <Text
        fz={Math.max(11, size)}
        c='var(--secondary)'
        fw={500}
      >
        {name}
      </Text>
    </Group>
  );
}
