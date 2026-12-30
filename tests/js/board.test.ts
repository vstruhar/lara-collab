import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { beforeEach, test } from 'node:test';
import axios from 'axios';
import { act, h, mount, router } from './dom.ts';
import { load } from './vite.ts';

const { default: useWebSockets } = (await load(
  'hooks/useWebSockets.ts'
)) as typeof import('@/hooks/useWebSockets');
const { default: store } = await load('hooks/store/useTasksStore.ts');
const { default: groups } = await load('hooks/store/useTaskGroupsStore.ts');
const { default: drawer } = await load('hooks/store/useTaskDrawerStore.ts');
const { default: inbox } = await load('hooks/store/useNotificationsStore.ts');
const { default: Header } = await load('pages/Projects/Tasks/Index/Header.tsx');
const { default: TaskCard } = await load('pages/Projects/Tasks/Index/Task/TaskCard.tsx');
const { default: TaskRow } = await load('pages/Projects/Tasks/Index/Task/TaskRow.tsx');
const { DragDropContext, Droppable } = await import('@hello-pangea/dnd');

const task = { id: 7, project_id: 1, group_id: 2, name: 'Review', order_column: 2 };
const channel = 'App.Models.Project.1';

beforeEach(() => {
  for (const state of [store, groups, drawer, inbox]) state.setState(state.getInitialState());
  store.getState().setTasks({ 2: [task] });
  groups.getState().setGroups([{ id: 2, order_column: 2 }]);
  Object.assign(globalThis, {
    route: (name?: string, ids?: unknown) =>
      name ? '/' + name + '/' + [ids].flat().join('/') : { params: { project: 1 } },
  });
});

function connect(t: TestContext, roles: (string | { name: string })[]) {
  const channels: Record<string, EventEmitter> = {};
  const leave = t.mock.fn();
  Object.assign(window, {
    Echo: {
      private(name: string) {
        const events = Object.assign(new EventEmitter(), {
          listen: EventEmitter.prototype.on,
          notification(this: EventEmitter, callback: () => void) {
            return this.on('notification', callback);
          },
        });
        channels[name] = events;
        return events;
      },
      leave,
    },
  });
  let sockets!: ReturnType<typeof useWebSockets>;
  mount(
    t,
    () => {
      sockets = useWebSockets();
      return null;
    },
    { auth: { user: { id: 3, roles, permissions: ['view comments'] } } }
  );
  return { sockets, channels, leave };
}

test('clients lose the open task and keep board filters when it becomes hidden', t => {
  const { sockets, channels, leave } = connect(t, ['client']);
  const disconnect = sockets.initProjectWebSocket({ id: 1 });
  assert.deepEqual(Object.keys(channels), [channel]);
  window.history.replaceState({}, '', '/board?overdue=true');
  act(() => drawer.getState().openEditTask(task));
  assert.equal(location.pathname + location.search, '/projects.tasks.open/1/7?overdue=true');
  act(() => {
    channels[channel].emit('Task\\TaskVisibilityChanged', { hidden: true, taskId: 7 });
  });
  assert.equal(store.getState().findTask(7), null);
  assert.equal(drawer.getState().edit.opened, false);
  assert.equal(location.pathname + location.search, '/projects.tasks/1?overdue=true');
  act(() => {
    channels[channel].emit('Task\\TaskVisibilityChanged', { hidden: false, task });
  });
  assert.deepEqual(store.getState().findTask(7), task);
  disconnect();
  assert.deepEqual(
    leave.mock.calls.map(call => call.arguments[0]),
    [channel]
  );
});

test('staff receive private changes and only the open task’s comments, once per ID', t => {
  const { sockets, channels, leave } = connect(t, ['developer']);
  const disconnect = sockets.initProjectWebSocket({ id: 1 });
  const internal = channels[channel + '.internal'];
  const comment = { id: 4, task_id: 7, content: 'Ready' };
  act(() => {
    internal.emit('Task\\CommentCreated', { comment: { ...comment, id: 1 } });
    drawer.getState().openEditTask(task);
    internal.emit('Task\\CommentCreated', { comment: { id: 2, task_id: 8 } });
    channels[channel + '.team-comments'].emit('Task\\CommentCreated', { comment });
    channels[channel].emit('Task\\CommentCreated', { comment: { ...comment, id: '4' } });
    internal.emit('Task\\TaskUpdated', { taskId: 7, property: 'name', value: 'Done' });
  });
  assert.deepEqual(store.getState().comments, [comment]);
  assert.equal(store.getState().findTask(7).name, 'Done');
  disconnect();
  assert.deepEqual(
    leave.mock.calls.map(call => call.arguments[0]),
    [channel, channel + '.internal', channel + '.team-comments']
  );
});

test('restored groups merge loaded work in column order and disappear from the archive', t => {
  const { sockets, channels } = connect(t, [{ name: 'client' }]);
  sockets.initProjectWebSocket({ id: 1 });
  const group = { id: 1, order_column: 1, name: 'First' };
  const other = { ...task, group_id: 1, id: 9, order_column: 1 };
  const restored = { taskGroup: group, tasks: [other] };
  act(() => {
    channels[channel].emit('TaskGroup\\TaskGroupRestored', restored);
    channels[channel].emit('TaskGroup\\TaskGroupRestored', restored);
  });
  assert.deepEqual(
    groups.getState().groups.map((group: { id: number }) => group.id),
    [1, 2]
  );
  assert.deepEqual(store.getState().tasks, { 1: [other], 2: [task] });
  Object.assign(globalThis, { route: () => ({ params: { archived: 1 } }) });
  act(() => {
    channels[channel].emit('TaskGroup\\TaskGroupRestored', restored);
  });
  assert.deepEqual(
    groups.getState().groups.map((group: { id: number }) => group.id),
    [2]
  );
});

test('late creation and restoration events keep a moved task in its current group', t => {
  const { sockets, channels } = connect(t, ['client']);
  sockets.initProjectWebSocket({ id: 1 });
  act(() => {
    channels[channel].emit('Task\\TaskGroupChanged', {
      fromGroupId: 2,
      toGroupId: 3,
      taskIds: [7],
      taskId: 7,
    });
    channels[channel].emit('Task\\TaskCreated', { task });
    channels[channel].emit('Task\\TaskRestored', { groupId: 2, task });
    channels[channel].emit('TaskGroup\\TaskGroupRestored', { taskGroup: { id: 2 }, tasks: [task] });
    channels[channel].emit('Task\\TaskRestored', { groupId: 2, task: { ...task, id: 8 } });
  });
  assert.deepEqual(store.getState().tasks, {
    2: [{ ...task, id: 8 }],
    3: [{ ...task, group_id: 3 }],
  });
});

test('the archive excludes new and newly visible work and drops restored tasks', t => {
  const { sockets, channels } = connect(t, ['client']);
  sockets.initProjectWebSocket({ id: 1 });
  Object.assign(globalThis, { route: () => ({ params: { archived: 1 } }) });
  act(() => {
    channels[channel].emit('Task\\TaskCreated', { task: { ...task, id: 8 } });
    channels[channel].emit('Task\\TaskVisibilityChanged', {
      hidden: false,
      task: { ...task, id: 9 },
    });
    channels[channel].emit('TaskGroup\\TaskGroupCreated', { taskGroup: { id: 3 } });
    channels[channel].emit('Task\\TaskRestored', { groupId: 2, task });
  });
  assert.deepEqual(store.getState().tasks[2], []);
  assert.equal(groups.getState().findTaskGroup(3), undefined);
});

test('archiving the open task remotely closes its drawer and keeps board filters', t => {
  const { sockets, channels } = connect(t, ['developer']);
  sockets.initProjectWebSocket({ id: 1 });
  window.history.replaceState({}, '', '/board?overdue=true');
  act(() => drawer.getState().openEditTask(task));
  act(() => {
    channels[channel + '.internal'].emit('Task\\TaskDeleted', { taskId: 7 });
  });
  assert.equal(store.getState().findTask(7), null);
  assert.equal(drawer.getState().edit.opened, false);
  assert.equal(location.pathname + location.search, '/projects.tasks/1?overdue=true');
});

test('the archive refreshes once for a batch of newly archived tasks and groups', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { sockets, channels } = connect(t, ['developer']);
  const disconnect = sockets.initProjectWebSocket({ id: 1 });
  const reload = t.mock.method(router, 'reload', () => {});
  Object.assign(globalThis, { route: () => ({ params: { archived: 1 } }) });
  act(() => {
    channels[channel].emit('Task\\TaskDeleted', { taskId: 8 });
    channels[channel + '.internal'].emit('Task\\TaskDeleted', { taskId: 9 });
    channels[channel].emit('TaskGroup\\TaskGroupDeleted', { taskGroupId: 3 });
    t.mock.timers.tick(200);
  });
  assert.equal(reload.mock.callCount(), 1);
  assert.deepEqual(reload.mock.calls[0].arguments[0]?.only, ['taskGroups', 'groupedTasks']);
  channels[channel].emit('Task\\TaskDeleted', { taskId: 10 });
  disconnect();
  t.mock.timers.tick(200);
  assert.equal(reload.mock.callCount(), 1);
});

test('user notifications subscribe and disconnect on the signed-in user’s own channel', t => {
  const { sockets, channels, leave } = connect(t, ['admin']);
  const disconnect = sockets.initUserWebSocket();
  const name = 'App.Models.User.3';
  act(() => {
    channels[name].emit('notification', { id: 'n', title: 'New task' });
  });
  assert.equal(inbox.getState().incoming[0].title, 'New task');
  disconnect();
  assert.deepEqual(leave.mock.calls[0].arguments, [name]);
});

test('dragging persists task IDs in destination order and ignores stale source positions', t => {
  const tasks = store.getState();
  tasks.setTasks({ 2: [task, { ...task, id: 8 }], 3: [{ ...task, id: 9, group_id: 3 }] });
  const post = t.mock.method(axios, 'post', async () => ({ data: { stale: false } }));
  const position = (group: number, index: number) => ({
    droppableId: 'group-' + group + '-tasks',
    index,
  });
  tasks.reorderTask(position(2, 0), position(2, 1));
  tasks.moveTask(position(2, 1), position(3, 0));
  tasks.moveTask(position(2, 1), position(3, 1));
  assert.deepEqual(
    post.mock.calls.map(call => call.arguments[1]),
    [
      { ids: [8, 7], group_id: 2, task_id: 7 },
      { ids: [7, 9], from_group_id: 2, to_group_id: 3, task_id: 7 },
    ]
  );
  assert.deepEqual(
    store.getState().tasks[2].map((item: { id: number }) => item.id),
    [8]
  );
  assert.deepEqual(
    store.getState().tasks[3].map((item: { id: number }) => item.id),
    [7, 9]
  );
  assert.equal(tasks.findTask(7).group_id, 3);
  assert.equal(task.group_id, 2);
});

test('a stale drag refreshes the board after the server discards outdated positions', async t => {
  const tasks = store.getState();
  tasks.setTasks({ 2: [task], 3: [{ ...task, id: 9, group_id: 3 }] });
  const reload = t.mock.method(router, 'reload', () => {});
  t.mock.method(axios, 'post', async () => ({ data: { stale: true } }));
  await tasks.moveTask(
    { droppableId: 'group-2-tasks', index: 0 },
    { droppableId: 'group-3-tasks', index: 0 }
  );
  assert.equal(reload.mock.callCount(), 1);
  assert.ok(reload.mock.calls[0].arguments[0]?.only?.includes('groupedTasks'));
});

test('group changes ignore duplicate or missing records and persist the visible order', t => {
  const actions = groups.getState();
  const post = t.mock.method(axios, 'post', async () => {});
  actions.addTaskGroupLocally({ id: 3 });
  actions.addTaskGroupLocally({ id: 3 });
  actions.updateTaskGroupLocally({ id: 9 });
  actions.updateTaskGroupLocally({ id: 3, name: 'Review' });
  assert.equal(actions.findTaskGroup(3).name, 'Review');
  actions.reorderGroup(1, 0);
  assert.deepEqual(post.mock.calls[0].arguments[1], { ids: [3, 2] });
  actions.reorderTaskGroupLocally([2, 3]);
  assert.deepEqual(
    groups.getState().groups.map((item: { id: number }) => item.id),
    [2, 3]
  );
});

test('board header counts filters and opens the creation drawer with no preselected group', t => {
  globalThis.can = permission => permission === 'create task';
  window.history.replaceState({}, '', '/board?labels[0]=1&labels[1]=2&overdue=true');
  const openDrawer = t.mock.fn();
  mount(t, Header, { project: { name: 'Website' }, openDrawer });
  const filters = document.querySelector<HTMLElement>('[aria-label="Filters"]')!;
  assert.equal(filters.textContent, 'Filters3');
  act(() => filters.click());
  assert.equal(openDrawer.mock.callCount(), 1);
  assert.equal(document.querySelector('[aria-label="Notes"]'), null);
  const create = [...document.querySelectorAll('button')].find(
    button => button.textContent === 'Add task'
  );
  act(() => create!.click());
  assert.deepEqual(drawer.getState().create, { opened: true, group_id: null });
  act(() => drawer.getState().closeCreateTask());
  assert.equal(drawer.getState().create.opened, false);
});

test('adding a task in a group starts fresh after duplicating a task', () => {
  const { openCreateTask, closeCreateTask } = drawer.getState();
  openCreateTask(task.group_id, task.id);
  assert.equal(drawer.getState().create.duplicateId, task.id);
  closeCreateTask();
  openCreateTask(task.group_id);
  assert.deepEqual(drawer.getState().create, { opened: true, group_id: task.group_id });
});

for (const [view, Component] of [
  ['list', TaskRow],
  ['Kanban', TaskCard],
]) {
  test(view + ' keeps today’s deadline, honors read-only access and opens the selected task', t => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 5, 18).getTime() });
    globalThis.can = () => false;
    const item = {
      ...task,
      number: 4,
      labels: [],
      completed_at: null,
      due_on: '2026-01-05T00:00:00.000000Z',
    };
    mount(t, () =>
      h(DragDropContext, {
        onDragEnd: () => assert.fail(),
        children: h(Droppable, {
          droppableId: 'group-2-tasks',
          children: provided =>
            h(
              'div',
              { ...provided.droppableProps, ref: provided.innerRef },
              h(Component, { task: item, index: 0 }),
              provided.placeholder
            ),
        }),
      })
    );
    const due = document.querySelector<HTMLTimeElement>('time')!;
    assert.equal(due.getAttribute('aria-label'), 'Due 5. Jan 2026');
    assert.equal(due.dataset.overdue, 'false');
    assert.equal(document.querySelector('[aria-label="Task actions"]'), null);
    assert.equal(document.querySelector('[aria-label="Move task #4"]'), null);
    if (view === 'list')
      assert.equal(
        document.querySelector<HTMLInputElement>('[aria-label="Complete Review"]')!.disabled,
        true
      );
    const open = [...document.querySelectorAll('button')].find(button =>
      button.textContent.includes('Review')
    );
    act(() => open!.click());
    assert.equal(drawer.getState().edit.task.id, 7);
  });
}

const { changeArchive, useBoardLists, boardMutation, changeTasks } = await load(
  'hooks/store/boardChanges.ts'
);
const { notificationsStore } = await import('@mantine/notifications');

function mountBoard(t: TestContext) {
  let board!: import('@/types').Board['groupedTasks'];
  mount(t, () => {
    const lists = useBoardLists(store().tasks, groups().groups);
    board = lists.tasks;
    return null;
  });
  return () => board;
}

test('a failed archive restores the loaded row in place without losing live changes', t => {
  const tasks = store.getState();
  const loaded = { ...task, id: 8 };
  tasks.appendTasks(2, { tasks: [loaded, { ...task, id: 9 }], remaining: 4 });
  const board = mountBoard(t);
  const remove = t.mock.method(router, 'delete', () => {});
  act(() => changeArchive(loaded, false));
  const [url, options] = remove.mock.calls[0].arguments;
  assert.equal(url, '/projects.tasks.destroy/1/8');
  const visit = options as ReturnType<typeof boardMutation>;
  act(() => visit.onStart());
  assert.deepEqual(
    board()[2].map(item => item.id),
    [7, 9]
  );
  act(() => tasks.updateTaskLocally(8, 'name', 'Updated elsewhere'));
  act(() => {
    assert.equal(visit.onNetworkError(), false);
    visit.onFinish();
  });
  assert.deepEqual(
    board()[2].map(item => item.id),
    [7, 8, 9]
  );
  assert.equal(board()[2][1].name, 'Updated elsewhere');
  assert.equal(store.getState().remaining[2], 4);
  const notice = notificationsStore.getState().notifications.at(-1);
  assert.equal(notice?.color, 'red');
  assert.match(String(notice?.message), /archive task/);
});

test('overlapping bulk changes settle independently and never resurrect a deleted task', t => {
  const tasks = store.getState();
  tasks.setTasks({ 2: [task, { ...task, id: 8 }], 3: [{ ...task, group_id: 3, id: 9 }] });
  const board = mountBoard(t);
  const archive = boardMutation('archive', changeTasks([7, 9]));
  const move = boardMutation(
    'move',
    changeTasks([8], (item: typeof task) => {
      item.group_id = 3;
    })
  );
  act(() => {
    archive.onStart();
    move.onStart();
  });
  assert.deepEqual(board()[2], []);
  assert.deepEqual(
    board()[3].map(item => item.id),
    [8]
  );
  act(() => {
    tasks.removeTaskLocally(7);
    archive.onFinish();
  });
  assert.deepEqual(
    board()[3].map(item => item.id),
    [8, 9]
  );
  act(() => move.onFinish());
  assert.deepEqual(
    board()[2].map(item => item.id),
    [8]
  );
  assert.deepEqual(
    board()[3].map(item => item.id),
    [9]
  );
});

test('a rejected edit keeps newer input, then reconciles with the saved value', async t => {
  const tasks = store.getState();
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const put = t.mock.method(axios, 'put', () => second.promise);
  put.mock.mockImplementationOnce(() => first.promise);
  const board = mountBoard(t);
  let rename!: Promise<void>;
  let again!: Promise<void>;
  act(() => {
    rename = tasks.updateTaskProperty(task, 'name', 'Draft');
    again = tasks.updateTaskProperty(task, 'name', 'Final ');
  });
  assert.equal(board()[2][0].name, 'Final ');
  await act(async () => {
    first.reject(new Error('Offline'));
    await rename;
  });
  assert.equal(board()[2][0].name, 'Final ');
  await act(async () => {
    second.resolve({ data: { value: 'Final' } });
    await again;
  });
  assert.equal(board()[2][0].name, 'Final');
});

test('failed completion and deletions restore original values and retain a new attachment', async t => {
  const tasks = store.getState();
  const original = {
    ...task,
    completed_at: '2026-01-01',
    attachments: [{ id: 3 }, { id: 4 }],
    time_logs: [{ id: 6 }],
  };
  tasks.setTasks({ 2: [original] });
  const pending = Promise.withResolvers();
  t.mock.method(axios, 'post', () => pending.promise);
  t.mock.method(axios, 'delete', () => pending.promise);
  const board = mountBoard(t);
  let requests!: Promise<unknown>;
  act(() => {
    requests = Promise.all([
      tasks.complete(original, false),
      tasks.deleteAttachment(original, 0),
      tasks.deleteTimerLog(original, 6),
    ]);
  });
  assert.equal(board()[2][0].completed_at, null);
  assert.deepEqual(board()[2][0].attachments, [{ id: 4 }]);
  assert.deepEqual(board()[2][0].time_logs, []);
  const arrival = { id: 5, task_id: 7 };
  act(() => tasks.addAttachmentsLocally([arrival]));
  await act(async () => {
    pending.reject(new Error('Offline'));
    await requests;
  });
  assert.deepEqual(board()[2][0], { ...original, attachments: [...original.attachments, arrival] });
});

test('rejected drags restore task positions and group order offline', async t => {
  const tasks = store.getState();
  const columns = groups.getState();
  columns.setGroups([{ id: 2 }, { id: 3 }]);
  tasks.setTasks({ 2: [task, { ...task, id: 8 }], 3: [] });
  t.mock.method(axios, 'post', async () => {
    throw new Error('Offline');
  });
  const source = { droppableId: 'group-2-tasks', index: 0 };
  await tasks.reorderTask(source, { ...source, index: 1 });
  await tasks.moveTask(source, { droppableId: 'group-3-tasks', index: 0 });
  await columns.reorderGroup(0, 1);
  assert.deepEqual(store.getState().tasks, { 2: [task, { ...task, id: 8 }], 3: [] });
  assert.deepEqual(groups.getState().groups, [{ id: 2 }, { id: 3 }]);
});
