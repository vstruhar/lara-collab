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
  Group,
  Menu,
  Modal,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconDots,
  IconPencil,
  IconPlus,
  IconPlayerPlay,
  IconPlayerStopFilled,
  IconStopwatch,
  IconTrash,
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

export default function Timer({ task }: { task: Task }) {
  const {
    auth: { user },
    activeTimers = [],
  } = usePage<Board & { activeTimers: ActiveTimer[] }>().props;
  const { timerValue, setTimerValue, runningTimer } = useTimer(task, user!.id);
  const { deleteTimerLog, startTimer, stopTimer } = useTasksStore();
  const [opened, { open, close }] = useDisclosure();
  const [editing, setEditing] = useState<TimeLog>();
  const [pending, setPending] = useState(false);
  const canAdd = can('add time log');
  const canDelete = can('delete time log');
  const timerLabel = runningTimer ? 'Stop timer' : 'Start timer';
  const TimerIcon = runningTimer ? IconPlayerStopFilled : IconPlayerPlay;
  const logs = can('view time logs')
    ? task.time_logs.filter(log => !canAdd || log.id !== runningTimer?.id)
    : [];
  const totalMinutes = logs.reduce((sum, log) => sum + (log.minutes ?? 0), 0);

  function openLog(log?: TimeLog) {
    setEditing(log);
    open();
  }

  async function toggleTimer() {
    setPending(true);
    try {
      if (runningTimer) await stopTimer(task, runningTimer.id);
      else await startTimer(task);
      router.reload({ only: ['activeTimers'] });
    } finally {
      setPending(false);
    }
  }

  function start() {
    const other = activeTimers.find(timer => timer.task_id !== task.id);
    if (!other) return toggleTimer();
    openConfirmModal({
      type: 'warning',
      title: 'Start another timer?',
      content: `You’re already tracking time on “${other.name}”. Both timers will keep running.`,
      confirmLabel: 'Start anyway',
      onConfirm: toggleTimer,
    });
  }

  return (
    <section
      className={classes.container}
      aria-label='Time tracking'
    >
      <Stack
        gap={10}
        className={classes.header}
      >
        <Group
          gap={7}
          wrap='nowrap'
        >
          <IconStopwatch
            size={18}
            aria-hidden
          />
          <Text
            size='sm'
            fw={600}
            flex={1}
          >
            Time tracking
          </Text>
          {logs.length > 0 && (
            <Text
              component='output'
              fw={600}
              aria-label='Total time logged'
            >
              {humanReadableTime(totalMinutes)}h
            </Text>
          )}
        </Group>
        {canAdd && (
          <Group
            gap={8}
            wrap='nowrap'
          >
            <Tooltip
              label={timerLabel}
              openDelay={250}
              withArrow
            >
              <ActionIcon
                size={36}
                color={runningTimer ? 'red' : 'blue'}
                aria-label={timerLabel}
                loading={pending}
                onClick={runningTimer ? toggleTimer : start}
              >
                <TimerIcon
                  size={18}
                  aria-hidden
                />
              </ActionIcon>
            </Tooltip>
            {runningTimer ? (
              <>
                <Text
                  role='timer'
                  fw={600}
                  fz={18}
                  flex={1}
                  ta='center'
                >
                  {timerValue}
                </Text>
                <Text
                  className={classes.running}
                  size='sm'
                  fw={500}
                >
                  Running
                </Text>
              </>
            ) : (
              <>
                <TextInput
                  aria-label='Time to log'
                  placeholder='0:00'
                  className={classes.input}
                  error={!!timerValue && !isTimeValueValid(timerValue)}
                  value={timerValue}
                  onChange={event => {
                    if (/^[\d.,:]*$/.test(event.currentTarget.value)) {
                      setTimerValue(event.currentTarget.value);
                    }
                  }}
                />
                <Button
                  variant='default'
                  disabled={pending}
                  leftSection={
                    <IconPlus
                      size={16}
                      aria-hidden
                    />
                  }
                  onClick={() => openLog()}
                >
                  Log time
                </Button>
              </>
            )}
          </Group>
        )}
      </Stack>
      <Modal
        opened={opened}
        centered
        title={editing ? 'Edit time log' : 'Log time'}
        closeButtonProps={{ 'aria-label': 'Close dialog' }}
        onClose={close}
        styles={{ body: { overscrollBehavior: 'contain' } }}
      >
        <LogDetails
          key={editing?.id}
          task={task}
          log={editing}
          duration={timerValue}
          onClose={saved => {
            if (saved && !editing) setTimerValue('');
            close();
          }}
        />
      </Modal>
      {logs.length > 0 && (
        <ul className={classes.list}>
          {logs.map((log, index) => {
            const running = isTimerRunning(log);
            const workDate = date(log.work_date ?? log.created_at.slice(0, 10));
            return (
              <li
                key={log.id}
                className={classes.entry}
              >
                <Box pe={8}>
                  {!running && (
                    <Text
                      size='sm'
                      fw={500}
                    >
                      {workDate}
                    </Text>
                  )}
                  <FormLink
                    formRoute='users.edit'
                    params={log.user_id}
                  >
                    {log.user.name}
                  </FormLink>
                </Box>
                {running ? (
                  <Text
                    className={classes.running}
                    size='sm'
                    fw={500}
                  >
                    Running
                  </Text>
                ) : (
                  <Tooltip
                    label={dateTime(log.created_at)}
                    openDelay={250}
                    withArrow
                  >
                    <Text
                      size='sm'
                      fw={600}
                      ta='end'
                    >
                      {humanReadableTime(log.minutes ?? 0)}h
                    </Text>
                  </Tooltip>
                )}
                {!running && log.user_id === user!.id && (canAdd || canDelete) && (
                  <Menu
                    position='bottom-end'
                    floatingStrategy='fixed'
                  >
                    <Menu.Target>
                      <ActionIcon
                        aria-label={`Actions for time log ${index + 1}, ${workDate}`}
                        variant='subtle'
                        color='gray'
                        size={32}
                      >
                        <IconDots
                          size={18}
                          aria-hidden
                        />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown className={classes.menu}>
                      {canAdd && (
                        <Menu.Item
                          leftSection={
                            <IconPencil
                              size={16}
                              aria-hidden
                            />
                          }
                          onClick={() => openLog(log)}
                        >
                          Edit time log
                        </Menu.Item>
                      )}
                      {canDelete && (
                        <Menu.Item
                          color='red'
                          c='var(--danger)'
                          leftSection={
                            <IconTrash
                              size={16}
                              aria-hidden
                            />
                          }
                          onClick={() => deleteTimerLog(task, log.id)}
                        >
                          Remove time log
                        </Menu.Item>
                      )}
                    </Menu.Dropdown>
                  </Menu>
                )}
                {log.description && (
                  <Text
                    className={classes.description}
                    size='xs'
                    c='dimmed'
                  >
                    {log.description}
                  </Text>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
