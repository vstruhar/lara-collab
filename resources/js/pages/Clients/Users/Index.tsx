import type { Option } from '@/types';
import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { IconBuilding, IconUsers } from '@tabler/icons-react';
import TableRow from './TableRow';

export default function ClientsIndex() {
  const { companies } = usePage<{ companies: Option[] }>().props;
  return (
    <Directory
      title='Client directory'
      resource='clients.users'
      singular='client'
      plural='clients'
      permission='client user'
      icon={IconUsers}
      row={TableRow}
      select={{
        key: 'company',
        icon: IconBuilding,
        all: 'All companies',
        options: [{ value: 'none', label: 'No company' }, ...companies],
      }}
      columns={[
        { label: 'Client', field: 'name', width: '27%' },
        { label: 'Email', field: 'email', width: '32%' },
        { label: 'Companies' },
      ]}
    />
  );
}
ClientsIndex.layout = (page: React.ReactNode) => <Layout title='Clients'>{page}</Layout>;
