import type { User, Named, Option } from '@/types';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import AvatarInput from '@/components/AvatarInput';
import { Divider, MultiSelect, PasswordInput, TextInput, SimpleGrid } from '@mantine/core';

const ClientForm = ({
  item,
  dropdowns: { companies },
}: {
  item?: User & { companies: Named[] };
  dropdowns: { companies: Option[] };
}) => {
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('clients.users.update', item.id) : route('clients.users.store'),
    {
      ...(item && { _method: 'put' }),
      avatar: null as File | null,
      name: item?.name ?? '',
      phone: item?.phone || '',
      email: item?.email ?? '',
      password: '',
      password_confirmation: '',
      companies: item?.companies.map(i => i.id.toString()) ?? [],
    }
  );

  return (
    <RecordForm
      resource='clients.users'
      item={item}
      form={form}
      submit={submit}
      forceFormData
    >
      <AvatarInput
        form={form}
        avatar={item?.avatar}
        updateValue={updateValue}
      />

      <SimpleGrid
        cols={{ base: 1, xs: 2 }}
        spacing='md'
        mt='md'
      >
        <TextInput
          label='Name'
          placeholder='Full name'
          required

          value={form.data.name}
          onChange={e => updateValue('name', e.target.value)}
          error={form.errors.name}
        />

        <TextInput
          label='Phone'
          placeholder='Phone number'

          value={form.data.phone}
          onChange={e => updateValue('phone', e.target.value)}
          error={form.errors.phone}
        />
      </SimpleGrid>
      <MultiSelect
        label='Companies'
        placeholder='Select companies'
        required={!!item}
        description={
          !item && can('create client company') && !form.data.companies.length
            ? 'Leave empty to create a company after saving this client.'
            : undefined
        }
        mt='md'
        value={form.data.companies}
        onChange={values => updateValue('companies', values)}
        data={companies}
        error={form.errors.companies}
      />

      <Divider
        mt='xl'
        mb='md'
        label='Login credentials'
        labelPosition='left'
      />

      <TextInput
        label='Email'
        placeholder='Email address'
        required
        value={form.data.email}
        onChange={e => updateValue('email', e.target.value)}
        onBlur={() => form.validate('email')}
        error={form.errors.email}
      />

      <SimpleGrid
        cols={{ base: 1, xs: 2 }}
        spacing='md'
        mt='md'
      >
        <PasswordInput
          required={!item}
          label='Password'
          placeholder={item ? 'Leave blank to keep password' : 'Enter password'}

          value={form.data.password}
          onChange={e => updateValue('password', e.target.value)}
          error={form.errors.password}
        />

        <PasswordInput
          required={!item}
          label='Confirm password'
          placeholder='Confirm password'

          value={form.data.password_confirmation}
          onChange={e => updateValue('password_confirmation', e.target.value)}
          error={form.errors.password_confirmation}
        />
      </SimpleGrid>
    </RecordForm>
  );
};
ClientForm.layout = (page: React.ReactElement<{ item?: unknown }>) => (
  <Layout title={page.props.item ? 'Edit client' : 'Create client'}>{page}</Layout>
);
export default ClientForm;
