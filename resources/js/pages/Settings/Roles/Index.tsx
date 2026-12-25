import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { IconShield } from '@tabler/icons-react';
import TableRow from './TableRow';

export default function RolesIndex() {
  return (
    <Directory
      title='User roles'
      resource='settings.roles'
      singular='role'
      plural='roles'
      variant='settings'
      icon={IconShield}
      row={TableRow}
      columns={[{ label: 'Role', field: 'name', width: '48%' }, { label: 'Permissions' }]}
      allowEdit={item => item.name !== 'admin'}
      allowArchive={item => !['admin', 'client'].includes(item.name)}
    />
  );
}
RolesIndex.layout = (page: React.ReactNode) => <Layout title='User roles'>{page}</Layout>;
