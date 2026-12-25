import { openConfirmModal } from '@/components/ConfirmModal';
import type { Task, Board, ActiveTimer } from '@/types';
import FormLink from '@/components/FormLink';
import useTasksStore from '@/hooks/store/useTasksStore';
import useTimer from '@/hooks/useTimer';
import { dateTime } from '@/utils/datetime';
import { humanReadableTime, isTimerRunning, isTimeValueValid } from '@/utils/timer';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import {
  ActionIcon,
  Box,
  Divider,
  Group,
  Stack,
  Text,
  TextInput,
  Tooltip,
  rem,
} from '@mantine/core';
import {
  IconStopwatch,
  IconPlayerPlayFilled,
  IconPlayerStopFilled,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import classes from './css/Timer.module.css';

export default function Timer({ task, ...props }: { task: Task }) {
  const {
    auth: { user },
    activeTimers = [],
  } = usePage<Board & { activeTimers: ActiveTimer[] }>().props;
  const totalMinutes = task.time_logs.reduce((sum, log) => sum + (log.minutes ?? 0), 0);
  const { timerValue, setTimerValue, runningTimer } = useTimer(task, user!.id);
  const { saveTimeLog, deleteTimerLog, startTimer, stopTimer } = useTasksStore();
  const [saving, setSaving] = useState(false);

  function start() {
    const run = () => startTimer(task).then(() => router.reload({ only: ['activeTimers'] }));
    const other = activeTimers.find(timer => timer.task_id !== task.id);
    if (!other) return run();
    openConfirmModal({
      type: 'warning',
      title: 'Start another timer?',
      content: `You’re already tracking time on “${other.name}”. Both timers will keep running.`,
      confirmLabel: 'Start anyway',
      onConfirm: run,
    });
  }

  async function logTime() {
    setSaving(true);
    try {
      if (await saveTimeLog(task, timerValue)) setTimerValue('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Box
      className={classes.container}
      {...props}
    >
      <Stack>
        {can('add time log') ? (
          <Group
            className={classes.timer}
            wrap='nowrap'
            gap={8}
          >
            <IconStopwatch
              size={17}
              aria-hidden
            />
            <Text
              fz={13}
              fw={500}
              mr='auto'
            >
              Timer
            </Text>
            {runningTimer ? (
              <ActionIcon
                size={30}
                radius='xl'
                variant='filled'
                aria-label='Stop timer'
                onClick={() =>
                  stopTimer(task, runningTimer.id).then(() =>
                    router.reload({ only: ['activeTimers'] })
                  )
                }
              >
                <IconPlayerStopFilled style={{ width: rem(16), height: rem(16) }} />
              </ActionIcon>
            ) : (
              <ActionIcon
                aria-label='Start timer'
                disabled={saving}
                size={30}
                radius='xl'
                variant='filled'
                onClick={start}
              >
                <IconPlayerPlayFilled
                  style={{ transform: 'translateX(2px)', width: rem(16), height: rem(16) }}
                />
              </ActionIcon>
            )}

            <Group
              wrap='nowrap'
              gap={5}
            >
              <TextInput
                aria-label='Time to log'
                size='sm'
                placeholder='0:00'
                readOnly={saving || !!runningTimer}
                className={`
                  ${classes.input}
                  ${runningTimer ? classes.blink : null}
                  ${isTimeValueValid(timerValue) ? null : timerValue.length && classes.invalid}
                `}
                value={timerValue}
                onChange={event => {
                  if (/^(\d|\.|,|:)*$/.test(event.currentTarget.value)) {
                    setTimerValue(event.currentTarget.value);
                  }
                }}
              />
            </Group>

            <ActionIcon
              size={30}
              radius='xl'
              variant='light'
              aria-label='Log time'
              onClick={logTime}
              loading={saving}
              disabled={!isTimeValueValid(timerValue) || !!runningTimer}
            >
              <IconPlus
                style={{ width: rem(16), height: rem(16) }}
                stroke={2.5}
              />
            </ActionIcon>
          </Group>
        ) : (
          <Text
            ml={10}
            fz={15}
            fw={500}
          >
            Time logs
          </Text>
        )}
        {task.time_logs.length > 0 && can('view time logs') && (
          <>
            <Stack
              className={classes.list}
              gap={5}
            >
              {task.time_logs.map(timeLog => (
                <Group
                  key={timeLog.id}
                  wrap='nowrap'
                  justify='space-between'
                >
                  <Text fz={14}>
                    <FormLink
                      formRoute='users.edit'
                      params={timeLog.user_id}
                    >
                      {timeLog.user.name}
                    </FormLink>
                  </Text>
                  {isTimerRunning(timeLog) ? (
                    <Text
                      fz={14}
                      fw={600}
                      c='blue'
                      className={classes.blink}
                    >
                      running
                    </Text>
                  ) : (
                    <Group gap={7}>
                      {can('delete time log') && timeLog.user_id === user!.id && (
                        <ActionIcon
                          aria-label='Remove time log'
                          variant='subtle'
                          color='red'
                          size='sm'
                          onClick={() => deleteTimerLog(task, timeLog.id)}
                        >
                          <IconX size={15} />
                        </ActionIcon>
                      )}
                      <Tooltip
                        label={dateTime(timeLog.created_at)}
                        openDelay={250}
                        withArrow
                      >
                        <Text
                          fz={14}
                          c='dimmed'
                        >
                          {humanReadableTime(timeLog.minutes ?? 0)}h
                        </Text>
                      </Tooltip>
                    </Group>
                  )}
                </Group>
              ))}
            </Stack>
            <Divider my={-5} />
            <Group
              wrap='nowrap'
              justify='space-between'
              className={classes.summary}
            >
              <Text
                fz={15}
                fw={500}
              >
                Total:
              </Text>
              <Text fw={600}>{humanReadableTime(totalMinutes)}h</Text>
            </Group>
          </>
        )}
      </Stack>
    </Box>
  );
}
