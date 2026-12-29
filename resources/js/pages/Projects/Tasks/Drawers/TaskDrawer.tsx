import type { Task, Upload, TaskForm, Board } from '@/types';
import type { EditorHandle } from '@/components/RichTextEditor';
import Dropzone from '@/components/Dropzone';
import { date } from '@/utils/datetime';
import { usePage } from '@inertiajs/react';
import { Button, Checkbox, Drawer, Group, Skeleton, Text, TextInput } from '@mantine/core';
import { useWindowEvent } from '@mantine/hooks';
import { IconHistory } from '@tabler/icons-react';
import { lazy, Suspense, useRef, useState } from 'react';
import Comments from './Comments';
import Dependencies from './Dependencies';
import Subtasks from './Subtasks';
import TaskHistoryModal from './TaskHistoryModal';
import TaskProperties, { TaskSubscribers } from './TaskProperties';
import classes from './css/TaskDrawer.module.css';

const RichTextEditor = lazy(() => import('@/components/RichTextEditor'));

const drawerTransition = {
  duration: 360,
  exitDuration: 220,
  transition: {
    transitionProperty: 'transform',
    in: {
      transitionTimingFunction: 'cubic-bezier(0.22, 0.72, 0.2, 1)',
    },
    out: {
      transform: 'translateX(var(--drawer-travel))',
      transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.7, 0.25)',
    },
  },
};

type DeferredField = 'name' | 'description' | 'fixed_price';
export type TaskFields = {
  task?: Task;
  data: TaskForm;
  errors: Record<string, string | undefined>;
  updateValue: <K extends keyof TaskForm>(field: K, value: TaskForm[K]) => void;
  readOnly?: boolean;
};
type DrawerProps = Omit<TaskFields, 'errors'> & {
  errors?: TaskFields['errors'];
  opened: boolean;
  onClose: () => void;
  processing?: boolean;
  templatePicker?: React.ReactNode;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  editorRef?: React.Ref<EditorHandle>;
  onFieldFocus?: (name: DeferredField) => void;
  onFieldBlur?: (name: DeferredField) => void;
  onComplete?: (checked: boolean) => void;
  onAttach: (files: Upload[]) => void;
  onRemove: (index: number) => void;
};
export default function TaskDrawer({
  opened,
  onClose,
  task,
  data,
  updateValue,
  errors = {},
  processing,
  templatePicker,
  onSubmit,
  editorRef,
  onFieldFocus,
  onFieldBlur,
  onComplete,
  onAttach,
  onRemove,
}: DrawerProps) {
  const { project } = usePage<Board>().props;
  const formRef = useRef<HTMLFormElement>(null);
  const [historyOpened, setHistoryOpened] = useState(false);
  const readOnly = !!task && !can('edit task');
  const attachmentError = Object.entries(errors).find(
    ([key]) => key === 'attachments' || key.startsWith('attachments.')
  )?.[1];

  const fieldEvents = (name: DeferredField) => ({
    onFocus: () => onFieldFocus?.(name),
    onBlur: () => onFieldBlur?.(name),
  });

  // A modal above the task can unmount during the same Escape event. Only handle
  // keys that originated in this drawer, leaving menus and previews in control.
  useWindowEvent(
    'keydown',
    event => {
      if (!opened || event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      if (
        event.target instanceof Element &&
        event.target.getAttribute?.('data-mantine-stop-propagation') === 'true'
      )
        return;

      const dialog = formRef.current?.closest('[role="dialog"]');
      if (dialog?.querySelector('[data-subtask-dragging="true"]')) return;
      if (event.target !== document.body && (!dialog || !event.composedPath().includes(dialog)))
        return;

      if (
        task &&
        document.activeElement instanceof HTMLElement &&
        formRef.current?.contains(document.activeElement)
      ) {
        document.activeElement.blur();
      }
      onClose();
    },
    { capture: true }
  );

  return (
    <Drawer
      opened={opened}
      closeOnEscape={false}
      onClose={onClose}
      position='right'
      size={1000}
      transitionProps={drawerTransition}
      overlayProps={{
        backgroundOpacity: 0.36,
        blur: 3,
        transitionProps: { duration: 240, exitDuration: 220, timingFunction: 'ease-in-out' },
      }}
      closeButtonProps={{ 'aria-label': 'Close task' }}
      classNames={{
        overlay: classes.overlay,
        content: classes.drawer,
        header: classes.header,
        title: classes.title,
        body: classes.body,
      }}
      title={
        task ? (
          <Group
            wrap='nowrap'
            gap='sm'
          >
            <Checkbox
              size='md'
              radius='xl'
              color='green'
              aria-label='Complete task'
              disabled={!can('complete task')}
              checked={!!task.completed_at}
              onChange={event => onComplete?.(event.currentTarget.checked)}
            />
            <Text
              span
              inherit
              lineClamp={2}
              title={data.name}
              td={task.completed_at ? 'line-through' : undefined}
            >
              #{task.number}: {data.name || task.name}
            </Text>
          </Group>
        ) : (
          'Add new task'
        )
      }
    >
      {task && (
        <div className={classes.meta}>
          <Text
            size='xs'
            c='dimmed'
            truncate
            title={project.name}
          >
            {project.name}
          </Text>
          <Text
            className={classes.author}
            size='xs'
            c='dimmed'
          >
            Created by {task.created_by_user?.name ?? 'Deleted user'} on {date(task.created_at)}
          </Text>
          <Button
            variant='subtle'
            size='compact-sm'
            leftSection={<IconHistory size={15} />}
            onClick={() => setHistoryOpened(true)}
            aria-label='Task history'
            ml='auto'
          >
            History
          </Button>
          <TaskHistoryModal
            task={task}
            opened={historyOpened}
            onClose={() => setHistoryOpened(false)}
          />
        </div>
      )}
      <form
        ref={formRef}
        inert={processing}
        className={classes.form}
        data-editing={!!task}
        onSubmit={onSubmit ?? (event => event.preventDefault())}
      >
        <div className={classes.layout}>
          <div className={classes.content}>
            {templatePicker}
            <TextInput
              label='Name'
              aria-label='Task name'
              maxLength={255}
              placeholder='Task name'
              required={!task}
              data-autofocus={task ? undefined : true}
              value={data.name}
              onChange={event => updateValue('name', event.currentTarget.value)}
              onKeyDown={event => {
                if (task && event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
              {...fieldEvents('name')}
              error={errors.name || (!!task && !data.name.trim())}
              readOnly={readOnly}
            />
            <Suspense
              fallback={
                <Skeleton
                  mt='lg'
                  height={260}
                  aria-label='Loading description editor'
                />
              }
            >
              <RichTextEditor
                ref={editorRef}
                className={classes.editor}
                mt='lg'
                placeholder='Task description'
                content={task ? task.description || '' : data.description}
                height={260}
                onChange={content => updateValue('description', content)}
                {...fieldEvents('description')}
                readOnly={readOnly}
              />
            </Suspense>
            {errors.description && (
              <Text
                c='red'
                size='sm'
                data-error='true'
              >
                {errors.description}
              </Text>
            )}
            <Group
              className={classes.relations}
              gap='xs'
            >
              <Subtasks
                task={task}
                data={data}
                updateValue={updateValue}
                errors={errors}
              />
              {task && opened && <Dependencies task={task} />}
            </Group>
            {!readOnly && (
              <Dropzone
                mt='lg'
                selected={task ? task.attachments : data.attachments}
                onChange={onAttach}
                remove={onRemove}
              />
            )}
            {attachmentError && (
              <Text
                c='red'
                size='sm'
                mt='xs'
                data-error='true'
              >
                {attachmentError}
              </Text>
            )}
            {!task && (
              <TaskSubscribers
                data={data}
                updateValue={updateValue}
                errors={errors}
              />
            )}
          </div>
          <TaskProperties
            task={task}
            data={data}
            updateValue={updateValue}
            errors={errors}
            readOnly={readOnly}
            fixedPriceEvents={fieldEvents('fixed_price')}
          />
          {task && can('view comments') && (
            <Comments
              key={task.id}
              task={task}
            />
          )}
        </div>
        {!task && (
          <footer className={classes.buttons}>
            <Button
              variant='transparent'
              w={100}
              disabled={processing}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type='submit'
              w={120}
              loading={processing}
            >
              Add task
            </Button>
          </footer>
        )}
      </form>
    </Drawer>
  );
}
