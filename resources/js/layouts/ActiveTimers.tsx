import type { ActiveTimer } from '@/types';
import useTasksStore from '@/hooks/store/useTasksStore';
import { humanReadableTime } from '@/utils/timer';
import { Link, router, usePage } from '@inertiajs/react';
import { ActionIcon, Anchor, Button, Group, Popover, Stack, Text } from '@mantine/core';
import { IconPlayerStopFilled, IconStopwatch } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

export default function ActiveTimers() {
  const { activeTimers = [] } = usePage<{ activeTimers: ActiveTimer[] }>().props;
  const stopTimer = useTasksStore(state => state.stopTimer);
  const [now, setNow] = useState(() => Date.now());
  const [stopping, setStopping] = useState<number>();
  const [first] = activeTimers;

  useEffect(() => {
    if (!first) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [first]);
  if (!first) return null;

  const elapsed = (timer: ActiveTimer) =>
    humanReadableTime(Math.max(0, Math.round((now / 1000 - timer.timer_start) / 60)));

  async function stop(timer: ActiveTimer) {
    setStopping(timer.id);
    await stopTimer({ id: timer.task_id, project_id: timer.project_id }, timer.id);
    router.reload({ only: ['activeTimers'], onFinish: () => setStopping(undefined) });
  }

  return (
    <Popover
      position='bottom-end'
      width='min(21rem, 92vw)'
      shadow='md'
      trapFocus
    >
      <Popover.Target>
        <Button
          size='compact-sm'
          variant='light'
          radius='xl'
          aria-label={`Running timers: ${activeTimers.length}. Elapsed ${elapsed(first)}`}
          leftSection={
            <IconStopwatch
              size={16}
              stroke={2}
              aria-hidden
            />
          }
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {activeTimers.length > 1 ? activeTimers.length : elapsed(first)}
        </Button>
      </Popover.Target>
      <Popover.Dropdown
        mah='65dvh'
        style={{ overflowY: 'auto', overscrollBehavior: 'contain' }}
      >
        <Stack gap='sm'>
          <Text
            size='sm'
            fw={600}
          >
            Running timers
          </Text>
          {activeTimers.map(timer => (
            <Group
              key={timer.id}
              wrap='nowrap'
              gap='xs'
            >
              <Anchor
                component={Link}
                href={route('projects.tasks.open', [timer.project_id, timer.task_id])}
                size='sm'
                flex={1}
                miw={0}
                lineClamp={2}
              >
                {timer.name}
              </Anchor>
              <Text
                size='sm'
                c='dimmed'
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {elapsed(timer)}
              </Text>
              <ActionIcon
                variant='light'
                color='red'
                radius='xl'
                aria-label={`Stop timer for ${timer.name}`}
                loading={stopping === timer.id}
                disabled={!!stopping}
                onClick={() => stop(timer)}
              >
                <IconPlayerStopFilled
                  size={15}
                  aria-hidden
                />
              </ActionIcon>
            </Group>
          ))}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
