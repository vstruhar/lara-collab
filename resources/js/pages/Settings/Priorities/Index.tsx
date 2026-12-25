import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { IconFlag } from '@tabler/icons-react';
import TableRow from './TableRow';

export default function PrioritiesIndex() {
  return (
    <Directory
      title='Task priorities'
      resource='settings.task-priorities'
      singular='priority'
      plural='priorities'
      variant='settings'
      icon={IconFlag}
      row={TableRow}
      columns={[
        { label: 'Priority', field: 'label', width: '38%' },
        { label: 'Color' },
        { label: 'Order', field: 'order', width: '19%' },
      ]}
      permission='task priority'
      archivePermission='delete task priority'
      defaultSort={{ order: 'asc' }}
    />
  );
}
PrioritiesIndex.layout = (page: React.ReactNode) => <Layout title='Task priorities'>{page}</Layout>;
