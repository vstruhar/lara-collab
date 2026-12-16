import Dropzone from '@/components/Dropzone';
import RichTextEditor from '@/components/RichTextEditor';
import { date } from '@/utils/datetime';
import { hasRoles } from '@/utils/user';
import { usePage } from '@inertiajs/react';
import { Button, Checkbox, Drawer, Group, Text, Textarea, UnstyledButton } from '@mantine/core';
import { useWindowEvent } from '@mantine/hooks';
import {
  IconAlignLeft,
  IconCircleCheck,
  IconCirclePlus,
  IconEye,
  IconEyeOff,
  IconHistory,
  IconPlus,
  IconReceipt,
  IconReceiptOff,
} from '@tabler/icons-react';
import { useRef, useState } from 'react';
import Comments from './Comments';
import TaskHistoryModal from './TaskHistoryModal';
import TaskProperties from './TaskProperties';
import classes from './css/TaskDrawer.module.css';

export default function TaskDrawer({
  opened,
  onClose,
  task,
  data,
  updateValue,
  errors = {},
  processing,
  onSubmit,
  editorRef,
  onFieldFocus,
  onFieldBlur,
  onComplete,
  onAttach,
  onRemove,
}) {
  const {
    project,
    auth: { user },
  } = usePage().props;
  const formRef = useRef(null);
  const [historyOpened, setHistoryOpened] = useState(false);
  const readOnly = !!task && !can('edit task');
  const TaskIcon = task ? IconCircleCheck : IconCirclePlus;
  const VisibilityIcon = data.hidden_from_clients ? IconEyeOff : IconEye;
  const BillingIcon = data.billable ? IconReceipt : IconReceiptOff;
  const attachmentError = Object.entries(errors).find(
    ([key]) => key === 'attachments' || key.startsWith('attachments.')
  )?.[1];

  const fieldEvents = name => ({
    onFocus: () => onFieldFocus?.(name),
    onBlur: () => onFieldBlur?.(name),
  });

  // A modal above the task can unmount during the same Escape event. Only handle
  // keys that originated in this drawer, leaving menus and previews in control.
  useWindowEvent(
    'keydown',
    event => {
      if (!opened || event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      if (event.target.getAttribute?.('data-mantine-stop-propagation') === 'true') return;

      const dialog = formRef.current?.closest('[role="dialog"]');
      if (event.target !== document.body && !event.composedPath().includes(dialog)) return;

      if (task && formRef.current?.contains(document.activeElement)) {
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
      size={1040}
      closeButtonProps={{ 'aria-label': 'Close task' }}
      classNames={{
        content: classes.drawer,
        header: classes.header,
        title: classes.meta,
        body: classes.body,
      }}
      title={
        <>
          <span className={classes.identity}>
            <TaskIcon size={16} />
            {task ? `Task #${task.number}` : 'New task'}
          </span>
          <span
            className={classes.project}
            title={project.name}
          >
            {project.name}
          </span>
          {task && (
            <span className={classes.author}>
              Created by {task.created_by_user.name} on {date(task.created_at)}
            </span>
          )}
        </>
      }
    >
      <form
        ref={formRef}
        className={classes.form}
        onSubmit={onSubmit ?? (event => event.preventDefault())}
      >
        <div className={classes.heading}>
          <div className={classes.name}>
            {task && (
              <Checkbox
                size='md'
                radius='xl'
                color='green'
                aria-label='Complete task'
                disabled={!can('complete task')}
                checked={!!task.completed_at}
                onChange={event => onComplete(event.currentTarget.checked)}
              />
            )}
            <Textarea
              variant='unstyled'
              autosize
              maxRows={6}
              aria-label='Task name'
              placeholder='Task name'
              required
              data-autofocus={task ? undefined : true}
              value={data.name}
              onChange={event =>
                updateValue('name', event.currentTarget.value.replace(/[\r\n]+/g, ' '))
              }
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (task) event.currentTarget.blur();
                  else event.currentTarget.form.requestSubmit();
                }
              }}
              {...fieldEvents('name')}
              error={errors.name || (!!task && !data.name.trim())}
              readOnly={readOnly}
              data-completed={!!task?.completed_at}
              className={classes.title}
            />
          </div>
          <Group gap={6}>
            {!hasRoles(user, ['client']) && (
              <UnstyledButton
                className={classes.toggle}
                disabled={readOnly}
                aria-label='Hidden from clients'
                aria-pressed={!!data.hidden_from_clients}
                title={data.hidden_from_clients ? 'Hidden from clients' : 'Visible to clients'}
                onClick={() => updateValue('hidden_from_clients', !data.hidden_from_clients)}
              >
                <VisibilityIcon size={16} />
                {data.hidden_from_clients ? 'Hidden' : 'Visible'}
              </UnstyledButton>
            )}
            <UnstyledButton
              className={classes.toggle}
              disabled={readOnly}
              aria-label='Billable'
              aria-pressed={!!data.billable}
              onClick={() => updateValue('billable', !data.billable)}
            >
              <BillingIcon size={16} />
              {data.billable ? 'Billable' : 'Non-billable'}
            </UnstyledButton>
          </Group>
        </div>

        <div className={classes.layout}>
          <section className={classes.content}>
            <h3 className={classes.sectionTitle}>
              <IconAlignLeft size={18} />
              Description
            </h3>
            <RichTextEditor
              ref={editorRef}
              className={classes.editor}
              placeholder='Add a description…'
              content={task?.description || ''}
              height={task ? 148 : 256}
              onChange={content => updateValue('description', content)}
              {...fieldEvents('description')}
              readOnly={readOnly}
            />
            {errors.description && (
              <Text
                c='red'
                size='sm'
                data-error='true'
              >
                {errors.description}
              </Text>
            )}
            {!readOnly && (
              <Dropzone
                mt='md'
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
          </section>
          <TaskProperties
            task={task}
            data={data}
            updateValue={updateValue}
            errors={errors}
            readOnly={readOnly}
            fixedPriceEvents={fieldEvents('fixed_price')}
          />
          {task && (
            <section className={classes.activity}>
              <Button
                variant='subtle'
                size='compact-sm'
                leftSection={<IconHistory size={16} />}
                onClick={() => setHistoryOpened(true)}
                aria-label='Task history'
                className={classes.history}
              >
                History
              </Button>
              {can('view comments') && <Comments task={task} />}
              <TaskHistoryModal
                task={task}
                opened={historyOpened}
                onClose={() => setHistoryOpened(false)}
              />
            </section>
          )}
        </div>
        {!task && (
          <footer className={classes.buttons}>
            <Button
              variant='default'
              disabled={processing}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type='submit'
              leftSection={<IconPlus size={16} />}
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
