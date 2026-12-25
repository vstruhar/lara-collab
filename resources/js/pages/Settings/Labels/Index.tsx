import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { IconTag } from '@tabler/icons-react';
import TableRow from './TableRow';

export default function LabelsIndex() {
  return (
    <Directory
      title='Task labels'
      resource='settings.labels'
      singular='label'
      plural='labels'
      variant='settings'
      icon={IconTag}
      row={TableRow}
      columns={[{ label: 'Label', field: 'name', width: '48%' }, { label: 'Color' }]}
    />
  );
}
LabelsIndex.layout = (page: React.ReactNode) => <Layout title='Task labels'>{page}</Layout>;
