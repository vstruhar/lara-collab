import { money } from '../../utils/currency.js';

export function hours(minutes) {
  return (minutes / 60).toFixed(2) + ' h';
}

export function sum(rows, field) {
  return rows.reduce((total, row) => total + Number(row[field]), 0);
}

export function projectTotals(rows, billable = true) {
  const project = { ...rows[0], minutes: sum(rows, 'total_minutes') };
  if (!('user_rate' in project)) return { ...project, people: rows };

  const people = rows.map(row => {
    const minutes = Number(row.total_minutes);
    const expense = Math.round((minutes * row.user_rate) / 60);
    const revenue = billable ? Math.round((minutes * row.project_rate) / 60) : 0;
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

export function dailyTotals(items, users) {
  const days = Object.entries(items).map(([date, entries]) => ({
    date,
    entries,
    minutes: Object.values(entries).reduce((total, value) => total + Number(value), 0),
  }));
  const totals = users.map(user =>
    days.reduce((total, day) => total + Number(day.entries[user.user_id] ?? 0), 0)
  );
  return { days, totals, minutes: sum(days, 'minutes') };
}

export function amount(value, currency) {
  return currency ? money(value, currency) : (Number(value) / 100).toFixed(2);
}
