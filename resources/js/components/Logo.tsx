import { Group, Text } from '@mantine/core';

export default function Logo({ compact = false }) {
  return (
    <Group
      gap={10}
      wrap='nowrap'
    >
      <img
        src='/favicon.svg'
        alt=''
        width='34'
        height='34'
        style={{ filter: 'drop-shadow(0 2px 3px #075ac12b)' }}
      />
      {!compact && (
        <Text
          fz={21}
          fw={700}
          lts='-.032em'
        >
          LaraCollab
        </Text>
      )}
    </Group>
  );
}
