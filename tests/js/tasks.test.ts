import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { load } from './vite.ts';
import axios from 'axios';
import { completedSubtasks, subtaskChange } from '../../resources/js/utils/task.ts';
import {
  convertToMinutes,
  isTimeValueValid,
  runningTimerFor,
} from '../../resources/js/utils/timer.ts';

const { default: store } = await load('hooks/store/useTasksStore.ts');
const tasks = store.getState();
Object.assign(globalThis, { route: () => '/tasks/1' });
globalThis.alert = assert.fail;

beforeEach(() => store.setState(store.getInitialState()));

test('subtask history describes combined edits and preserves the deleted title', () => {
  const draft = { name: 'Draft', assignee: null };
  const review = { name: 'Review', assignee: { id: 1, name: 'Alex' } };
  assert.equal(subtaskChange({ type: 'subtask_created', new: draft }), 'added subtask “Draft”');
  assert.equal(
    subtaskChange({ type: 'subtask_updated', old: draft, new: review }),
    'renamed subtask “Draft” to “Review” and assigned it to Alex'
  );
  assert.equal(
    subtaskChange({ type: 'subtask_updated', old: review, new: { ...review, assignee: null } }),
    'unassigned subtask “Review” from Alex'
  );
  assert.equal(
    subtaskChange({ type: 'subtask_completed', new: review }),
    'completed subtask “Review”'
  );
  assert.equal(
    subtaskChange({ type: 'subtask_reopened', new: review }),
    'reopened subtask “Review”'
  );
  assert.equal(subtaskChange({ type: 'subtask_deleted', old: review }), 'deleted subtask “Review”');
  assert.equal(subtaskChange({ type: 'subtasks_reordered' }), 'reordered the subtasks');
});

test('subtask progress follows drafts and live changes without completing the parent', () => {
  assert.equal(completedSubtasks([]), 0);
  assert.equal(completedSubtasks([{ completed: true }, { completed: false }]), 1);
  tasks.setTasks({ 1: [{ id: 5, group_id: 1, completed_at: null, subtasks: [] }] });
  const items = [
    { id: 3, completed_at: null },
    { id: 2, completed_at: '2026-12-18' },
  ];
  tasks.updateTaskLocally(5, 'subtasks', items);
  const parent = tasks.findTask(5);
  assert.equal(completedSubtasks(parent.subtasks), 1);
  assert.deepEqual(
    parent.subtasks.map((item: { id: number }) => item.id),
    [3, 2]
  );
  assert.equal(parent.completed_at, null);
});

test('manual time inputs produce positive, whole minutes', () => {
  for (const [value, minutes] of [
    ['1.33', 80],
    ['0,01', 1],
    ['2.5', 150],
    ['1:20', 80],
    ['3', 180],
  ] as const) {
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
  const edited = { ...stopped, minutes: 60, description: 'Team call' };
  tasks.addTimeLogLocally(edited);
  assert.deepEqual(tasks.findTask(1).time_logs, [edited]);
});

test('a time entry follows a moved task even when a live update arrives before the response', async t => {
  const task = { id: 1, group_id: 2, time_logs: [] };
  const next = { id: 2, group_id: 2, time_logs: [] };
  const timeLog = { id: 3, task_id: 1, minutes: 30 };
  tasks.setTasks({ 2: [task, next], 3: [] });
  t.mock.method(axios, 'request', async () => ({ data: { timeLog } }));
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
  t.mock.method(axios, 'put', async () => ({
    data: { value: null, relatedData: { priority: null } },
  }));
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
  t.mock.method(axios, 'put', async () => ({
    data: { value: 4, relatedData: { assigned_to_user: user } },
  }));
  await tasks.updateTaskProperty(task, 'assigned_to_user_id', '4');
  assert.deepEqual(tasks.findTask(1).assigned_to_user, user);
});

test('a repeated group update with a string ID does not duplicate the task', () => {
  tasks.setTasks({ 2: [{ id: 1, group_id: 2 }], 3: [] });
  tasks.updateTaskLocally(1, 'group_id', 3);
  tasks.updateTaskLocally(1, 'group_id', '3');
  assert.deepEqual(store.getState().tasks[2], []);
  assert.deepEqual(
    store.getState().tasks[3].map((task: { id: number }) => task.id),
    [1]
  );
});

test('loading a group keeps the opened task, other groups and local edits intact', () => {
  const first = { id: 1, group_id: 2, name: 'Edited' };
  const linked = { id: 3, group_id: 2, completed_at: '2026-12-15' };
  tasks.setTasks({ 2: [first], 5: [] }, { 2: 1, 5: 3 }, linked);
  tasks.appendTasks(2, {
    tasks: [
      { ...first, name: 'Older' },
      { id: 2, group_id: 2 },
    ],
    remaining: 0,
  });
  assert.deepEqual(
    store.getState().tasks[2].map((task: { id: number }) => task.id),
    [1, 3, 2]
  );
  assert.equal(tasks.findTask(1).name, 'Edited');
  assert.equal(tasks.findTask(3).completed_at, linked.completed_at);
  assert.deepEqual(store.getState().remaining, { 2: 0, 5: 3 });
});

test('a late page or opened task cannot duplicate a card moved into another group', () => {
  const task = { id: 1, group_id: 2 };
  const moved = { ...task, group_id: 3 };
  const next = { id: 2, group_id: 2 };
  tasks.setTasks({ 2: [], 3: [moved] }, { 2: 1 }, task);
  tasks.appendTasks(2, { tasks: [task, next, next], remaining: 0 });
  assert.deepEqual(store.getState().tasks, { 2: [next], 3: [moved] });
  assert.equal(store.getState().remaining[2], 0);
});

test('a replayed move keeps the destination task and merges partially loaded order', () => {
  const item = { id: 1, group_id: 2 };
  tasks.setTasks({
    2: [item],
    3: [
      { id: 7, group_id: 3 },
      { id: 8, group_id: 3 },
    ],
  });
  for (let delivery = 0; delivery < 2; delivery++) {
    tasks.moveTaskLocally(2, 3, ['8', '1', '1', '999'], 1);
    assert.deepEqual(
      store.getState().tasks[3].map((task: { id: number }) => task.id),
      [8, 1, 7]
    );
    assert.deepEqual(store.getState().tasks[2], []);
  }
});

test('upload responses follow a moved task and deduplicate an earlier broadcast', async t => {
  const saved = { id: 4, task_id: 1 };
  const task = { id: 1, group_id: 2, project_id: 3, attachments: [saved] };
  const next = { ...task, id: 2, attachments: [] };
  const file = { name: 'paper.pdf' };
  const uploaded = [
    { id: 5, task_id: 1 },
    { id: 6, task_id: 1 },
  ];
  tasks.setTasks({ 2: [task, next] });
  const post = t.mock.method(axios, 'postForm', async () => ({ data: { files: uploaded } }));
  const saving = tasks.uploadAttachments(task, [saved, file]);
  tasks.moveTaskLocally(2, 3, [1], 1);
  tasks.addAttachmentsLocally([uploaded[0]]);
  await saving;
  assert.deepEqual(post.mock.calls[0].arguments[1], { attachments: [file] });
  assert.deepEqual(tasks.findTask(1).attachments, [saved, ...uploaded]);
  assert.deepEqual(tasks.findTask(2).attachments, []);
});

test('removing a file after a move updates the original task by ID', async t => {
  const task = { id: 1, group_id: 2, project_id: 3, attachments: [{ id: 4 }, { id: 5 }] };
  tasks.setTasks({ 2: [task, { ...task, id: 2, attachments: [] }] });
  t.mock.method(axios, 'delete', async () => {});
  const removing = tasks.deleteAttachment(task, 0);
  tasks.moveTaskLocally(2, 3, [1], 1);
  await removing;
  assert.deepEqual(tasks.findTask(1).attachments, [{ id: 5 }]);
});

test('history ignores stale responses and appends only subsequent pages', async t => {
  const first = Promise.withResolvers<{ data: { data: { id: number }[]; has_more: boolean } }>();
  const finish = t.mock.fn();
  const current = { id: 2, project_id: 1 };
  const get = t.mock.method(
    axios,
    'get',
    async (_: string, { params }: { params: { page: number } }) => ({
      data: { data: [{ id: params.page }], has_more: params.page === 1 },
    })
  );
  get.mock.mockImplementationOnce(() => first.promise);
  const stale = tasks.fetchHistory({ id: 1, project_id: 1 }, 1, finish);
  await tasks.fetchHistory(current, 1);
  assert.equal(store.getState().historyHasMore, true);
  first.resolve({ data: { data: [{ id: 99 }], has_more: false } });
  await stale;
  assert.equal(finish.mock.callCount(), 0);
  await tasks.fetchHistory(current, 2, finish);
  assert.equal(finish.mock.callCount(), 1);
  assert.deepEqual(store.getState().history, [{ id: 1 }, { id: 2 }]);
  assert.equal(store.getState().historyHasMore, false);
});

test('a late discussion response cannot overwrite comments for the newly opened task', async t => {
  const first = Promise.withResolvers<{ data: { id: number; task_id: number }[] }>();
  const get = t.mock.method(axios, 'get', async () => ({ data: [{ id: 2, task_id: 2 }] }));
  get.mock.mockImplementationOnce(() => first.promise);
  const finish = t.mock.fn();
  const old = tasks.fetchComments({ id: 1 }, finish);
  await tasks.fetchComments({ id: 2 }, finish);
  first.resolve({ data: [{ id: 1, task_id: 1 }] });
  await old;
  assert.deepEqual(store.getState().comments, [{ id: 2, task_id: 2 }]);
});

test('timer start, stop and delete stay in sync with live updates', async t => {
  const task = { id: 1, group_id: 2, project_id: 9, time_logs: [] };
  const running = { id: 7, task_id: 1, timer_start: 10, minutes: null };
  const stopped = { ...running, minutes: 5, timer_stop: 310 };
  tasks.setTasks({ 2: [task] });
  const post = t.mock.method(
    axios,
    'post',
    async (): Promise<{ data: { timeLog: typeof running | typeof stopped } }> => ({
      data: { timeLog: stopped },
    })
  );
  post.mock.mockImplementationOnce(async () => ({ data: { timeLog: running } }));
  t.mock.method(axios, 'delete', async () => {});
  await tasks.startTimer(task);
  assert.deepEqual(tasks.findTask(1).time_logs, [running]);
  await tasks.stopTimer(task, 7);
  tasks.addTimeLogLocally(running);
  assert.deepEqual(tasks.findTask(1).time_logs, [stopped]);
  await tasks.deleteTimerLog(task, 7);
  assert.deepEqual(tasks.findTask(1).time_logs, []);
});

test('discussion loading preserves live arrivals without repeating overlapping comments', async t => {
  const comment = { id: 1, task_id: 7 };
  const latest = { id: 2, task_id: 7 };
  t.mock.method(axios, 'get', async () => ({ data: [comment] }));
  const loading = tasks.fetchComments({ id: 7 }, () => {});
  tasks.addCommentLocally(comment);
  tasks.addCommentLocally(latest);
  await loading;
  assert.deepEqual(store.getState().comments, [latest, comment]);
});

test('a delayed comment save never appears in a different discussion', async t => {
  const request = Promise.withResolvers();
  t.mock.method(axios, 'post', () => request.promise);
  t.mock.method(axios, 'get', async () => ({ data: [] }));
  const clearing = t.mock.fn();
  const saving = tasks.saveComment({ id: 1 }, 'Old task', clearing);
  await tasks.fetchComments({ id: 2 }, () => {});
  request.resolve({ data: { comment: { id: 1, task_id: 1 } } });
  await saving;
  assert.deepEqual(store.getState().comments, []);
  assert.equal(clearing.mock.callCount(), 0);
});
