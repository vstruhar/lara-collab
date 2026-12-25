import { Progress, Stack, Text } from '@mantine/core';

export default function EstimateUsage({ hours, minutes }: { hours: number; minutes: number }) {
  const logged = minutes / 60;
  const over = logged > hours;
  return (
    <Stack gap={4}>
      <Text
        size='xs'
        c={over ? 'var(--danger)' : 'dimmed'}
        fw={over ? 600 : 500}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {logged.toFixed(2)} h of {hours.toFixed(2)} h
        {over && ` · ${(logged - hours).toFixed(2)} h over`}
      </Text>
      <Progress
        aria-label='Estimate used'
        color={over ? 'red' : 'blue'}
        value={Math.min(100, (logged / hours) * 100)}
        size={5}
        radius='xl'
      />
    </Stack>
  );
}
