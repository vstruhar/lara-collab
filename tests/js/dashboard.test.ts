import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { listenForDashboardUpdates } from '../../resources/js/pages/Dashboard/liveUpdates.ts';

test('dashboard coalesces updates, catches up after reconnect and leaves notifications intact', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const channel = Object.assign(new EventEmitter(), {
    listen: EventEmitter.prototype.on,
    stopListening: EventEmitter.prototype.off,
  });
  channel.on('notification', () => {});
  const reload = t.mock.fn((options: { only?: string[] }) => options);
  const stop = listenForDashboardUpdates(channel, { reload, restore: () => undefined });

  channel.emit('DashboardUpdated');
  channel.emit('DashboardUpdated');
  t.mock.timers.tick(200);
  assert.equal(reload.mock.callCount(), 1);
  assert.deepEqual(reload.mock.calls[0].arguments[0].only, [
    'projects',
    'overdueTasks',
    'remainingTasks',
    'recentlyAssignedTasks',
    'recentComments',
  ]);

  channel.emit('.pusher:subscription_succeeded');
  t.mock.timers.tick(200);
  assert.equal(reload.mock.callCount(), 2);
  channel.emit('DashboardUpdated');
  stop();
  t.mock.timers.tick(200);
  assert.equal(reload.mock.callCount(), 2);
  assert.deepEqual(channel.eventNames(), ['notification']);
});
