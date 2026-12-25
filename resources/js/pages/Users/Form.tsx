import type { User } from '@/types';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import useRoles from '@/hooks/useRoles';
import Layout from '@/layouts/MainLayout';
import AvatarInput from '@/components/AvatarInput';
import {
  Divider,
  MultiSelect,
  NumberInput,
  PasswordInput,
  TextInput,
  SimpleGrid,
} from '@mantine/core';

const UserForm = ({ item }: { item?: User }) => {
  const { getDropdownValues } = useRoles();
  const showRate = can('view user rate');
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('users.update', item.id) : route('users.store'),
    {
      ...(item && { _method: 'put' }),
      avatar: null as File | null,
      job_title: item?.job_title ?? '',
      name: item?.name ?? '',
      phone: item?.phone || '',
      ...(showRate && { rate: ((item?.rate ?? 0) / 100) as number | string }),
      email: item?.email ?? '',
      password: '',
      password_confirmation: '',
      roles: item?.roles ?? [],
    }
  );

  return (
    <RecordForm
      resource='users'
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
          label='Job title'
          placeholder='e.g. Frontend Developer'
          required

          value={form.data.job_title}
          onChange={e => updateValue('job_title', e.target.value)}
          error={form.errors.job_title}
        />
      </SimpleGrid>
      <MultiSelect
        label='Roles'
        placeholder='Select role'
        required
        mt='md'
        value={form.data.roles}
        onChange={values => updateValue('roles', values)}
        data={getDropdownValues({ except: ['client'] })}
        error={form.errors.roles}
      />

      <SimpleGrid
        cols={{ base: 1, xs: 2 }}
        spacing='md'
        mt='md'
      >
        <TextInput
          label='Phone'
          placeholder='Phone number'
          value={form.data.phone}
          onChange={e => updateValue('phone', e.target.value)}
          error={form.errors.phone}
        />

        {showRate && (
          <NumberInput
            label='Hourly rate'
            allowNegative={false}
            clampBehavior='strict'
            decimalScale={2}
            fixedDecimalScale={true}
            prefix='$'
            value={form.data.rate}
            onChange={value => updateValue('rate', value)}
            error={form.errors.rate}
          />
        )}
      </SimpleGrid>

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
UserForm.layout = (page: React.ReactElement<{ item?: unknown }>) => (
  <Layout title={page.props.item ? 'Edit user' : 'Create user'}>{page}</Layout>
);
export default UserForm;
