import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { act, h, mount } from './dom.ts';
import { load } from './vite.ts';
import axios from 'axios';

const { default: store, useInbox } = (await load(
  'hooks/store/useNotificationsStore.ts'
)) as typeof import('@/hooks/store/useNotificationsStore');
const {
  default: Notification,
  MarkAllRead,
  notificationKind,
} = await load('components/Notification.tsx');
const item = {
  id: 'one',
  title: 'Review requested',
  subtitle: 'On "Website" project',
  type: 'TaskCreatedNotification',
  created_at: '2025-02-01T12:00:00Z',
  link: '/tasks/1',
};

beforeEach(() => {
  store.getState().reset();
  Object.assign(globalThis, {
    route: (name: string, id?: string) => [name, id].filter(Boolean).join('/'),
  });
});

function inboxPage(t: TestContext) {
  let inbox: ReturnType<typeof useInbox>;
  mount(
    t,
    () => {
      inbox = useInbox();
      return h(
        'div',
        null,
        h(MarkAllRead, { inbox }),
        h(
          'ul',
          null,
          inbox.items.map(entry =>
            h(Notification, {
              key: entry.id,
              item: entry,
              markAsRead: inbox.markAsRead,
            })
          )
        )
      );
    },
    { inbox: { items: [item], unreadIds: [item.id, 'outside-preview'] } }
  );
  return () => inbox;
}

test('mentions take precedence over the task and comment icons', () => {
  for (const source of ['Task', 'Comment']) {
    assert.equal(
      notificationKind('App\\Notifications\\' + source + 'CreatedMentionedUserNotification'),
      'mention'
    );
    assert.equal(notificationKind(source + 'CreatedNotification'), source.toLowerCase());
  }
  assert.equal(notificationKind('TaskDeadlineNotification'), 'deadline');
  assert.equal(notificationKind(), 'other');
});

test('inbox deduplicates live arrivals against the page and keeps older unread IDs in the count', t => {
  const page = inboxPage(t);
  act(() => {
    for (const id of ['one', 'two', 'two']) store.getState().addNotification({ ...item, id });
  });
  assert.deepEqual(
    page().items.map(entry => entry.id),
    ['two', 'one']
  );
  assert.equal(page().unreadCount, 3);
  assert.equal(document.querySelectorAll('li[data-unread="true"]').length, 2);
  assert.equal(
    document.querySelector<HTMLTimeElement>('time')!.dateTime,
    page().items[0].created_at
  );
  assert.match(document.querySelector<HTMLElement>('li')!.textContent, /Website/);
});

test('marking a single notification prevents duplicate and overlapping bulk requests', async t => {
  const request = Promise.withResolvers<void>();
  const put = t.mock.method(axios, 'put', () => request.promise);
  const page = inboxPage(t);
  const button = document.querySelector<HTMLElement>(
    '[aria-label="Mark as read, Review requested"]'
  )!;
  act(() => button.click());
  assert.equal(page().items[0].pending, true);
  assert.equal(page().items[0].unread, false);
  assert.equal(page().unreadCount, 1);
  assert.equal(document.querySelector<HTMLButtonElement>('button')!.disabled, true);
  await page().markAsRead('one');
  await page().markAllAsRead();
  assert.deepEqual(
    put.mock.calls.map(call => call.arguments[0]),
    ['notifications.read/one']
  );
  await act(async () => request.resolve());
  assert.equal(page().unreadCount, 1);
  assert.equal(page().busy, false);
  assert.equal(document.querySelector('li button'), null);
});

test('bulk reads include offscreen entries but keep notifications arriving during the request', async t => {
  const request = Promise.withResolvers<void>();
  const put = t.mock.method(axios, 'put', () => request.promise);
  const page = inboxPage(t);
  act(() => document.querySelector<HTMLButtonElement>('button')!.click());
  assert.equal(page().markingAll, true);
  assert.equal(page().unreadCount, 0);
  act(() => store.getState().addNotification({ ...item, id: 'new' }));
  await page().markAsRead('new');
  await act(async () => request.resolve());
  assert.deepEqual(
    put.mock.calls.map(call => call.arguments[0]),
    ['notifications.read.all']
  );
  assert.equal(page().unreadCount, 1);
  assert.deepEqual(
    page().items.map(entry => entry.unread),
    [true, false]
  );
});

test('a failed read releases the pending state and can be retried', async t => {
  const put = t.mock.method(axios, 'put', async () => {});
  put.mock.mockImplementationOnce(async () => {
    throw new Error('Offline');
  });
  const page = inboxPage(t);
  await act(() => page().markAllAsRead());
  assert.equal(page().busy, false);
  assert.equal(page().markingAll, false);
  assert.equal(page().unreadCount, 2);
  await act(() => page().markAllAsRead());
  assert.equal(page().unreadCount, 0);
  assert.equal(document.querySelector<HTMLButtonElement>('button')!.disabled, true);
});
