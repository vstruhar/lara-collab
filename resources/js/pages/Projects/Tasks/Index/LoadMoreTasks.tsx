import type { Task as TaskRecord, TaskGroup, Board } from '@/types';
import useTasksStore from '@/hooks/store/useTasksStore';
import { usePage } from '@inertiajs/react';
import { Button, Text } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';

export default function LoadMoreTasks({
  group,
  remaining,
}: {
  group: TaskGroup;
  remaining: number;
}) {
  const { project, groupedTasks } = usePage<Board>().props;
  const appendTasks = useTasksStore(state => state.appendTasks);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController>(null);

  useEffect(() => () => request.current?.abort(), [groupedTasks]);

  async function loadMore() {
    if (loading) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const tasks = useTasksStore.getState().tasks[group.id] ?? [];
      const { data } = await axios.post<{ tasks: TaskRecord[]; remaining: number }>(
        route('projects.tasks.more', [project.id, group.id]) + window.location.search,
        { loaded: tasks.map(task => task.id) },
        { signal: controller.signal }
      );
      appendTasks(group.id, data);
    } catch (error) {
      if (!axios.isCancel(error)) setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {failed && (
        <Text
          role='alert'
          ta='center'
          size='sm'
          c='var(--danger)'
        >
          Couldn’t load more tasks. Please try again.
        </Text>
      )}
      <Button
        variant='subtle'
        fullWidth
        size='sm'
        my={4}
        loading={loading}
        onClick={loadMore}
        aria-label={`Load more tasks in ${group.name}`}
        rightSection={<IconChevronDown size={16} />}
      >
        Load more ({remaining} remaining)
      </Button>
    </div>
  );
}
