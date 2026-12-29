import type { Task } from '@/types';
import { ActionIcon, Anchor, Button, Group, Select, Stack, Text, Badge } from '@mantine/core';
import { IconLink, IconLinkOff } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useState } from 'react';
import TaskPicker from './TaskPicker';

type LinkedTask = Pick<Task, 'id' | 'name' | 'number' | 'completed_at'>;
type Links = { blocked_by: LinkedTask[]; blocks: LinkedTask[] };
const labels = { blocked_by: 'Blocked by', blocks: 'Blocks' };

export default function Dependencies({ task }: { task: Task }) {
  const [links, setLinks] = useState<Links>();
  const [direction, setDirection] = useState<keyof Links>('blocked_by');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const url = route('projects.tasks.dependencies', [task.project_id, task.id]);
  useEffect(() => {
    const controller = new AbortController();
    axios
      .get<Links>(url, { signal: controller.signal })
      .then(({ data }) => setLinks(data))
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Could not load dependencies. Reopen the task to retry.');
      });
    return () => controller.abort();
  }, [url]);

  async function link(direction: keyof Links, id: number, linked: boolean) {
    setSaving(true);
    setError('');
    if (links && !linked) {
      setLinks({ ...links, [direction]: links[direction].filter(item => item.id !== id) });
    }
    try {
      const { data } = await axios.put<Links>(url, { direction, other_id: id, linked });
      setLinks(data);
      setAdding(false);
    } catch (e) {
      setLinks(links);
      setError(
        (axios.isAxiosError(e) && e.response?.data?.errors?.other_id?.[0]) ||
          'Could not save this link. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  const editable = can('edit task');
  const items = links ? [...links.blocked_by, ...links.blocks] : [];
  const blocked = links?.blocked_by.some(item => !item.completed_at);
  if (!error && (!links || (!items.length && !editable))) return null;
  return (
    <>
      {editable && links && (
        <Button
          variant='default'
          leftSection={
            !adding && (
              <IconLink
                size={18}
                aria-hidden
              />
            )
          }
          onClick={() => {
            setAdding(!adding);
            setError('');
          }}
          disabled={saving}
          aria-expanded={adding}
        >
          {adding ? 'Cancel' : 'Add dependency'}
        </Button>
      )}
      {adding && !saving && (
        <Group gap='xs'>
          <Select
            w={145}
            aria-label='Dependency direction'
            allowDeselect={false}
            value={direction}
            data={Object.entries(labels).map(([value, label]) => ({ value, label }))}
            onChange={value => setDirection(value === 'blocks' ? 'blocks' : 'blocked_by')}
          />
          <div style={{ flex: '1 1 185px' }}>
            <TaskPicker
              project={task.project_id}
              label='Find a task'
              exclude={[task.id, ...items.map(item => item.id)]}
              onPick={id => link(direction, id, true)}
            />
          </div>
        </Group>
      )}
      {saving && (
        <Text
          size='sm'
          c='dimmed'
          role='status'
        >
          Saving link…
        </Text>
      )}
      {error && (
        <Text
          size='sm'
          c='red'
          role='alert'
        >
          {error}
        </Text>
      )}
      {!!items.length && links && (
        <Stack
          gap='xs'
          aria-label='Task dependencies'
        >
          <Group gap='xs'>
            <Text
              size='sm'
              fw={500}
            >
              Dependencies
            </Text>
            {blocked && (
              <Badge
                color='orange'
                variant='light'
              >
                Blocked
              </Badge>
            )}
          </Group>
          {(['blocked_by', 'blocks'] as const).map(key =>
            links[key].map(item => (
              <Group
                key={item.id}
                gap='xs'
                wrap='nowrap'
              >
                <Text
                  size='xs'
                  c='dimmed'
                  w={76}
                >
                  {labels[key]}
                </Text>
                <Anchor
                  size='sm'
                  flex={1}
                  truncate
                  td={item.completed_at ? 'line-through' : undefined}
                  title={item.name}
                  href={route('projects.tasks.open', [task.project_id, item.id])}
                >
                  #{item.number} · {item.name}
                </Anchor>
                {editable && (
                  <ActionIcon
                    variant='subtle'
                    color='gray'
                    aria-label={'Remove dependency on ' + item.name}
                    disabled={saving}
                    onClick={() => link(key, item.id, false)}
                  >
                    <IconLinkOff
                      size={16}
                      stroke={1.5}
                    />
                  </ActionIcon>
                )}
              </Group>
            ))
          )}
        </Stack>
      )}
    </>
  );
}
