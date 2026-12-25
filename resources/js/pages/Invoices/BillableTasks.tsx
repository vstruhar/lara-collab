import type { BillableTask, BillableProject } from './invoiceDraft';
import Card from '@/components/Card';
import FormSection from '@/components/FormSection';
import { Label } from '@/components/Label';
import { date } from '@/utils/datetime';
import { PricingType } from '@/utils/enums';
import { Button, Checkbox, CloseButton, Group, Loader, Text, TextInput } from '@mantine/core';
import { IconChecklist, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { hourlyAmount } from './invoiceDraft';
import classes from './css/Create.module.css';

type Selection = {
  selected: Set<number>;
  onChange: (ids: number[]) => void;
  format: (amount: number | null | undefined) => string;
  rate: number | '';
  fixed: boolean;
};
function TaskGroup({
  project,
  tasks,
  selected,
  onChange,
  format,
  rate,
  fixed,
}: Selection & { project: BillableProject; tasks: BillableTask[] }) {
  const checked = tasks.filter(task => selected.has(task.id)).length;
  function toggle(items: BillableTask[], include: boolean) {
    const next = new Set(selected);
    items.forEach(task => (include ? next.add(task.id) : next.delete(task.id)));
    onChange([...next]);
  }
  return (
    <div className={classes.project}>
      <div className={classes.projectHeader}>
        <Checkbox
          label={project.name}
          aria-label={'Select all visible tasks in ' + project.name}
          disabled={!tasks.length}
          checked={tasks.length > 0 && checked === tasks.length}
          indeterminate={checked > 0 && checked < tasks.length}
          onChange={event => toggle(tasks, event.currentTarget.checked)}
        />
        <Text
          size='xs'
          c='dimmed'
        >
          {checked} of {tasks.length} selected
        </Text>
      </div>
      {!tasks.length && (
        <Text
          className={classes.empty}
          size='sm'
          c='dimmed'
        >
          No completed, unbilled tasks in this project.
        </Text>
      )}
      {tasks.map(task => {
        const hourly = task.pricing_type === PricingType.HOURLY;
        const minutes = Number(task.total_minutes);
        return (
          <div
            key={task.id}
            className={classes.task}
          >
            <Checkbox
              aria-label={'Include ' + task.name}
              checked={selected.has(task.id)}
              onChange={event => toggle([task], event.currentTarget.checked)}
            />
            <div>
              {task.archived_at ? (
                <span>
                  #{task.number} {task.name} (archived)
                </span>
              ) : (
                <a
                  href={route('projects.tasks.open', [task.project_id, task.id])}
                  target='_blank'
                  rel='noreferrer'
                >
                  <span>#{task.number}</span> {task.name}
                </a>
              )}
              <Group
                gap={12}
                mt={3}
              >
                <Text
                  size='xs'
                  c='dimmed'
                >
                  {date(task.completed_at)}
                </Text>
                {task.labels.map(label => (
                  <Label
                    key={label.id}
                    name={label.name}
                    color={label.color}
                  />
                ))}
              </Group>
            </div>
            <div className={classes.price}>
              {!fixed && (
                <strong>{format(hourly ? hourlyAmount(minutes, rate) : task.price)}</strong>
              )}
              <Text
                size='xs'
                c={hourly && !minutes ? 'var(--danger)' : 'dimmed'}
              >
                {!hourly
                  ? 'Fixed price'
                  : minutes
                    ? Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm'
                    : 'No time logged'}
              </Text>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function BillableTasks({
  projects,
  status,
  retry,
  error,
  ...props
}: Selection & { projects: BillableProject[]; status: string; retry: () => void; error?: string }) {
  const [search, setSearch] = useState('');
  const searchable = projects.reduce((sum, project) => sum + project.tasks.length, 0) > 8;
  const term = searchable ? search.trim().toLowerCase() : '';
  const groups = projects
    .map(project => ({
      project,
      tasks: project.tasks.filter(task =>
        ('#' + task.number + ' ' + task.name).toLowerCase().includes(term)
      ),
    }))
    .filter(group => !term || group.tasks.length);
  return (
    <Card>
      <FormSection
        icon={IconChecklist}
        title='Billable tasks'
        action={
          status === 'ready' &&
          searchable && (
            <TextInput
              className={classes.search}
              aria-label='Search tasks'
              placeholder='Search tasks'
              value={search}
              onChange={event => setSearch(event.currentTarget.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') event.preventDefault();
                if (event.key === 'Escape') setSearch('');
              }}
              leftSection={
                <IconSearch
                  size={16}
                  aria-hidden
                />
              }
              rightSection={
                search && (
                  <CloseButton
                    aria-label='Clear search'
                    onClick={() => setSearch('')}
                  />
                )
              }
            />
          )
        }
      >
        {error && (
          <Text
            role='alert'
            c='var(--danger)'
            size='sm'
          >
            {error}
          </Text>
        )}
        {status === 'idle' && (
          <Text
            size='sm'
            c='dimmed'
          >
            Select a client and projects to see completed tasks that haven’t been invoiced.
          </Text>
        )}
        {status === 'loading' && (
          <Group
            gap={10}
            role='status'
          >
            <Loader size='sm' />
            <Text size='sm'>Loading tasks…</Text>
          </Group>
        )}
        {status === 'error' && (
          <Group role='alert'>
            <Text size='sm'>Couldn’t load tasks.</Text>
            <Button
              variant='default'
              onClick={retry}
            >
              Try again
            </Button>
          </Group>
        )}
        {status === 'ready' && !groups.length && (
          <Text
            size='sm'
            c='dimmed'
          >
            {term ? 'No matching tasks.' : 'No billable tasks found.'}
          </Text>
        )}
      </FormSection>
      {status === 'ready' && groups.length > 0 && (
        <div
          className={classes.list}
          role='region'
          aria-label='Tasks by project'
        >
          {groups.map(group => (
            <TaskGroup
              key={group.project.id}
              {...group}
              {...props}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
