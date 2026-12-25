import type { Option } from '@/types';
import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { IconBuilding, IconUsers } from '@tabler/icons-react';
import TableRow from './TableRow';

export default function CompaniesIndex() {
  const { clients } = usePage<{ clients: Option[] }>().props;
  return (
    <Directory
      title='Client companies'
      resource='clients.companies'
      singular='company'
      plural='companies'
      permission='client company'
      icon={IconBuilding}
      row={TableRow}
      select={{
        key: 'client',
        icon: IconUsers,
        all: 'All clients',
        options: [{ value: 'none', label: 'No clients' }, ...clients],
      }}
      columns={[
        { label: 'Company', field: 'name', width: '27%' },
        { label: 'Email', field: 'email', width: '30%' },
        { label: 'Clients' },
      ]}
    />
  );
}
CompaniesIndex.layout = (page: React.ReactNode) => <Layout title='Companies'>{page}</Layout>;
