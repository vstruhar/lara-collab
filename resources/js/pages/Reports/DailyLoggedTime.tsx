import type { DailyEntries } from './totals';
import Card from '@/components/Card';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { Table } from '@mantine/core';
import { IconCalendar, IconClock, IconUsers } from '@tabler/icons-react';
import dayjs from 'dayjs';
import Report, { Summary } from './Report';
import { dailyTotals, hours } from './totals';
import classes from './Reports.module.css';

const title = 'Daily logged time';

export default function DailyLoggedTime() {
  const { items, users } = usePage<{
    items: DailyEntries;
    users: { user_id: number; user_name: string }[];
  }>().props;
  const { days, totals, minutes } = dailyTotals(items, users);
  const peak = Math.max(1, ...days.map(day => day.minutes));
  return (
    <Report
      title={title}
      icon={IconCalendar}
      rows={() => [
        ['Date', ...users.map(user => user.user_name + ' (minutes)'), 'Total minutes'],
        ...days.map(day => [
          day.date,
          ...users.map(user => Number(day.entries[user.user_id] ?? 0)),
          day.minutes,
        ]),
      ]}
      empty={!days.length && 'No logged time found'}
    >
      <Card>
        <Summary
          metrics={[
            [IconClock, 'Logged time', hours(minutes)],
            [IconUsers, 'Users', users.length],
            [IconCalendar, 'Days with logs', days.length],
          ]}
        />
        <div className={classes.matrix}>
          <Table
            className={classes.table}
            aria-label='Logged hours by date and user'
          >
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Date</Table.Th>
                {users.map(user => (
                  <Table.Th key={user.user_id}>{user.user_name}</Table.Th>
                ))}
                <Table.Th>Daily total</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {days.map(day => (
                <Table.Tr key={day.date}>
                  <Table.Th scope='row'>
                    <time dateTime={day.date}>{dayjs(day.date).format('ddd, MMM D, YYYY')}</time>
                  </Table.Th>
                  {users.map(user => {
                    const value = Number(day.entries[user.user_id] ?? 0);
                    return (
                      <Table.Td
                        key={user.user_id}
                        data-label={user.user_name}
                        data-empty={!value}
                      >
                        {value ? hours(value) : '—'}
                      </Table.Td>
                    );
                  })}
                  <Table.Td data-label='Daily total'>
                    <div className={classes.meter}>
                      <span
                        aria-hidden
                        style={{ '--share': (day.minutes / peak) * 100 + '%' }}
                      />
                      {hours(day.minutes)}
                    </div>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
            <Table.Tfoot>
              <Table.Tr>
                <Table.Th scope='row'>Total</Table.Th>
                {users.map((user, index) => (
                  <Table.Td
                    key={user.user_id}
                    data-label={user.user_name}
                  >
                    {hours(totals[index])}
                  </Table.Td>
                ))}
                <Table.Td data-label='Total hours'>{hours(minutes)}</Table.Td>
              </Table.Tr>
            </Table.Tfoot>
          </Table>
        </div>
      </Card>
    </Report>
  );
}
DailyLoggedTime.layout = (page: React.ReactNode) => <Layout title={title}>{page}</Layout>;
