import type { Subtask } from '@/types';
import type { TaskFields } from './TaskDrawer';
import type { DropResult } from '@hello-pangea/dnd';
import { openConfirmModal } from '@/components/ConfirmModal';
import { previewTask } from '@/hooks/store/boardChanges';
import useTasksStore from '@/hooks/store/useTasksStore';
import { reorder } from '@/utils/reorder';
import { completedSubtasks } from '@/utils/task';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import {
  ActionIcon,
  Button,
  Checkbox,
  CloseButton,
  Group,
  Progress,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { IconGripVertical, IconPlus, IconTrash, IconUserPlus } from '@tabler/icons-react';
import axios from 'axios';
import { useRef, useState } from 'react';
import { AssigneeSelect, usePeople } from './TaskProperties';
import classes from './css/Subtasks.module.css';

function SubtaskTitle({
  item,
  onSave,
}: {
  item: Subtask;
  onSave: (values: Partial<Subtask>) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <UnstyledButton
        className={classes.name}
        disabled={!can('edit task')}
        onClick={() => setEditing(true)}
      >
        {item.name}
      </UnstyledButton>
    );
  }

  return (
    <TextInput
      autoFocus
      size='sm'
      className={classes.editor}
      aria-label='Subtask title'
      data-mantine-stop-propagation='true'
      defaultValue={item.name}
      maxLength={255}
      onBlur={event => {
        const name = event.currentTarget.value.trim();
        setEditing(false);
        if (name && name !== item.name) onSave({ name });
      }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') {
          event.currentTarget.value = item.name;
          event.currentTarget.blur();
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function SubtaskRow({
  item,
  index,
  people,
  movable,
  change,
  remove,
}: {
  item: Subtask;
  index: number;
  people: ReturnType<typeof usePeople>;
  movable: boolean;
  change: (item: Subtask, values: Partial<Subtask>) => void;
  remove: (item: Subtask) => void;
}) {
  const editable = can('edit task');
  const checked = !!(item.completed_at || item.completed);

  return (
    <Draggable
      draggableId={'subtask-' + item.id}
      index={index}
      isDragDisabled={!movable}
    >
      {(drag, state) => (
        <div
          ref={drag.innerRef}
          {...drag.draggableProps}
          className={classes.row}
          data-done={checked}
          data-subtask-dragging={state.isDragging}
        >
          {movable && (
            <div
              {...drag.dragHandleProps}
              className={classes.handle}
              aria-label={'Move ' + item.name}
            >
              <IconGripVertical
                size={17}
                aria-hidden
              />
            </div>
          )}
          <Checkbox
            size='sm'
            radius='xl'
            color='green'
            disabled={!can('complete task')}
            checked={checked}
            aria-label={'Complete ' + item.name}
            onChange={event => change(item, { completed: event.currentTarget.checked })}
          />
          <SubtaskTitle
            item={item}
            onSave={values => change(item, values)}
          />
          <AssigneeSelect
            size='xs'
            readOnly={!editable}
            subtaskName={item.name}
            placeholder='Unassigned'
            people={people}
            variant='unstyled'
            className={classes.assignee}
            comboboxProps={{ width: 240, position: 'bottom-end' }}
            leftSection={
              <IconUserPlus
                size={16}
                aria-hidden
              />
            }
            value={item.assigned_to_user_id}
            onChange={value => change(item, { assigned_to_user_id: value })}
          />
          {editable && (
            <ActionIcon
              variant='subtle'
              color='gray'
              className={classes.remove}
              aria-label={'Delete ' + item.name}
              onClick={() => remove(item)}
            >
              <IconTrash size={16} />
            </ActionIcon>
          )}
        </div>
      )}
    </Draggable>
  );
}

export default function Subtasks({ task, data, updateValue, errors }: TaskFields) {
  const people = usePeople(data.hidden_from_clients);
  const updateTask = useTasksStore(state => state.updateTaskLocally);
  const pendingSave = useRef(Promise.resolve(true));
  const addButton = useRef<HTMLButtonElement>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ action: string; message: string } | null>(null);
  const nextId = useRef(0);
  const editable = can('edit task');
  const movable = can('reorder task');
  const items = task?.subtasks ?? data.subtasks ?? [];
  const title = task ? draft : data.newSubtask;
  const setTitle = (value: string) => (task ? setDraft(value) : updateValue('newSubtask', value));
  const done = completedSubtasks(items);
  const message =
    error?.message ||
    Object.entries(errors).find(([key]) => key === 'subtasks' || key.startsWith('subtasks.'))?.[1];

  if (!editable && !items.length) return null;

  const save = (
    action: 'store' | 'update' | 'destroy' | 'reorder',
    payload: (Partial<Subtask> & { ids?: number[] }) | null,
    item?: Subtask
  ) => {
    if (!task) return;
    const params = [task.project_id, task.id];
    if (item) params.push(item.id);
    const url = route('projects.tasks.subtasks.' + action, params);
    const method = { store: 'post', update: 'patch', destroy: 'delete', reorder: 'post' }[action];
    setError(null);
    const clear = previewTask(task.id, current => {
      if (action === 'destroy') {
        current.subtasks = current.subtasks.filter(row => row.id !== item?.id);
      } else if (action === 'update') {
        const row = current.subtasks.find(row => row.id === item?.id);
        if (!row) return;
        if (payload?.completed !== undefined) row.completed_at = null;
        Object.assign(row, payload);
      } else if (payload?.ids) {
        const ids = payload.ids;
        current.subtasks.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      }
    });
    // Responses contain the full checklist, so apply rapid edits in the order they were made.
    pendingSave.current = pendingSave.current.then(async () => {
      try {
        const { data } = await axios<Subtask[]>({ url, method, data: payload });
        updateTask(task.id, 'subtasks', data);
        return true;
      } catch (e) {
        setError({
          action,
          message:
            (axios.isAxiosError(e) && e.response?.data?.message) ||
            'Could not save subtasks. Please try again.',
        });
        return false;
      } finally {
        clear();
      }
    });
    return pendingSave.current;
  };

  const closeEntry = () => {
    if (error?.action === 'store') setError(null);
    setTitle('');
    setAdding(false);
    requestAnimationFrame(() => addButton.current?.focus());
  };

  const add = async (keepOpen = false) => {
    const name = title.trim();
    if (!name || saving) return;
    if (task) {
      setSaving(true);
      const saved = await save('store', { name });
      setSaving(false);
      if (!saved) return;
    } else {
      updateValue('subtasks', [...items, { id: ++nextId.current, name }]);
    }
    if (keepOpen) setTitle('');
    else closeEntry();
  };

  const change = (item: Subtask, values: Partial<Subtask>) => {
    if (task) return save('update', values, item);
    updateValue(
      'subtasks',
      items.map(row => (row.id === item.id ? { ...row, ...values } : row))
    );
  };

  const remove = (item: Subtask) =>
    openConfirmModal({
      type: 'danger',
      title: 'Delete subtask?',
      content: `“${item.name}” will be permanently deleted.`,
      confirmLabel: 'Delete',
      onConfirm: () =>
        task
          ? save('destroy', null, item)
          : updateValue(
              'subtasks',
              items.filter(row => row.id !== item.id)
            ),
    });

  const onDragEnd = ({ source, destination }: DropResult) => {
    if (!destination || source.index === destination.index) return;
    const next = reorder(items, source.index, destination.index);
    if (!task) return updateValue('subtasks', next);
    save('reorder', { ids: next.map(item => item.id) });
  };

  return (
    <section
      className={classes.section}
      aria-label='Subtasks'
    >
      {items.length > 0 && (
        <>
          <Group
            justify='space-between'
            mb={8}
          >
            <Text
              size='sm'
              fw={600}
            >
              Subtasks
            </Text>
            <Text
              size='xs'
              fw={500}
              className={classes.summary}
              data-complete={done === items.length}
              aria-live='polite'
            >
              {done} of {items.length} done
            </Text>
          </Group>
          <Progress
            aria-label='Subtask progress'
            value={(100 * done) / items.length}
            color={done === items.length ? 'teal' : 'blue'}
            size={5}
            mb={6}
          />
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId='subtasks'>
              {drop => (
                <div
                  {...drop.droppableProps}
                  ref={drop.innerRef}
                >
                  {items.map((item, index) => (
                    <SubtaskRow
                      key={item.id}
                      item={item}
                      index={index}
                      people={people}
                      movable={movable}
                      change={change}
                      remove={remove}
                    />
                  ))}
                  {drop.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </>
      )}
      {editable && !adding && (
        <Button
          ref={addButton}
          type='button'
          variant='subtle'
          className={classes.add}
          mt={items.length ? 8 : 0}
          leftSection={
            <IconPlus
              size={18}
              aria-hidden
            />
          }
          onClick={() => setAdding(true)}
        >
          Add subtask
        </Button>
      )}
      {editable && adding && (
        <Group
          wrap='nowrap'
          gap={8}
          mt={items.length ? 8 : 0}
          onKeyDown={event => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing && !saving) closeEntry();
          }}
        >
          <TextInput
            autoFocus
            className={classes.editor}
            aria-label='New subtask title'
            placeholder='Subtask title'
            data-mantine-stop-propagation='true'
            value={title}
            readOnly={saving}
            maxLength={255}
            onChange={event => setTitle(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                add(true);
              }
            }}
          />
          <Button
            type='button'
            data-mantine-stop-propagation='true'
            disabled={!title.trim()}
            loading={saving}
            onClick={() => add()}
          >
            Add
          </Button>
          <CloseButton
            size='lg'
            type='button'
            aria-label='Cancel adding subtask'
            data-mantine-stop-propagation='true'
            disabled={saving}
            onClick={closeEntry}
          />
        </Group>
      )}
      {message && (
        <Text
          size='sm'
          c='red'
          data-error='true'
          role='alert'
        >
          {message}
        </Text>
      )}
    </section>
  );
}
