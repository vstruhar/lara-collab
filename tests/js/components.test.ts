import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, enter, h, mount, router } from './dom.ts';
import { load } from './vite.ts';

const { default: CountFilters } = await load('components/CountFilters.tsx');
const { default: SubtaskCount } = await load('pages/Projects/Tasks/SubtaskCount.tsx');
const { default: Timer } = await load('pages/Projects/Tasks/Drawers/Timer.tsx');
const { default: ArchivedFilterButton } = await load('components/ArchivedFilterButton.tsx');
const { default: ClearFiltersButton } = await load('components/ClearFiltersButton.tsx');
const { default: Directory } = await load('components/Directory.tsx');
const { default: RecordForm } = await load('components/RecordForm.tsx');
const { FormModal } = await load('components/FormLink.tsx');
const { default: BillableTasks } = await load('pages/Invoices/BillableTasks.tsx');
const { sanitizeHtml } = await load('utils/sanitizeHtml.ts');

test('count filters expose selection and alert counts and send the chosen key', t => {
  const onChange = t.mock.fn();
  mount(t, CountFilters, {
    label: 'Due date',
    options: { all: 'All tasks', overdue: 'Overdue' },
    counts: { all: 4, overdue: 2 },
    alertKey: 'overdue',
    value: 'all',
    onChange,
  });
  const group = document.querySelector<HTMLElement>('[role="group"][aria-label="Due date"]')!;
  assert.equal(
    group.querySelector<HTMLElement>('[aria-pressed="true"]')!.textContent,
    'All tasks4'
  );
  const overdue = group.querySelector<HTMLElement>('[aria-pressed="false"]')!;
  assert.equal(overdue.querySelector<HTMLElement>('[data-alert="true"]')!.textContent, '2');
  act(() => overdue.click());
  assert.deepEqual(onChange.mock.calls[0].arguments, ['overdue']);
});

test('subtask badges hide empty lists and announce partial and complete progress', t => {
  mount(t, () =>
    h(
      'div',
      null,
      h(SubtaskCount, { items: [] }),
      h(SubtaskCount, { items: [{ completed: true }, {}] }),
      h(SubtaskCount, { items: [{ completed_at: '2026-01-01' }] })
    )
  );
  const badges = document.querySelectorAll<HTMLElement>('[data-complete]');
  assert.equal(badges.length, 2);
  assert.equal(badges[0].getAttribute('aria-label'), '1 of 2 subtasks done');
  assert.equal(badges[0].dataset.complete, 'false');
  assert.equal(badges[1].dataset.complete, 'true');
});

test('the timer counts only logged time and offers actions only on my finished entries', t => {
  globalThis.can = () => true;
  Object.assign(globalThis, { route: () => '/user' });
  const user = { id: 1, name: 'Taylor' };
  const mine = { user, user_id: 1, created_at: '2026-01-05', minutes: 45 };
  const other = { ...mine, user_id: 2, user: { id: 2, name: 'Sam' } };
  const running = { timer_start: Math.floor(Date.now() / 1000), minutes: null };
  const time_logs = [
    { ...mine, id: 1, work_date: '2026-01-04' },
    { ...other, id: 2 },
    { ...mine, ...running, id: 3 },
    { ...other, ...running, id: 4 },
  ];
  mount(t, Timer, { task: { time_logs }, auth: { user } });
  assert.equal(document.querySelector('output')!.textContent, '1:30h');
  assert.ok(document.querySelector('[aria-label="Stop timer"]'));
  assert.equal(document.querySelectorAll('li').length, 3);
  assert.equal(document.querySelectorAll('li button').length, 1);
  assert.match(document.querySelector('li button')!.getAttribute('aria-label')!, /4\. Jan 2026/);
});

test('Log time transitions from hidden to visible when opened', async t => {
  globalThis.can = () => true;
  const { MantineProvider } = await import('@mantine/core');
  const frame = () =>
    act(async () => {
      await new Promise(requestAnimationFrame);
    });
  mount(t, () => h(MantineProvider, null, h(Timer, { task: { time_logs: [] } })), {
    auth: { user: { id: 1 } },
  });
  const log = [...document.querySelectorAll('button')].find(b => b.textContent === 'Log time')!;
  act(() => log.click());
  await frame();
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
  assert.equal(dialog.style.opacity, '0');
  await frame();
  assert.equal(dialog.style.opacity, '1');
});

test('leaving the archive resets pagination while clearing filters keeps archive mode', t => {
  window.history.replaceState({}, '', '/users?archived=1&page=3&search=Ada');
  Object.assign(globalThis, { route: () => ({ params: { archived: 1 } }) });
  const get = t.mock.method(router, 'get', () => {});
  mount(t, () => h('div', null, h(ArchivedFilterButton), h(ClearFiltersButton)));
  const archive = document.querySelector<HTMLElement>('[aria-label="Show archived"]')!;
  assert.equal(archive.getAttribute('aria-pressed'), 'true');
  act(() => archive.click());
  act(() => document.querySelector<HTMLElement>('[aria-label="Clear filters"]')!.click());
  assert.deepEqual(
    get.mock.calls.map(call => call.arguments[1]),
    [{ search: 'Ada' }, { archived: 1 }]
  );
});

test('editor HTML preserves formatting and mentions and removes unrelated attributes', () => {
  const doc = document.createElement('div');
  doc.innerHTML = sanitizeHtml(
    '<p class="mention" data-id="1"><strong>Hi ⭐</strong>' +
      '<span class="mention" data-id="7" data-type="mention" data-label="Ada" data-extra="bad">@Ada</span>' +
      '<span class="bad">!</span><img src="x"><script>bad()</script></p>'
  );
  assert.equal(doc.querySelector<HTMLElement>('strong')!.textContent, 'Hi ⭐');
  assert.equal(doc.querySelectorAll('.mention').length, 1);
  assert.deepEqual(
    { ...doc.querySelector<HTMLElement>('.mention')!.dataset },
    { id: '7', type: 'mention', label: 'Ada' }
  );
  assert.equal(doc.querySelector('.bad, img, script, p[data-id]'), null);
  assert.equal(sanitizeHtml(null), '');
});

test('editor links keep approved destinations and protect new tabs', () => {
  const doc = document.createElement('div');
  doc.innerHTML = sanitizeHtml(
    '<a href="https://example.test" target="_blank" rel="opener">Docs</a>' +
      '<a href="mailto:a@example.test" target="named" rel="opener">Mail</a>' +
      '<a href="javascript:alert(1)" onclick="bad()">Unsafe</a>'
  );
  const [docs, mail, unsafe] = doc.querySelectorAll('a');
  assert.equal(docs.target, '_blank');
  assert.equal(docs.rel, 'noopener noreferrer');
  assert.equal(mail.href, 'mailto:a@example.test');
  assert.equal(mail.target, '');
  assert.equal(mail.rel, '');
  assert.equal(unsafe.hasAttribute('href'), false);
  assert.equal(unsafe.hasAttribute('onclick'), false);
});

const directory = {
  resource: 'users',
  title: 'Users',
  plural: 'users',
  singular: 'user',
  columns: [{ label: 'Name', field: 'name' }],
  row: ({ item }: { item: { name: string } }) => h('td', null, item.name),
};

test('directory sorting resets pagination and keeps search without exposing restricted actions', t => {
  const get = t.mock.method(router, 'get', () => {});
  globalThis.can = () => false;
  Object.assign(globalThis, { route: () => ({ params: { page: 2, search: 'Ada' } }) });
  mount(t, Directory, {
    ...directory,
    counts: { active: 13, archived: 1 },
    items: {
      data: [{ id: 1, name: 'Ada' }],
      meta: { last_page: 2, current_page: 2, total: 13, from: 13, to: 13 },
    },
  });
  assert.equal(
    document.querySelector<HTMLInputElement>('[aria-label="Search users"]')!.value,
    'Ada'
  );
  assert.equal(
    document.querySelector('[aria-label="Create user"], [aria-label="Actions for Ada"]'),
    null
  );
  const sort = document.querySelector<HTMLElement>('th[aria-sort="ascending"] button')!;
  act(() => sort.click());
  assert.deepEqual(get.mock.calls[0].arguments[1], {
    page: undefined,
    search: 'Ada',
    sort: { name: 'desc' },
  });
});

test('archived records offer restoration without edit or archive controls', t => {
  globalThis.can = () => true;
  Object.assign(globalThis, {
    route: (name?: string) => (name ? '/' + name : { params: { archived: 1 } }),
  });
  mount(t, Directory, {
    ...directory,
    counts: { active: 0, archived: 1 },
    items: { data: [{ id: 1, name: 'Ada' }], meta: { last_page: 1 } },
  });
  assert.ok(document.querySelector<HTMLElement>('[aria-label="Restore Ada"]')!);
  assert.equal(document.querySelector('[aria-label="Edit Ada"], [aria-label="Archive Ada"]'), null);
  assert.equal(
    document.querySelector<HTMLElement>('[aria-pressed="true"]')!.textContent,
    'Archived1'
  );
});

test('modal submissions preserve scroll and report when processing starts and finishes', t => {
  const modal = { close: t.mock.fn(), onSuccess: t.mock.fn(), setProcessing: t.mock.fn() };
  const submit = t.mock.fn(
    (
      event: React.SyntheticEvent,
      options: {
        preserveScroll: boolean;
        headers: object;
        onSuccess: () => void;
        onStart: () => void;
        onFinish: () => void;
      }
    ) => {
      event.preventDefault();
      return options;
    }
  );
  mount(t, () =>
    h(
      FormModal.Provider,
      { value: modal },
      h(RecordForm, { resource: 'users', form: { processing: false }, submit })
    )
  );
  act(() => document.querySelector<HTMLElement>('button[type="submit"]')!.click());
  const options = submit.mock.calls[0].arguments[1];
  assert.equal(options.preserveScroll, true);
  assert.deepEqual(options.headers, { 'X-Modal-Form': 'true' });
  assert.equal(options.onSuccess, modal.onSuccess);
  options.onStart();
  options.onFinish();
  assert.deepEqual(
    modal.setProcessing.mock.calls.map(call => call.arguments[0]),
    [true, false]
  );
});

test('invoice bulk selection applies to visible tasks and preserves hidden selections', t => {
  Object.assign(globalThis, { route: () => '/task' });
  const tasks = Array.from({ length: 9 }, (_, index) => ({
    id: index + 1,
    number: index + 1,
    project_id: 1,
    name: 'Task ' + (index + 1),
    labels: [],
    archived_at: index === 1 ? '2026-02-01' : null,
    completed_at: '2026-01-01',
    pricing_type: 'hourly',
    total_minutes: 90,
  }));
  const onChange = t.mock.fn();
  mount(t, BillableTasks, {
    status: 'ready',
    projects: [{ id: 1, name: 'Site', tasks }],
    selected: new Set([2]),
    rate: 1000,
    format: (cents: number) => '$' + cents / 100,
    onChange,
  });
  assert.match(document.body.textContent, /Task 2 \(archived\)/);
  assert.equal(document.querySelectorAll('a[href="/task"]').length, 8);
  const search = document.querySelector<HTMLInputElement>('[aria-label="Search tasks"]')!;
  enter(search, '#7');
  assert.equal(document.querySelectorAll('[aria-label^="Include "]').length, 1);
  assert.equal(document.querySelector<HTMLElement>('strong')!.textContent, '$15');
  act(() =>
    document.querySelector<HTMLElement>('[aria-label="Select all visible tasks in Site"]')!.click()
  );
  assert.deepEqual(onChange.mock.calls[0].arguments[0], [2, 7]);
  act(() => {
    search.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  assert.equal(document.querySelectorAll('[aria-label^="Include "]').length, 9);
});

test('invoice load failures display a retry action without stale billable rows', t => {
  const retry = t.mock.fn();
  mount(t, BillableTasks, { projects: [], status: 'error', retry });
  const button = document.querySelector<HTMLElement>('[role="alert"] button')!;
  act(() => button.click());
  assert.equal(retry.mock.callCount(), 1);
  assert.equal(document.querySelector('[aria-label="Tasks by project"]'), null);
});
