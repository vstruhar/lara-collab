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

const ClientsIndex = () => {
  const { items } = usePage().props;

  const columns = prepareColumns([
    { label: 'User', column: 'name' },
    { label: 'Email', column: 'email' },
    { label: 'Companies', sortable: false },
    {
      label: 'Actions',
      sortable: false,
      visible: actionColumnVisibility('client user'),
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
        placeholder='Search clients'
        createLabel='Create client'
        createRoute={can('create client user') && 'clients.users.create'}
      />

      <Table.ScrollContainer
        minWidth={800}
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

ClientsIndex.layout = page => <Layout title='Clients'>{page}</Layout>;

export default ClientsIndex;
