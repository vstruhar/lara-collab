import type { FixedTotal } from './totals';
import Card from '@/components/Card';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { Table } from '@mantine/core';
import { IconChecklist, IconReceipt, IconUsers } from '@tabler/icons-react';
import groupBy from 'lodash/groupBy';
import Report, { Person, Summary } from './Report';
import { amount, sum } from './totals';
import classes from './Reports.module.css';

const title = 'Fixed price sum';

function PriceBreakdown({ users }: { users: FixedTotal[] }) {
  const currency = users[0].currency;
  const total = sum(users, 'total_fixed_price');
  const tasks = sum(users, 'total_tasks');
  const format = (value: string | number | null) => amount(value, currency);
  return (
    <Card>
      <Summary
        metrics={[
          [IconReceipt, 'Fixed price · ' + (currency || 'No currency'), format(total)],
          [IconChecklist, 'Tasks', tasks],
          [IconUsers, 'Users', users.filter(user => user.user_id != null).length],
        ]}
      />
      <Table
        className={classes.table}
        aria-label={'Fixed prices by user' + (currency ? ' in ' + currency : '')}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>User</Table.Th>
            <Table.Th>Tasks</Table.Th>
            <Table.Th>Average per task</Table.Th>
            <Table.Th>Share of total</Table.Th>
            <Table.Th>Fixed price</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {users.map(user => {
            const share = total ? (Number(user.total_fixed_price) / total) * 100 : 0;
            return (
              <Table.Tr key={user.user_id ?? 'unassigned'}>
                <Table.Th scope='row'>
                  <Person name={user.user_name} />
                </Table.Th>
                <Table.Td data-label='Tasks'>{user.total_tasks}</Table.Td>
                <Table.Td data-label='Average per task'>
                  {format(Number(user.total_fixed_price) / Number(user.total_tasks))}
                </Table.Td>
                <Table.Td data-label='Share of total'>
                  <div className={classes.meter}>
                    <span
                      aria-hidden
                      style={{ '--share': share + '%' }}
                    />
                    {share.toFixed(1)}%
                  </div>
                </Table.Td>
                <Table.Td data-label='Fixed price'>{format(user.total_fixed_price)}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
        <Table.Tfoot>
          <Table.Tr>
            <Table.Th scope='row'>Total</Table.Th>
            <Table.Td data-label='Tasks'>{tasks}</Table.Td>
            <Table.Td data-label='Average per task'>{format(total / tasks)}</Table.Td>
            <Table.Td data-label='Share of total'>{total ? '100%' : '—'}</Table.Td>
            <Table.Td data-label='Fixed price'>{format(total)}</Table.Td>
          </Table.Tr>
        </Table.Tfoot>
      </Table>
    </Card>
  );
}

export default function FixedPriceSum() {
  const { users } = usePage<{ users: FixedTotal[] }>().props;
  return (
    <Report
      title={title}
      icon={IconReceipt}
      rows={() => [
        ['User', 'Currency', 'Tasks', 'Average per task', 'Fixed price'],
        ...users.map(user => [
          user.user_name,
          user.currency,
          Number(user.total_tasks),
          Number(user.total_fixed_price) / Number(user.total_tasks) / 100,
          Number(user.total_fixed_price) / 100,
        ]),
      ]}
      empty={!users.length && 'No fixed price tasks found'}
    >
      {Object.values(groupBy(users, 'currency')).map(group => (
        <PriceBreakdown
          key={group[0].currency}
          users={group}
        />
      ))}
    </Report>
  );
}
FixedPriceSum.layout = (page: React.ReactNode) => <Layout title={title}>{page}</Layout>;
