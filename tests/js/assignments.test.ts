import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duePeriod, filterAssignments } from '../../resources/js/pages/MyWork/Tasks/assignments.ts';

const today = '2026-01-01';

test('assigned tasks use calendar days and keep today separate from overdue', () => {
  assert.equal(duePeriod('2025-12-31T00:00:00.000000Z', today), 'overdue');
  assert.equal(duePeriod('2026-01-01T00:00:00.000000Z', today), 'today');
  assert.equal(duePeriod('2026-01-02', today), 'upcoming');
  assert.equal(duePeriod(null, today), 'undated');
});

test('search counts each date before filtering, keeps task order and omits empty projects', () => {
  const tasks = [
    { number: 7, name: 'Sign in', due_on: null, labels: [{ name: 'Mobile' }] },
    { number: 3, name: 'Review mobile styles', due_on: today, labels: [] },
    { number: 8, name: 'Launch', due_on: today, labels: [] },
  ];
  const projects = [
    { name: 'Checkout', client_company: { name: 'Acme' }, tasks },
    { name: 'Other', tasks: [] },
  ];

  const result = filterAssignments(projects, ' mobile  ACME ', 'today', today);
  assert.deepEqual(result.counts, { all: 2, today: 1, overdue: 0, upcoming: 0, undated: 1 });
  assert.deepEqual(
    result.visible.map(project => project.tasks),
    [[tasks[1]]]
  );
  assert.deepEqual(filterAssignments(projects, '#7', 'all', today).visible[0].tasks, [tasks[0]]);
  assert.deepEqual(filterAssignments(projects, '', 'all', today).visible[0].tasks, tasks);
  assert.deepEqual(filterAssignments(projects, 'checkout', 'overdue', today).visible, []);
});
