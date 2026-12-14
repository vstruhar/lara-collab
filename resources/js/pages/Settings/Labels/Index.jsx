import { reloadWithQuery } from '@/utils/route';
import IndexToolbar from '@/components/IndexToolbar';
import Pagination from '@/components/Pagination';
import TableHead from '@/components/TableHead';
import TableRowEmpty from '@/components/TableRowEmpty';
import Layout from '@/layouts/MainLayout';
import { actionColumnVisibility, prepareColumns } from '@/utils/table';
import { usePage } from '@inertiajs/react';
import { Table } from '@mantine/core';
import TableRow from './TableRow';

const LabelsIndex = () => {
  const { items } = usePage().props;

  const columns = prepareColumns([
    { label: 'Color', sortable: false },
    { label: 'Name', column: 'name' },
    {
      label: 'Actions',
      sortable: false,
      visible: actionColumnVisibility('label'),
    },
  ]);

  const rows = items.data.length ? (
    items.data.map(item => (
      <TableRow
        item={item}
        key={item.id}
      />
    ))
  ) : (
    <TableRowEmpty colSpan={columns.length} />
  );

  const sort = sort => reloadWithQuery(sort);

  return (
    <>
      <IndexToolbar
        placeholder='Search labels'
        createLabel='Create label'
        createRoute={can('create label') && 'settings.labels.create'}
      />

      <Table.ScrollContainer
        minWidth={520}
        my='lg'
      >
        <Table verticalSpacing='sm'>
          <TableHead
            columns={columns}
            sort={sort}
          />
          <Table.Tbody>{rows}</Table.Tbody>
        </Table>
      </Table.ScrollContainer>

      <Pagination
        current={items.meta.current_page}
        pages={items.meta.last_page}
      />
    </>
  );
};

LabelsIndex.layout = page => <Layout title='Labels'>{page}</Layout>;

export default LabelsIndex;
