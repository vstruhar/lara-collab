import type { Activity } from '@/pages/MyWork/Activity/activity';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  describeActivity,
  filterActivity,
} from '../../resources/js/pages/MyWork/Activity/activity.ts';

const user = { id: 1, name: 'Taylor', avatar: null };
const event: Activity = {
  id: 1,
  type: 'tasks',
  user,
  title: 'New task',
  subtitle: '"Draft" was created by Taylor',
  task: { id: 1, name: 'Final copy', number: 42 },
  project: { id: 1, name: 'Marketing' },
  created_at: new Date(2026, 0, 2, 0, 5).toISOString(),
};

test('activity uses the recorded names and changes, including after a rename', () => {
  assert.deepEqual(describeActivity(event), { action: 'created', subject: 'Draft' });
  assert.deepEqual(
    describeActivity({
      user,
      title: 'Task name was changed',
      subtitle: 'from "Draft" to "Final copy" by Taylor',
    }),
    { action: 'renamed Draft to', subject: 'Final copy' }
  );
  assert.deepEqual(
    describeActivity({
      user,
      title: 'Assigned user to task',
      subtitle: '"Update the "Home" page" was assigned to Sam Lee by Taylor',
    }),
    { action: 'assigned', subject: 'Update the "Home" page', detail: 'to Sam Lee' }
  );
  assert.equal(
    describeActivity({
      user,
      title: 'Due date was set on task',
      subtitle: 'to April 2, 2027 on "Draft" by Taylor',
    })?.detail,
    'to April 2, 2027'
  );
});

test('missing actors and unfamiliar messages fall back to the original event', () => {
  assert.equal(describeActivity({ ...event, user: null }), null);
  assert.equal(describeActivity({ ...event, title: 'Task moved' }), null);
  assert.equal(describeActivity({ ...event, subtitle: 'Created a task' }), null);
});

test('activity counts match the search before filtering by type and use local dates', () => {
  const comment = {
    ...event,
    type: 'comments' as const,
    title: 'New comment',
    comment: 'Ready for review',
    created_at: new Date(2026, 0, 1, 23, 51).toISOString(),
  };
  const other = { ...event, type: 'projects' as const, title: 'New project', task: null };
  const events = [event, comment, other];
  const result = filterActivity(events, ' MARKETING #42 ', 'comments');
  assert.deepEqual(result.counts, { all: 2, tasks: 1, comments: 1, projects: 0 });
  assert.deepEqual([...result.days.keys()], ['2026-01-01']);
  assert.deepEqual(
    [...filterActivity(events, '', 'all').days.keys()],
    ['2026-01-02', '2026-01-01']
  );
  assert.equal(filterActivity(events, 'Taylor review', 'all').counts.all, 1);
  assert.equal(filterActivity(events, 'review', 'tasks').days.size, 0);
});
