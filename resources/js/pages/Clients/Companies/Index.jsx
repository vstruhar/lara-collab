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

const ClientCompaniesIndex = () => {
  const { items } = usePage().props;

  const columns = prepareColumns([
    { label: 'Company', column: 'name' },
    { label: 'Email', column: 'email' },
    { label: 'Clients', sortable: false },
    {
      label: 'Actions',
      sortable: false,
      visible: actionColumnVisibility('client company'),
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
        placeholder='Search companies'
        createLabel='Create company'
        createRoute={can('create client company') && 'clients.companies.create'}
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

ClientCompaniesIndex.layout = page => <Layout title='Clients'>{page}</Layout>;

export default ClientCompaniesIndex;
