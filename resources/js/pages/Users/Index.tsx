import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { IconShield, IconUsers } from '@tabler/icons-react';
import upperFirst from 'lodash/upperFirst';
import TableRow from './TableRow';

export default function UsersIndex() {
  const { shared, auth } = usePage().props;
  const roles = shared.roles
    .filter(role => role.name !== 'client')
    .map(role => ({ value: String(role.id), label: upperFirst(role.name) }));
  const columns = [
    { label: 'User', field: 'name', width: '27%' },
    { label: 'Email', field: 'email', width: '29%' },
    { label: 'Roles' },
  ];
  if (can('view user rate')) columns.push({ label: 'Rate', field: 'rate', width: '112px' });
  return (
    <Directory
      title='User directory'
      resource='users'
      singular='user'
      plural='users'
      variant='users'
      icon={IconUsers}
      row={TableRow}
      columns={columns}
      allowArchive={item => item.id !== auth.user!.id}
      select={{
        key: 'role',
        icon: IconShield,
        all: 'All roles',
        options: [{ value: 'none', label: 'No role' }, ...roles],
      }}
    />
  );
}
UsersIndex.layout = (page: React.ReactNode) => <Layout title='Users'>{page}</Layout>;
