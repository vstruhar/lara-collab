import type { Board, Task } from '@/types';
import { openConfirmModal } from '@/components/ConfirmModal';
import { hasRoles } from '@/utils/user';
import { router, usePage } from '@inertiajs/react';
import { Button, Checkbox, Group, Select, Text } from '@mantine/core';
import { boardMutation, changeTasks } from '@/hooks/store/boardChanges';
import classes from './css/Header.module.css';
import { IconChecks, IconX } from '@tabler/icons-react';
import { createContext, useContext, useState } from 'react';

type Selection = {
  ids: number[] | null;
  set: (ids: number[] | null) => void;
};
const Context = createContext<Selection | null>(null);

export function TaskSelection({ children }: { children: React.ReactNode }) {
  const [ids, set] = useState<number[] | null>(null);
  return <Context value={{ ids, set }}>{children}</Context>;
}

export function useSelection(task: Task, className?: string) {
  const selection = useContext(Context);
  if (!selection?.ids) return null;
  const { ids, set } = selection;
  const checked = ids.includes(task.id);
  return (
    <Checkbox
      className={className}
      radius='xs'
      size='sm'
      aria-label={'Select ' + task.name}
      checked={checked}
      disabled={!checked && ids.length >= 100}
      onChange={() => set(checked ? ids.filter(id => id !== task.id) : [...ids, task.id])}
    />
  );
}

export function SelectTasks() {
  const selection = useContext(Context);
  if (
    !selection ||
    route().params.archived ||
    !['edit task', 'complete task', 'reorder task', 'archive task'].some(permission =>
      can(permission)
    )
  )
    return null;
  const Icon = selection.ids ? IconX : IconChecks;
  return (
    <Button
      className={classes.select}
      aria-label={selection.ids ? 'Cancel selection' : 'Select'}
      title={selection.ids ? 'Cancel selection' : 'Select tasks'}
      aria-pressed={!!selection.ids}
      variant={selection.ids ? 'light' : 'default'}
      onClick={() => selection.set(selection.ids ? null : [])}
    >
      <Icon
        size={17}
        stroke={2}
        aria-hidden
      />
      <span>{selection.ids ? 'Cancel' : 'Select'}</span>
    </Button>
  );
}

export function BulkActions({ tasks }: { tasks: Record<number, Task[]> }) {
  const selection = useContext(Context);
  if (!selection?.ids) return null;
  return (
    <Controls
      selected={Object.values(tasks)
        .flat()
        .filter(task => selection.ids?.includes(task.id))}
      clear={() => selection.set(null)}
    />
  );
}

function Controls({ selected, clear }: { selected: Task[]; clear: () => void }) {
  const { project, taskGroups, labels, usersWithAccessToProject } = usePage<Board>().props;
  const [action, choose] = useState<string | null>(null);
  const [value, pick] = useState<string | null>(null);
  const [saving, save] = useState(false);
  const [error, setError] = useState('');
  const actions = [
    { value: 'assign', label: 'Assign to', permission: 'edit task' },
    { value: 'move', label: 'Move to group', permission: 'reorder task' },
    { value: 'label', label: 'Add label', permission: 'edit task' },
    { value: 'complete', label: 'Complete', permission: 'complete task' },
    { value: 'archive', label: 'Archive', permission: 'archive task' },
  ].filter(item => can(item.permission));
  const hidden = selected.some(task => task.hidden_from_clients);
  const options =
    action === 'move'
      ? taskGroups
      : action === 'label'
        ? labels
        : action === 'assign'
          ? usersWithAccessToProject.filter(user => !hidden || !hasRoles(user, ['client']))
          : null;
  const archive = action === 'archive';

  function apply() {
    function submit() {
      const ids = selected.map(task => task.id);
      const id = Number(value);
      const label = labels.find(item => item.id === id);
      const user = usersWithAccessToProject.find(item => item.id === id);
      const preview = changeTasks(
        ids,
        archive
          ? undefined
          : task => {
              if (action === 'complete') task.completed_at ??= true;
              if (action === 'assign' && user) {
                task.assigned_to_user_id = id;
                task.assigned_to_user = user;
              }
              if (action === 'label' && label && !task.labels.some(item => item.id === id)) {
                task.labels.push(label);
              }
              if (action === 'move') task.group_id = id;
            }
      );
      save(true);
      setError('');
      router.post(
        route('projects.tasks.bulk', project.id),
        { ids, action, value },
        {
          ...boardMutation('update selected tasks', preview, () => save(false)),
          onSuccess: clear,
          onError: errors => setError(Object.values(errors)[0]),
        }
      );
    }
    if (archive)
      openConfirmModal({
        type: 'danger',
        title: 'Archive selected tasks',
        content: `Archive ${selected.length} selected tasks? You can restore them from the archive.`,
        confirmLabel: 'Archive',
        onConfirm: submit,
      });
    else submit();
  }

  if (saving && archive) return null;

  return (
    <Group
      mt='md'
      gap='xs'
      role='group'
      className={classes.bulk}
      aria-label='Bulk actions'
    >
      <Text
        fw={600}
        size='sm'
        aria-live='polite'
      >
        {selected.length} selected{selected.length === 100 && ' (limit reached)'}
      </Text>
      <Select
        aria-label='Bulk action'
        placeholder='Choose action'
        data={actions}
        value={action}
        onChange={next => {
          choose(next);
          pick(null);
          setError('');
        }}
        disabled={saving}
        comboboxProps={{ styles: { dropdown: { overscrollBehavior: 'contain' } } }}
      />
      {options && (
        <Select
          key={action}
          comboboxProps={{ styles: { dropdown: { overscrollBehavior: 'contain' } } }}
          aria-label='Apply to'
          placeholder='Select option'
          data={options.map(item => ({ value: String(item.id), label: item.name }))}
          value={value}
          onChange={pick}
          searchable
          nothingFoundMessage='No matching options'
          disabled={saving}
        />
      )}
      <Button
        disabled={
          !action ||
          !selected.length ||
          (!!options && !options.some(item => String(item.id) === value))
        }
        loading={saving}
        color={archive ? 'red' : undefined}
        onClick={apply}
      >
        {archive ? 'Archive' : 'Apply'}
      </Button>
      {error && (
        <Text
          size='sm'
          c='red'
          role='alert'
        >
          {error}
        </Text>
      )}
    </Group>
  );
}
