type Log = { minutes: number | null; timer_start: number | null };
export const humanReadableTime = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

export function convertToMinutes(value: string) {
  if (value.includes(':')) {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  }
  return Math.round(Number(value.replace(',', '.')) * 60);
}

export const isTimeValueValid = (value: string) =>
  /^(?:\d{1,4}:[0-5]\d|\d{1,4}(?:[.,]\d{1,2})?)$/.test(value) &&
  convertToMinutes(value) > 0 &&
  convertToMinutes(value) <= 65535;

export const isTimerRunning = (log: Log) => log.minutes === null && log.timer_start != null;

export const runningTimerFor = <T extends Log & { user_id: number }>(logs: T[], userId: number) =>
  logs.find(
    (log): log is T & { timer_start: number } => log.user_id === userId && isTimerRunning(log)
  );
