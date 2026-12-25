import assert from 'node:assert/strict';
import { test } from 'node:test';
import { money } from '../../resources/js/utils/currency.ts';
import { date, time, day, dateTime } from '../../resources/js/utils/datetime.ts';
import { isImage, isViewable } from '../../resources/js/utils/file.ts';
import { removeDirectoryRow } from '../../resources/js/utils/table.ts';
import { isOverdue, subtaskChange } from '../../resources/js/utils/task.ts';
import { humanReadableTime } from '../../resources/js/utils/timer.ts';
import { getInitials, shortName, hasRoles } from '../../resources/js/utils/user.ts';
import { load } from './vite.ts';

const { move, reorder } = (await load('utils/reorder.ts')) as typeof import('@/utils/reorder');

test('monetary amounts are formatted from cents with the selected currency', () => {
  assert.equal(money(0), '$0.00');
  assert.equal(money(123456, 'EUR'), '€1,234.56');
  assert.equal(money(-5), '-$0.05');
  assert.equal(money(10000, 'USD', 0), '$100');
});

test('dates and durations distinguish the local clock from total logged hours', () => {
  const value = new Date(2026, 0, 5, 9, 3);
  assert.equal(date(value), '5. Jan 2026');
  assert.equal(day(value), 'Monday');
  assert.equal(time(value), '9:03h');
  assert.equal(dateTime(value), '5. Jan 2026 9:03h');
  assert.equal(humanReadableTime(1503), '25:03');
});

test('a task due today stays current until the next calendar day on the board', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 5, 18).getTime() });
  assert.equal(isOverdue({ due_on: '2026-01-04' }), true);
  assert.equal(isOverdue({ due_on: '2026-01-05T00:00:00.000000Z' }), false);
  assert.equal(isOverdue({ due_on: '2026-01-06' }), false);
  assert.equal(isOverdue({ due_on: null }), false);
});

test('user labels support single names, full names and both role formats', () => {
  assert.equal(getInitials('ada lovelace'), 'AL');
  assert.equal(getInitials('Lin'), 'LI');
  assert.equal(shortName('Ada Lovelace'), 'Ada L.');
  assert.equal(shortName('Lin'), 'Lin');
  assert.equal(hasRoles(null, ['client']), false);
  assert.equal(hasRoles({ roles: ['developer'] }, ['client']), false);
  assert.equal(hasRoles({ roles: [{ name: 'client' }] }, ['client']), true);
  assert.equal(hasRoles({ roles: ['client'] }, ['client']), true);
});

test('subtask history names both people on assignment changes', () => {
  const old = { name: 'Draft', assignee: { id: 1, name: 'Ada' } };
  const item = { ...old, assignee: { id: 2, name: 'Sam' } };
  assert.equal(subtaskChange({ old, new: item }), 'reassigned subtask “Draft” from Ada to Sam');
  assert.equal(
    subtaskChange({ new: { ...old, completed: true } }),
    'added completed subtask “Draft” and assigned it to Ada'
  );
});

test('preview choices support images, media and PDFs while leaving archives for download', () => {
  assert.equal(isImage({ type: 'image/webp', name: 'preview' }), true);
  assert.equal(isImage({ type: '', name: 'image.png' }), true);
  for (const name of ['brief.pdf', 'demo.mp4', 'voice.ogg']) {
    assert.equal(isViewable({ type: '', name }), true);
  }
  const archive = { type: 'application/zip', name: 'archive.zip' };
  assert.equal(isImage(archive), false);
  assert.equal(isViewable(archive), false);
});

test('reorder and cross-column moves preserve the original server snapshot', () => {
  const task = { id: 5, group_id: 1 };
  const groups = { 1: [task, { id: 6, group_id: 1 }] };
  assert.deepEqual(
    reorder(groups[1], 1, 0).map(item => item.id),
    [6, 5]
  );
  assert.deepEqual(move(groups, 1, 2, 0, 0), {
    1: [{ id: 6, group_id: 1 }],
    2: [{ id: 5, group_id: 2 }],
  });
  assert.deepEqual(groups, {
    1: [
      { id: 5, group_id: 1 },
      { id: 6, group_id: 1 },
    ],
  });
});

test('directory changes adjust counts and pagination once per visible record', () => {
  const page = {
    items: {
      data: [{ id: 1 }, { id: 2 }, { id: 3 }],
      meta: { current_page: 2, last_page: 2, from: 13, to: 15, total: 15 },
    },
    counts: { active: 15, archived: 2 },
  };
  removeDirectoryRow(page, 2, 'archive');
  removeDirectoryRow(page, 2, 'archive');
  assert.deepEqual(page.items.data, [{ id: 1 }, { id: 3 }]);
  assert.deepEqual(page.counts, { active: 14, archived: 3 });
  assert.equal(page.items.meta.to, 14);
  removeDirectoryRow(page, 3, 'filter');
  assert.deepEqual(page.counts, { active: 13, archived: 3 });
  assert.equal(page.items.meta.total, 13);
});
