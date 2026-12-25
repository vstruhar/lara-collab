import type { Priority } from '@/types';
import FormColorInput from '@/components/FormColorInput';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { NumberInput, TextInput } from '@mantine/core';

const PriorityForm = ({ item }: { item?: Priority }) => {
  const [form, submit, updateValue] = useForm(
    'post',
    item
      ? route('settings.task-priorities.update', item.id)
      : route('settings.task-priorities.store'),
    {
      ...(item && { _method: 'put' }),
      label: item?.label ?? '',
      color: item?.color || '',
      order: item?.order ?? '',
    }
  );

  return (
    <RecordForm
      resource='settings.task-priorities'
      item={item}
      form={form}
      submit={submit}
    >
      <TextInput
        label='Label'
        placeholder='Priority label'
        required
        value={form.data.label}
        onChange={e => updateValue('label', e.target.value)}
        error={form.errors.label}
      />
      <FormColorInput
        value={form.data.color}
        onChange={color => updateValue('color', color)}
        error={form.errors.color}
      />
      <NumberInput
        label='Order'
        placeholder='Display order (e.g., 1, 2, 3)'
        required
        mt='md'
        min={1}
        value={form.data.order}
        onChange={value => updateValue('order', value)}
        error={form.errors.order}
      />
    </RecordForm>
  );
};
PriorityForm.layout = (page: React.ReactElement<{ item?: unknown }>) => (
  <Layout title={page.props.item ? 'Edit priority' : 'Create priority'}>{page}</Layout>
);
export default PriorityForm;
