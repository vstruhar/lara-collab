import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';
import axios from 'axios';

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
