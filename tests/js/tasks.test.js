import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';
import axios from 'axios';
import { completedSubtasks, subtaskChange } from '../../resources/js/utils/task.js';
import { convertToMinutes, isTimeValueValid, runningTimerFor } from '../../resources/js/utils/timer.js';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': process.cwd() + '/resources/js' } },
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { default: store } = await server.ssrLoadModule('/resources/js/hooks/store/useTasksStore.js');
const tasks = store.getState();
globalThis.route = () => '/tasks/1';
globalThis.alert = assert.fail;

test('subtask history describes combined edits and preserves the deleted title', () => {
  const draft = { name: 'Draft', assignee: null };
  const review = { name: 'Review', assignee: { id: 1, name: 'Alex' } };
  assert.equal(subtaskChange({ type: 'subtask_created', new: draft }), 'added subtask “Draft”');
  assert.equal(subtaskChange({ type: 'subtask_updated', old: draft, new: review }),
    'renamed subtask “Draft” to “Review” and assigned it to Alex');
  assert.equal(subtaskChange({ type: 'subtask_updated', old: review, new: { ...review, assignee: null } }),
    'unassigned subtask “Review” from Alex');
  assert.equal(subtaskChange({ type: 'subtask_completed', new: review }), 'completed subtask “Review”');
  assert.equal(subtaskChange({ type: 'subtask_reopened', new: review }), 'reopened subtask “Review”');
  assert.equal(subtaskChange({ type: 'subtask_deleted', old: review }), 'deleted subtask “Review”');
  assert.equal(subtaskChange({ type: 'subtasks_reordered' }), 'reordered the subtasks');
});

test('subtask progress follows drafts and live changes without completing the parent', () => {
  assert.equal(completedSubtasks([]), 0);
  assert.equal(completedSubtasks([{ completed: true }, { completed: false }]), 1);
  tasks.setTasks({ 1: [{ id: 5, group_id: 1, completed_at: null, subtasks: [] }] });
  const items = [{ id: 3, completed_at: null }, { id: 2, completed_at: '2026-12-18' }];
  tasks.updateTaskLocally(5, 'subtasks', items);
  const parent = tasks.findTask(5);
  assert.equal(completedSubtasks(parent.subtasks), 1);
  assert.deepEqual(parent.subtasks.map(item => item.id), [3, 2]);
  assert.equal(parent.completed_at, null);
});

test('manual time inputs produce positive, whole minutes', () => {
  for (const [value, minutes] of [['1.33', 80], ['0,01', 1], ['2.5', 150], ['1:20', 80], ['3', 180]]) {
    assert.equal(isTimeValueValid(value), true);
    assert.equal(convertToMinutes(value), minutes);
  }
  for (const invalid of ['0:00', '0.00', '1:60', '1.', '1.234']) {
    assert.equal(isTimeValueValid(invalid), false);
  }
});

test('timer controls only operate on the current user’s timer', () => {
  const other = { user_id: 1, timer_start: 100, minutes: null };
  const mine = { user_id: 2, timer_start: 200, minutes: null };
  assert.equal(runningTimerFor([other, mine], 2), mine);
  assert.equal(runningTimerFor([other, { ...mine, minutes: 0 }], 2), undefined);
});

test('a stopped timer replaces the running log once on other boards', () => {
  const log = { id: 5, task_id: 1, timer_start: 100, minutes: null };
  tasks.setTasks({ 2: [{ id: 1, group_id: 2, time_logs: [log] }] });
  const stopped = { ...log, timer_stop: 400, minutes: 5 };
  tasks.addTimeLogLocally(stopped);
  tasks.addTimeLogLocally(stopped);
  assert.deepEqual(tasks.findTask(1).time_logs, [stopped]);
});

test('a time entry follows a moved task even when a live update arrives before the response', async t => {
  const task = { id: 1, group_id: 2, time_logs: [] };
  const next = { id: 2, group_id: 2, time_logs: [] };
  const timeLog = { id: 3, task_id: 1, minutes: 30 };
  tasks.setTasks({ 2: [task, next], 3: [] });
  t.mock.method(axios, 'post', async () => ({ data: { timeLog } }));
  const saving = tasks.saveTimeLog(task, '0.5');
  tasks.moveTaskLocally(2, 3, [1], 1);
  tasks.addTimeLogLocally(timeLog);
  await saving;
  assert.deepEqual(tasks.findTask(1).time_logs, [timeLog]);
  assert.deepEqual(tasks.findTask(2).time_logs, []);
});

test('an emoji comment clears its draft only after a successful save', async t => {
  const task = { id: 1, project_id: 2 };
  const content = '<p>👍</p>';
  const clearDraft = t.mock.fn();
  const post = t.mock.method(axios, 'post', async () => ({ data: { comment: { content } } }));
  post.mock.mockImplementationOnce(async () => {
    throw new Error('Offline');
  });
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'alert', () => {});

  await tasks.saveComment(task, content, clearDraft);
  assert.equal(clearDraft.mock.callCount(), 0);

  await tasks.saveComment(task, content, clearDraft);
  assert.equal(clearDraft.mock.callCount(), 1);
  assert.equal(store.getState().comments[0].content, content);
});

test('clearing priority removes the indicator from the list', async t => {
  const task = { id: 1, group_id: 2, priority_id: 3, priority: { id: 3 } };
  tasks.setTasks({ 2: [task] });
  t.mock.method(axios, 'put', async () => ({ data: { value: null, relatedData: { priority: null } } }));
  await tasks.updateTaskProperty(task, 'priority_id', null);
  assert.equal(tasks.findTask(1).priority, null);
});

test('a pending rename follows a task moved to another group', async t => {
  const task = { id: 1, group_id: 2, name: 'Old' };
  tasks.setTasks({ 2: [task], 3: [] });
  t.mock.method(axios, 'put', async () => ({ data: { value: 'New' } }));
  const saved = tasks.updateTaskProperty(task, 'name', 'New');
  tasks.moveTaskLocally(2, 3, [1], 1);
  await saved;
  assert.equal(store.getState().tasks[3][0].name, 'New');
});

test('assignment updates the user displayed on the task', async t => {
  const task = { id: 1, group_id: 2, assigned_to_user: null };
  const user = { id: 4, name: 'Ada' };
  tasks.setTasks({ 2: [task] });
  t.mock.method(axios, 'put', async () => ({ data: { value: 4, relatedData: { assigned_to_user: user } } }));
  await tasks.updateTaskProperty(task, 'assigned_to_user_id', '4');
  assert.deepEqual(tasks.findTask(1).assigned_to_user, user);
});

test('a repeated group update with a string ID does not duplicate the task', () => {
  tasks.setTasks({ 2: [{ id: 1, group_id: 2 }], 3: [] });
  tasks.updateTaskLocally(1, 'group_id', 3);
  tasks.updateTaskLocally(1, 'group_id', '3');
  assert.deepEqual(store.getState().tasks[2], []);
  assert.deepEqual(store.getState().tasks[3].map(task => task.id), [1]);
});

test('loading a group keeps the opened task, other groups and local edits intact', () => {
  const first = { id: 1, group_id: 2, name: 'Edited' };
  const linked = { id: 3, group_id: 2, completed_at: '2026-12-15' };
  tasks.setTasks({ 2: [first], 5: [] }, { 2: 1, 5: 3 }, linked);
  tasks.appendTasks(2, {
    tasks: [{ ...first, name: 'Older' }, { id: 2, group_id: 2 }],
    remaining: 0,
  });
  assert.deepEqual(store.getState().tasks[2].map(task => task.id), [1, 3, 2]);
  assert.equal(tasks.findTask(1).name, 'Edited');
  assert.equal(tasks.findTask(3).completed_at, linked.completed_at);
  assert.deepEqual(store.getState().remaining, { 2: 0, 5: 3 });
});
