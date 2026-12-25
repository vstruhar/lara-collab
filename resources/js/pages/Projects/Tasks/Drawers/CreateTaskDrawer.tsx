import type { TaskForm, Board } from '@/types';
import { openConfirmModal } from '@/components/ConfirmModal';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useForm from '@/hooks/useForm';
import { PricingType } from '@/utils/enums';
import { usePage } from '@inertiajs/react';
import omit from 'lodash/omit';
import { useEffect } from 'react';
import TaskDrawer from './TaskDrawer';

export function CreateTaskDrawer() {
  const { create, closeCreateTask } = useTaskDrawerStore();
  const {
    project,
    auth: { user },
  } = usePage<Board>().props;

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
    if (create.opened) updateValue({ ...initial });
  }, [create.opened]);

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
      processing={form.processing}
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
