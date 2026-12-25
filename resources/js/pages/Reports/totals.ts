import { money } from '../../utils/currency.ts';

type Numeric = number | string;
export type DailyEntries = Record<string, Record<number, Numeric>>;
type Rates = { total_minutes: Numeric; user_rate?: number | null; project_rate: number | null };
export type LoggedTime = Rates & {
  project_id: number;
  project_name: string;
  company: string | null;
  currency: string | null;
  user_id: number;
  user_name: string;
};
type Costs = { expense?: number; profit?: number };
export type ProjectTotals<T extends Rates = LoggedTime> = T &
  Costs & { minutes: number; people: (T & Costs)[] };
export type FixedTotal = {
  user_id: number | null;
  user_name: string;
  currency: string | null;
  total_fixed_price: Numeric | null;
  total_tasks: Numeric;
};

export function hours(minutes: Numeric) {
  return (Number(minutes) / 60).toFixed(2) + ' h';
}

export function sum<T>(rows: T[], field: keyof T) {
  return rows.reduce((total, row) => total + Number(row[field]), 0);
}

export function projectTotals<T extends Rates>(rows: T[], billable = true): ProjectTotals<T> {
  const project = { ...rows[0], minutes: sum(rows, 'total_minutes') };
  if (!('user_rate' in project)) return { ...project, people: rows };

  const people = rows.map(row => {
    const minutes = Number(row.total_minutes);
    const expense = Math.round((minutes * Number(row.user_rate)) / 60);
    const revenue = billable ? Math.round((minutes * Number(row.project_rate)) / 60) : 0;
    return {
      ...row,
      expense,
      profit: revenue - expense,
    };
  });
  return {
    ...project,
    people,
    expense: sum(people, 'expense'),
    profit: sum(people, 'profit'),
  };
}

export function dailyTotals(items: DailyEntries | [], users: { user_id: number }[]) {
  const days = Object.entries<Record<number, Numeric>>(items).map(([date, entries]) => ({
    date,
    entries,
    minutes: Object.values(entries).reduce<number>((total, value) => total + Number(value), 0),
  }));
  const totals = users.map(user =>
    days.reduce((total, day) => total + Number(day.entries[user.user_id] ?? 0), 0)
  );
  return { days, totals, minutes: sum(days, 'minutes') };
}

export function amount(value: Numeric | null | undefined, currency: string | null) {
  return currency ? money(Number(value), currency) : (Number(value) / 100).toFixed(2);
}
