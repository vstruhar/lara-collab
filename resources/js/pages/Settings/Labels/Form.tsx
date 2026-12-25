import type { Label } from '@/types';
import FormColorInput from '@/components/FormColorInput';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { TextInput } from '@mantine/core';

const LabelForm = ({ item }: { item?: Label }) => {
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('settings.labels.update', item.id) : route('settings.labels.store'),
    {
      ...(item && { _method: 'put' }),
      name: item?.name ?? '',
      color: item?.color || '',
    }
  );

  return (
    <RecordForm
      resource='settings.labels'
      item={item}
      form={form}
      submit={submit}
    >
      <TextInput
        label='Name'
        placeholder='Label name'
        required
        value={form.data.name}
        onChange={e => updateValue('name', e.target.value)}
        error={form.errors.name}
      />
      <FormColorInput
        value={form.data.color}
        onChange={color => updateValue('color', color)}
        error={form.errors.color}
      />
    </RecordForm>
  );
};
LabelForm.layout = (page: React.ReactElement<{ item?: unknown }>) => (
  <Layout title={page.props.item ? 'Edit label' : 'Create label'}>{page}</Layout>
);
export default LabelForm;
