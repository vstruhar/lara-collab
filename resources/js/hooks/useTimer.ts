import type { Task } from '@/types';
import { humanReadableTime, runningTimerFor } from '@/utils/timer';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';

export default function useTimer(task: Pick<Task, 'time_logs'>, userId: number) {
  const [draft, setTimerValue] = useState('');
  const [now, setNow] = useState(() => dayjs().unix());
  const runningTimer = runningTimerFor(task.time_logs, userId);
  const start = runningTimer?.timer_start;

  useEffect(() => {
    if (start == null) return;
    const interval = setInterval(() => setNow(dayjs().unix()), 1000);
    return () => clearInterval(interval);
  }, [start]);

  const timerValue = runningTimer
    ? humanReadableTime(Math.max(0, Math.round((now - runningTimer.timer_start) / 60)))
    : draft;
  return { timerValue, setTimerValue, runningTimer };
}
