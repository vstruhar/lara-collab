import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  amount,
  dailyTotals,
  hours,
  projectTotals,
  sum,
} from '../../resources/js/pages/Reports/totals.ts';

test('each person contributes their own cost and profit, including negative margins', () => {
  const project = projectTotals([
    { total_minutes: '90', project_rate: 4000, user_rate: 2000 },
    { total_minutes: '15', project_rate: 4000, user_rate: 6000 },
  ]);
  assert.equal(project.minutes, 105);
  assert.equal(project.expense, 4500);
  assert.equal(project.people[1].profit, -500);
  assert.equal(project.profit, 2500);
});

test('hidden user rates leave only time and project data in the totals', () => {
  const row = { total_minutes: '90', project_rate: 4000 };
  const project = projectTotals([row]);
  assert.equal(project.minutes, 90);
  assert.deepEqual(project.people, [row]);
  assert.equal(project.expense, undefined);
  assert.equal(project.profit, undefined);
});

test('non-billable work contributes costs without hourly revenue', () => {
  const project = projectTotals(
    [{ total_minutes: 45, project_rate: 8000, user_rate: 3000 }],
    false
  );
  assert.equal(project.expense, 2250);
  assert.equal(project.profit, -2250);
});

test('profit and expense summaries reconcile with individual rounded charges', () => {
  const row = { total_minutes: 1, project_rate: 5000, user_rate: 1000 };
  const project = projectTotals([row, row]);
  assert.equal(project.people[0].expense, 17);
  assert.equal(project.people[0].profit, 66);
  assert.equal(project.expense, 34);
  assert.equal(project.profit, 132);
});

test('daily reports count sparse entries once and round after adding minutes', () => {
  const rows = {
    '2026-01-31': { 1: '25', 2: 15 },
    '2026-02-01': { 1: '25' },
    '2026-02-02': { 1: '10' },
  };
  const { days, totals, minutes } = dailyTotals(rows, [{ user_id: 2 }, { user_id: 1 }]);
  assert.deepEqual(totals, [15, 60]);
  assert.equal(days[0].minutes, 40);
  assert.equal(hours(minutes), '1.25 h');
  assert.equal(dailyTotals([], []).minutes, 0);
});

test('fixed prices use numeric sums and do not assume dollars for missing currencies', () => {
  const cents = sum([{ price: '990' }, { price: '1010' }], 'price');
  assert.equal(amount(cents, 'EUR'), '€20.00');
  assert.equal(amount(cents, null), '20.00');
});

test('CSV quotes names and line breaks, neutralizes formulas and preserves numbers', async () => {
  const { csv } = await import('../../resources/js/pages/Reports/csv.ts');
  assert.equal(
    csv([
      ['Name', 'Profit'],
      ['Last, "First"\nLtd', -25.5],
      ['  =1+2', null],
    ]),
    '"Name","Profit"\r\n"Last, ""First""\nLtd",-25.5\r\n"\'  =1+2",""'
  );
});
