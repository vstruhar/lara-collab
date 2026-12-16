import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  amount,
  dailyTotals,
  hours,
  projectTotals,
  sum,
} from '../../resources/js/pages/Reports/totals.js';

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
