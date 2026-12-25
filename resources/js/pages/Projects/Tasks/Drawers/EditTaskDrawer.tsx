import type { TaskForm, Board } from '@/types';
import type { EditorHandle } from '@/components/RichTextEditor';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import useTasksStore from '@/hooks/store/useTasksStore';
import { PricingType } from '@/utils/enums';
import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import TaskDrawer from './TaskDrawer';

export function EditTaskDrawer({ tasks }: { tasks: Board['groupedTasks'] }) {
  const editorRef = useRef<EditorHandle>(null);
  const editingFieldRef = useRef<string | null>(null);
  const openedTaskIdRef = useRef<number | null>(null);
  const appliedDescriptionRef = useRef<string | null>(null);
  const { edit, openEditTask, closeEditTask } = useTaskDrawerStore();
  const { findTask, updateTaskProperty, complete, deleteAttachment, uploadAttachments } =
    useTasksStore();
  const { props } = usePage<Board>();
  const { openedTask } = props;

  useEffect(() => {
    if (openedTask) openEditTask(openedTask);
  }, []);

  const task = findTask(edit.task.id, tasks);

  const [data, setData] = useState<TaskForm>({
    group_id: '',
    assigned_to_user_id: '',
    name: '',
    description: '',
    pricing_type: PricingType.HOURLY,
    estimation: 0,
    priority_id: '',
    fixed_price: 0,
    due_on: '',
    hidden_from_clients: false,
    billable: true,
    subscribed_users: [],
    labels: [],
    subtasks: [],
    newSubtask: '',
    attachments: [],
  });

  useEffect(() => {
    if (!edit.opened || !task) {
      if (!edit.opened) {
        editingFieldRef.current = null;
        openedTaskIdRef.current = null;
        appliedDescriptionRef.current = null;
      }

      return;
    }

    const isDifferentTask = openedTaskIdRef.current !== task.id;

    if (isDifferentTask) {
      editingFieldRef.current = null;
      openedTaskIdRef.current = task.id;
      appliedDescriptionRef.current = null;
    }

    const editingField = editingFieldRef.current;
    const fixedPrice = task.fixed_price ? task.fixed_price / 100 : 0;

    setData(current => ({
      group_id: task.group_id || '',
      assigned_to_user_id: task.assigned_to_user_id || '',
      name: editingField === 'name' ? current.name : task.name || '',
      description: editingField === 'description' ? current.description : task.description || '',
      pricing_type: task.pricing_type || PricingType.HOURLY,
      estimation: task.estimation || 0,
      priority_id: task.priority_id || '',
      fixed_price: editingField === 'fixed_price' ? current.fixed_price : fixedPrice,
      due_on: task.due_on ? String(task.due_on).slice(0, 10) : '',
      hidden_from_clients:
        task.hidden_from_clients !== undefined ? task.hidden_from_clients : false,
      billable: task.billable !== undefined ? task.billable : true,
      subscribed_users: (task.subscribed_users || []).map(item => item.id.toString()),
      subtasks: [],
      newSubtask: '',
      attachments: [],
      labels: (task.labels || []).map(item => item.id),
    }));

    const description = task.description || '';

    if (editingField !== 'description' && appliedDescriptionRef.current !== description) {
      appliedDescriptionRef.current = description;
      editorRef.current?.setContent(description);
    }
  }, [edit.opened, task]);

  if (!task) return null;
  const updateValue = <K extends keyof TaskForm>(field: K, value: TaskForm[K]) => {
    setData(current => ({ ...current, [field]: value }));

    if (field !== 'newSubtask' && !['name', 'description', 'fixed_price'].includes(field)) {
      updateTaskProperty(task, field, value, props);
    }
  };

  const handleFieldBlur = (field: 'name' | 'description' | 'fixed_price') => {
    editingFieldRef.current = null;
    if (field === 'name' && !data.name.trim()) {
      setData(current => ({ ...current, name: task.name }));
      return;
    }

    const value = field === 'fixed_price' ? Math.round(Number(data[field]) * 100) : data[field];
    if (value !== (task[field] ?? (field === 'fixed_price' ? 0 : ''))) {
      updateTaskProperty(task, field, value, props);
    }
  };

  return (
    <TaskDrawer
      key={task.id}
      opened={edit.opened}
      onClose={closeEditTask}
      task={task}
      data={data}
      updateValue={updateValue}
      onComplete={checked => complete(task, checked)}
      editorRef={editorRef}
      onFieldFocus={field => {
        editingFieldRef.current = field;
      }}
      onFieldBlur={handleFieldBlur}
      onAttach={files => uploadAttachments(task, files)}
      onRemove={index => deleteAttachment(task, index)}
    />
  );
}
