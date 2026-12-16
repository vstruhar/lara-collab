export const humanReadableTime = minutes =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

export function convertToMinutes(value) {
  if (value.includes(':')) {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  }
  return Math.round(Number(value.replace(',', '.')) * 60);
}

export const isTimeValueValid = value =>
  /^(?:\d{1,2}:[0-5]\d|\d{1,3}(?:[.,]\d{1,2})?)$/.test(value) && convertToMinutes(value) > 0;

export const isTimerRunning = log => log.minutes === null && log.timer_start != null;

export const runningTimerFor = (logs, userId) =>
  logs.find(log => log.user_id === userId && isTimerRunning(log));
