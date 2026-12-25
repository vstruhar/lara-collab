import { openConfirmModal } from '@/components/ConfirmModal';
import type { Task, Board, ActiveTimer, TimeLog } from '@/types';
import FormLink from '@/components/FormLink';
import useTasksStore from '@/hooks/store/useTasksStore';
import useTimer from '@/hooks/useTimer';
import dayjs from 'dayjs';
import { date, dateTime } from '@/utils/datetime';
import { humanReadableTime, isTimerRunning, isTimeValueValid } from '@/utils/timer';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Modal,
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
  IconPencil,
  IconPlus,
  IconPlayerPlayFilled,
  IconPlayerStopFilled,
  IconX,
} from '@tabler/icons-react';
import classes from './css/Timer.module.css';

function LogDetails({
  task,
  log,
  duration,
  onClose,
}: {
  task: Task;
  log?: TimeLog;
  duration?: string;
  onClose: (saved?: boolean) => void;
}) {
  const save = useTasksStore(state => state.saveTimeLog);
  const [value, setValue] = useState(() =>
    log ? humanReadableTime(log.minutes ?? 0) : duration || ''
  );
  const [workDate, setWorkDate] = useState(
    () => log?.work_date || log?.created_at?.slice(0, 10) || dayjs().format('YYYY-MM-DD')
  );
  const [description, setDescription] = useState(log?.description ?? '');
  const [saving, setSaving] = useState(false);
  async function submit() {
    setSaving(true);
    if (await save(task, value, { work_date: workDate, description }, log?.id)) onClose(true);
    setSaving(false);
  }
  return (
    <Stack gap='xs'>
      <TextInput
        label='Duration'
        description='Hours and minutes, e.g. 1:30'
        value={value}
        onChange={e => setValue(e.currentTarget.value)}
        required
      />
      <TextInput
        type='date'
        label='Work date'
        value={workDate}
        onChange={e => setWorkDate(e.currentTarget.value)}
        required
      />
      <TextInput
        label='Description'
        placeholder='What did you work on?'
        maxLength={500}
        value={description}
        onChange={e => setDescription(e.currentTarget.value)}
      />
      <Group justify='flex-end'>
        <Button
          variant='default'
          size='xs'
          disabled={saving}
          onClick={() => onClose()}
        >
          Cancel
        </Button>
        <Button
          size='xs'
          loading={saving}
          disabled={!isTimeValueValid(value) || !workDate}
          onClick={submit}
        >
          {log ? 'Save changes' : 'Log time'}
        </Button>
      </Group>
    </Stack>
  );
}

export default function Timer({ task, ...props }: { task: Task }) {
  const {
    auth: { user },
    activeTimers = [],
  } = usePage<Board & { activeTimers: ActiveTimer[] }>().props;
  const totalMinutes = task.time_logs.reduce((sum, log) => sum + (log.minutes ?? 0), 0);
  const { timerValue, setTimerValue, runningTimer } = useTimer(task, user!.id);
  const { deleteTimerLog, startTimer, stopTimer } = useTasksStore();
  const [editing, setEditing] = useState<TimeLog | 'new'>();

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
                readOnly={!!runningTimer}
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
              onClick={() => setEditing('new')}
              disabled={!!runningTimer}
            >
              <IconPlus
                size={16}
                stroke={2.5}
                aria-hidden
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
        {editing && (
          <Modal
            opened
            centered
            title={editing === 'new' ? 'Log time' : 'Edit time log'}
            onClose={() => setEditing(undefined)}
            styles={{ body: { overscrollBehavior: 'contain' } }}
          >
            <LogDetails
              task={task}
              log={editing === 'new' ? undefined : editing}
              duration={timerValue}
              onClose={saved => {
                if (saved && editing === 'new') setTimerValue('');
                setEditing(undefined);
              }}
            />
          </Modal>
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
                  <Box
                    miw={0}
                    fz={14}
                  >
                    <FormLink
                      formRoute='users.edit'
                      params={timeLog.user_id}
                    >
                      {timeLog.user.name}
                    </FormLink>
                    {!isTimerRunning(timeLog) && (
                      <Text
                        size='xs'
                        c='dimmed'
                        style={{ overflowWrap: 'anywhere' }}
                      >
                        {date(timeLog.work_date ?? timeLog.created_at.slice(0, 10))}
                        {timeLog.description && ' · ' + timeLog.description}
                      </Text>
                    )}
                  </Box>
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
                    <Group
                      gap={4}
                      wrap='nowrap'
                    >
                      {can('add time log') && timeLog.user_id === user!.id && (
                        <ActionIcon
                          variant='subtle'
                          size='sm'
                          aria-label='Edit time log'
                          onClick={() => setEditing(timeLog)}
                        >
                          <IconPencil
                            size={15}
                            stroke={1.75}
                            aria-hidden
                          />
                        </ActionIcon>
                      )}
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
