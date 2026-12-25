import type { Sort } from '@/types';
import Directory from '@/components/Directory';
import Layout from '@/layouts/MainLayout';
import { Button, Menu } from '@mantine/core';
import {
  IconArrowsSort,
  IconArrowUp,
  IconArrowDown,
  IconFileInvoice,
  IconCircleCheck,
} from '@tabler/icons-react';
import TableRow, { PdfActions } from './TableRow';
import { statuses } from './StatusDropdown';
import classes from './css/Index.module.css';

const fields: Record<string, string> = {
  created_at: 'Created',
  number: 'Invoice number',
  name: 'Company',
  status: 'Status',
  due_date: 'Payment due',
  amount: 'Before tax',
  amount_with_tax: 'Total with tax',
  note: 'Note',
};

function InvoiceSort({ sort, onSort }: { sort: Sort; onSort: (field: string) => void }) {
  const current = Object.keys(sort)[0];
  const Arrow = sort[current] === 'desc' ? IconArrowDown : IconArrowUp;
  return (
    <Menu
      position='bottom-end'
      width={210}
    >
      <Menu.Target>
        <Button
          className={classes.sort}
          variant='subtle'
          size='compact-sm'
          aria-label={'Sort invoices by ' + fields[current]}
          leftSection={<IconArrowsSort size={16} />}
          rightSection={<Arrow size={15} />}
        >
          <span className={classes.sortField}>{fields[current]}</span>
          <span className={classes.sortShort}>Sort</span>
        </Button>
      </Menu.Target>
      <Menu.Dropdown className={classes.menu}>
        <Menu.Label>Sort by</Menu.Label>
        {Object.entries(fields).map(([field, label]) => (
          <Menu.Item
            key={field}
            onClick={() => onSort(field)}
            color={field === current ? 'blue' : undefined}
            rightSection={
              field === current && (
                <Arrow
                  size={16}
                  aria-label={sort[current] === 'desc' ? 'Descending' : 'Ascending'}
                />
              )
            }
          >
            {label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

export default function InvoicesIndex() {
  const pdf =
    route().params.archived === undefined && (can('download invoice') || can('print invoice'));
  return (
    <Directory
      title='Invoices'
      singular='invoice'
      plural='invoices'
      resource='invoices'
      icon={IconFileInvoice}
      variant='invoices'
      row={TableRow}
      defaultSort={{ created_at: 'desc' }}
      sortMenu={InvoiceSort}
      extraActions={pdf ? PdfActions : null}
      select={{ key: 'status', icon: IconCircleCheck, all: 'All statuses', options: statuses }}
      columns={[
        { field: 'number', label: 'Invoice', width: '16%' },
        { field: 'name', label: 'Company' },
        { field: 'status', label: 'Status', width: '126px' },
        { field: 'due_date', label: 'Payment due', width: '155px' },
        { field: 'amount_with_tax', label: 'Total with tax', width: '168px' },
      ]}
    />
  );
}
InvoicesIndex.layout = (page: React.ReactNode) => <Layout title='Invoices'>{page}</Layout>;
