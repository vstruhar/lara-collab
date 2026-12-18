import debounce from 'lodash/debounce.js';

export function listenForDashboardUpdates(channel, router) {
  let request;
  const refresh = debounce(
    () => {
      request?.cancel();
      router.reload({
        only: [
          'projects',
          'overdueTasks',
          'remainingTasks',
          'recentlyAssignedTasks',
          'recentComments',
        ],
        onCancelToken: token => {
          request = token;
        },
      });
    },
    150,
    { maxWait: 1000 }
  );

  channel.listen('DashboardUpdated', refresh);
  channel.listen('.pusher:subscription_succeeded', refresh);

  // Back navigation restores a snapshot that may predate edits made on the board.
  if (router.restore('Dashboard.tasks') !== undefined) refresh();

  return () => {
    channel.stopListening('DashboardUpdated', refresh);
    channel.stopListening('.pusher:subscription_succeeded', refresh);
    refresh.cancel();
    request?.cancel();
  };
}
