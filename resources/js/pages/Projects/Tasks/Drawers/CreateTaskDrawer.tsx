import type { TaskForm, Board } from '@/types';
import { openConfirmModal } from '@/components/ConfirmModal';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useForm from '@/hooks/useForm';
import { PricingType } from '@/utils/enums';
import { usePage } from '@inertiajs/react';
import omit from 'lodash/omit';
import { useEffect, useState, useRef } from 'react';
import { Text, Stack } from '@mantine/core';
import axios from 'axios';
import type { EditorHandle } from '@/components/RichTextEditor';
import TaskPicker from './TaskPicker';
import TaskDrawer from './TaskDrawer';

export function CreateTaskDrawer() {
  const { create, closeCreateTask } = useTaskDrawerStore();
  const {
    project,
    auth: { user },
  } = usePage<Board>().props;

  const [result, setResult] = useState<{ request: typeof create; error?: string }>();
  const loading = !!create.template && result?.request !== create;
  const error = result?.request === create && result.error;
  const editor = useRef<EditorHandle>(null);
  const initial: TaskForm = {
    group_id: create.group_id ? create.group_id.toString() : '',
    assigned_to_user_id: '',
    name: '',
    description: '',
    pricing_type: project?.default_pricing_type || PricingType.HOURLY,
    estimation: '',
    priority_id: null,
    fixed_price: '',
    due_on: '',
    hidden_from_clients: false,
    billable: true,
    subscribed_users: [user!.id.toString()],
    labels: [],
    subtasks: [],
    newSubtask: '',
    attachments: [],
  };

  const [form, submit, updateValue] = useForm(
    'post',
    route('projects.tasks.store', [route().params.project]),
    {
      ...initial,
    }
  );

  form.transform(({ subtasks, newSubtask, ...fields }) => ({
    ...fields,
    subtasks: [
      ...subtasks.map(item => omit(item, 'id')),
      ...(newSubtask.trim() ? [{ name: newSubtask.trim() }] : []),
    ],
  }));

  useEffect(() => {
    // Keep the submitted or discarded values visible while the drawer slides out.
    if (!create.opened) return;
    updateValue(initial);
    editor.current?.setContent('');
  }, [create.opened]);

  useEffect(() => {
    if (!create.opened || !create.template) return;
    const controller = new AbortController();
    axios
      .get<TaskForm>(route('projects.tasks.template', [project.id, create.template]), {
        signal: controller.signal,
      })
      .then(({ data }) => {
        setResult({ request: create });
        updateValue({
          ...initial,
          ...data,
          group_id: initial.group_id || data.group_id,
          description: data.description ?? '',
          estimation: data.estimation ?? '',
          fixed_price: data.fixed_price ?? '',
          subtasks: data.subtasks.map((item, index) => ({ ...item, id: -index - 1 })),
        });
        editor.current?.setContent(data.description ?? '');
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult({
            request: create,
            error: 'Could not load the template. Choose another task or retry.',
          });
      });
    return () => controller.abort();
  }, [create]);

  const useTemplate = (id: number) => {
    const apply = () => useTaskDrawerStore.getState().openCreateTask(create.group_id, id);
    if (JSON.stringify(form.data) === JSON.stringify(initial)) return apply();
    openConfirmModal({
      title: 'Replace this draft?',
      type: 'warning',
      content: 'The template will replace your unsaved task details, checklist and attachments.',
      confirmLabel: 'Use template',
      onConfirm: apply,
    });
  };

  const closeDrawer = (force = false) => {
    if (force || (JSON.stringify(form.data) === JSON.stringify(initial) && !form.processing)) {
      closeCreateTask();
    } else {
      openConfirmModal({
        type: 'danger',
        title: 'Discard changes?',
        content: `All unsaved changes will be lost.`,
        confirmLabel: 'Discard',
        confirmProps: { color: 'red' },
        onConfirm: () => closeCreateTask(),
      });
    }
  };

  const removeAttachment = (index: number) => {
    const files = [...form.data.attachments];
    files.splice(index, 1);
    updateValue('attachments', files);
  };

  return (
    <TaskDrawer
      opened={create.opened}
      onClose={() => closeDrawer()}
      data={form.data}
      errors={form.errors}
      processing={form.processing || loading}
      editorRef={editor}
      templatePicker={
        <Stack
          gap='xs'
          mb='md'
        >
          {loading ? (
            <Text
              size='sm'
              c='dimmed'
            >
              Loading template…
            </Text>
          ) : (
            <TaskPicker
              project={project.id}
              label='Use a task as a template'
              onPick={useTemplate}
            />
          )}
          {error && (
            <Text
              role='alert'
              size='sm'
              c='red'
            >
              {error}
            </Text>
          )}
        </Stack>
      }
      updateValue={updateValue}
      onSubmit={event =>
        submit(event, {
          onSuccess: () => closeDrawer(true),
          forceFormData: true,
        })
      }
      onAttach={files => updateValue('attachments', files)}
      onRemove={removeAttachment}
    />
  );
}
