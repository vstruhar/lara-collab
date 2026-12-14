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

const InvoicesIndex = () => {
  const { items } = usePage().props;

  const columns = prepareColumns([
    { label: 'Number', column: 'number' },
    { label: 'Status', column: 'status' },
    { label: 'Company', column: 'name' },
    { label: 'Note', column: 'note' },
    { label: 'Total', column: 'amount' },
    { label: 'Total with tax', column: 'amount_with_tax' },
    { label: 'Payment due', column: 'due_date' },
    { label: 'Created', column: 'created_at' },
    {
      label: 'Actions',
      sortable: false,
      visible: actionColumnVisibility('invoice'),
    },
  ]);

  let rows = items.data.length ? (
    items.data.map(item => (
      <TableRow
        key={item.id}
        item={item}
      />
    ))
  ) : (
    <TableRowEmpty colSpan={columns.length} />
  );

  const sort = sort => reloadWithQuery(sort);

  return (
    <>
      <IndexToolbar
        placeholder='Search invoices'
        createLabel='Create invoice'
        createRoute={can('create invoice') && 'invoices.create'}
      />

      <Table.ScrollContainer
        minWidth={1020}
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

InvoicesIndex.layout = page => <Layout title='Invoices'>{page}</Layout>;

export default InvoicesIndex;
