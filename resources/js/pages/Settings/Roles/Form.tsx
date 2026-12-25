import type { Named } from '@/types';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { Chip, Fieldset, Group, Text, TextInput, Title } from '@mantine/core';

const RoleForm = ({
  item,
  allPermissionsGrouped,
}: {
  item?: Named & { permissions: string[] };
  allPermissionsGrouped: Record<string, string[]>;
}) => {
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('settings.roles.update', item.id) : route('settings.roles.store'),
    {
      ...(item && { _method: 'put' }),
      name: item?.name ?? '',
      permissions: item?.permissions ?? [],
    }
  );

  return (
    <RecordForm
      resource='settings.roles'
      item={item}
      form={form}
      submit={submit}
    >
      {item?.name !== 'client' && (
        <TextInput
          label='Name'
          placeholder='Role name'
          required
          value={form.data.name}
          onChange={e => updateValue('name', e.target.value)}
          error={form.errors.name}
        />
      )}

      <Title
        order={3}
        mt={item?.name !== 'client' ? 'xl' : ''}
      >
        Permissions
      </Title>
      {form.errors.permissions && (
        <Text
          c='red'
          size='sm'
          role='alert'
        >
          {form.errors.permissions}
        </Text>
      )}

      {Object.keys(allPermissionsGrouped).map(group => (
        <Fieldset
          legend={group}
          key={group}
          tt='capitalize'
          mt='sm'
        >
          <Chip.Group
            multiple
            value={form.data.permissions}
            onChange={permissions => updateValue('permissions', permissions)}
          >
            <Group
              justify='start'
              gap='sm'
            >
              {allPermissionsGrouped[group].map(permission => (
                <Chip
                  key={permission}
                  value={permission}
                  radius='sm'
                >
                  {permission}
                </Chip>
              ))}
            </Group>
          </Chip.Group>
        </Fieldset>
      ))}
    </RecordForm>
  );
};
RoleForm.layout = (page: React.ReactElement<{ item?: unknown }>) => (
  <Layout title={page.props.item ? 'Edit role' : 'Create role'}>{page}</Layout>
);
export default RoleForm;
