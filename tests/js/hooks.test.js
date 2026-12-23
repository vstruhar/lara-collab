import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, mount, router } from './dom.js';
import { load } from './vite.js';

const { default: navigation } = await load('layouts/navigation.js');
const { default: useAuthorization } = await load('hooks/useAuthorization.js');
const { default: useRoles } = await load('hooks/useRoles.js');
const { default: useTaskFilters } = await load('hooks/useTaskFilters.js');
const { default: useSorting } = await load('hooks/useSorting.js');
const { default: useTimer } = await load('hooks/useTimer.js');
const { default: useForm } = await load('hooks/useForm.js');
const { default: useImageLoader } = await load('hooks/useImageLoader.js');
const { default: usePreferences } = await load('hooks/usePreferences.js');

function renderHook(t, hook, props) {
  let value;
  mount(
    t,
    () => {
      value = hook();
      return null;
    },
    props
  );
  return () => value;
}

test('navigation removes inaccessible groups and highlights only permitted links', t => {
  globalThis.route = name => name || { current: pattern => pattern === 'settings.roles.*' };
  const user = { roles: ['developer'], permissions: ['view projects', 'view roles'] };
  const permissions = renderHook(t, useAuthorization, { auth: { user } })();
  assert.equal(permissions.isAdmin(), false);
  const [workspace, management] = navigation(permissions.can);
  assert.deepEqual(
    workspace.items.map(item => item.label),
    ['Dashboard', 'Projects']
  );
  assert.deepEqual(
    management.items.map(item => item.label),
    ['Settings']
  );
  assert.equal(management.items[0].active, true);
  assert.deepEqual(
    management.items[0].links.map(item => item.label),
    ['Roles']
  );
  assert.deepEqual(
    navigation(() => false).map(section => section.label),
    ['Workspace']
  );
});

test('role dropdowns exclude reserved roles without changing the remaining role colors', t => {
  const roles = ['admin', 'qa engineer', 'client'].map(name => ({ name }));
  const values = renderHook(t, useRoles, { shared: { roles } })();
  const color = values.getColor('qa engineer');
  assert.deepEqual(values.getDropdownValues({ except: ['admin', 'client'] }), [
    { value: 'qa engineer', label: 'Qa engineer' },
  ]);
  assert.ok(color);
  assert.equal(values.getColor('qa engineer'), color);
});

test('board filters preserve typed IDs, unrelated selections and priority order', t => {
  window.history.replaceState(
    {},
    '',
    '/board?groups[0]=8&groups[1]=2&overdue=true&sort[priority]=asc'
  );
  const get = t.mock.method(router, 'get', () => {});
  const current = renderHook(t, useTaskFilters)();
  assert.equal(current.hasFilters, true);
  assert.equal(current.prioritySort, 'asc');
  assert.deepEqual(current.filters.groups, [8, 2]);
  current.toggleArrayFilter('groups', 8);
  current.toggleArrayFilter('labels', 3);
  current.toggleValueFilter('overdue', true);
  current.clearPrioritySort();
  const queries = get.mock.calls.map(call => call.arguments[1]);
  assert.deepEqual(queries[0], { groups: [2], overdue: true, 'sort[priority]': 'asc' });
  assert.deepEqual(queries[1].labels, [3]);
  assert.deepEqual(queries[2], { groups: [8, 2], 'sort[priority]': 'asc' });
  assert.deepEqual(queries[3], { groups: [8, 2], overdue: true });
  assert.deepEqual(get.mock.calls[0].arguments[2], {
    preserveScroll: true,
    preserveState: true,
    replace: true,
  });
});

test('sorting alone is not an active board filter', t => {
  window.history.replaceState({}, '', '/board?sort[priority]=desc');
  const get = t.mock.method(router, 'get', () => {});
  const current = renderHook(t, useTaskFilters)();
  assert.equal(current.hasFilters, false);
  current.sortHighToLow();
  current.sortLowToHigh();
  current.toggleValueFilter('status', 'completed');
  assert.deepEqual(
    get.mock.calls.map(call => call.arguments[1]),
    [
      { 'sort[priority]': 'asc' },
      { 'sort[priority]': 'desc' },
      { 'sort[priority]': 'desc', status: 'completed' },
    ]
  );
});

test('column sorting restores the query, reverses the current field and resets on field changes', t => {
  globalThis.route = () => ({ params: { sort: { name: 'desc' } } });
  const sort = t.mock.fn();
  const state = renderHook(t, () => useSorting(sort));
  assert.deepEqual(state().slice(0, 2), ['name', true]);
  for (const field of ['name', 'name', 'rate']) act(() => state()[2](field));
  assert.deepEqual(
    sort.mock.calls.map(call => call.arguments[0].sort),
    [{ name: 'asc' }, { name: 'desc' }, { rate: 'asc' }]
  );
});

test('running timer rounds elapsed seconds for the signed-in user and ticks across the hour', t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 10000000 });
  const running = { timer_start: 6431, minutes: null, user_id: 4 };
  const timer = renderHook(t, () =>
    useTimer({ time_logs: [{ ...running, user_id: 1 }, running] }, 4)
  );
  assert.equal(timer().timerValue, '0:59');
  act(() => t.mock.timers.tick(1000));
  assert.equal(timer().timerValue, '1:00');
  assert.equal(timer().runningTimer, running);
});

test('form updates clear only the edited field error and keep selected arrays stable', t => {
  const state = renderHook(t, () => useForm('post', '/save', { name: '', labels: [1, 2] }));
  const labels = state()[0].data.labels;
  act(() => {
    state()[0].setError({ name: 'Required', labels: 'Invalid' });
  });
  act(() => state()[2]('name', 'New title'));
  assert.equal(state()[0].data.name, 'New title');
  assert.equal(state()[0].data.labels, labels);
  assert.deepEqual(state()[0].errors, { labels: 'Invalid' });
  act(() => state()[2]({ name: 'Reset', labels: [] }));
  assert.deepEqual(state()[0].errors, {});
});

test('image loading detaches callbacks on cleanup and can recover from an error', t => {
  let image;
  globalThis.Image = class {
    constructor() {
      image = this;
    }
  };
  t.after(() => {
    delete globalThis.Image;
  });
  const state = renderHook(t, useImageLoader);
  const cancel = state().loadImage('/one');
  cancel();
  assert.equal(image.onload, null);
  assert.equal(image.onerror, null);
  state().loadImage('/missing');
  act(() => image.onerror());
  assert.ok(state().error);
  state().loadImage('/working');
  act(() => image.onload());
  assert.equal(state().error, null);
  assert.equal(state().image.src, '/working');
  assert.equal(state().loading, false);
});

test('the selected task view loads from and persists to browser storage', t => {
  window.localStorage.setItem('tasks-view', JSON.stringify('kanban'));
  t.after(() => window.localStorage.clear());
  const state = renderHook(t, usePreferences);
  assert.equal(state().tasksView, 'kanban');
  act(() => state().setTasksView('list'));
  assert.equal(JSON.parse(window.localStorage.getItem('tasks-view')), 'list');
});
