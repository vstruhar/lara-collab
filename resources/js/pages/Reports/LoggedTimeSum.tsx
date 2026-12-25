import type { LoggedTime, ProjectTotals } from './totals';
import EstimateUsage from '@/components/EstimateUsage';
import Card from '@/components/Card';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { Table, Title } from '@mantine/core';
import { IconClock, IconFolder, IconReceipt, IconTrendingUp } from '@tabler/icons-react';
import groupBy from 'lodash/groupBy';
import Report, { Person, Summary } from './Report';
import { amount, hours, projectTotals, sum } from './totals';
import classes from './Reports.module.css';

const title = 'Logged time sum';

type Estimate = {
  id: number;
  number: number;
  name: string;
  estimation: number | string;
  total_minutes: number | string;
};
function Project({
  project,
  billable,
  estimates,
}: {
  project: ProjectTotals;
  billable: boolean;
  estimates?: Estimate[];
}) {
  const showRates = 'user_rate' in project;
  const format = (value?: number | null) => amount(value, project.currency);
  return (
    <section className={classes.project}>
      <div className={classes.projectTitle}>
        <IconFolder
          size={19}
          aria-hidden
        />
        <Title
          order={2}
          fz='md'
          fw={600}
        >
          {project.project_name}
        </Title>
        {project.company && <span>{project.company}</span>}
        <strong>{hours(project.minutes)}</strong>
      </div>
      <Table
        className={classes.table}
        aria-label={project.project_name}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>User</Table.Th>
            <Table.Th>Logged time</Table.Th>
            <Table.Th>Project rate</Table.Th>
            {showRates && (
              <>
                <Table.Th>User rate</Table.Th>
                <Table.Th>Expense</Table.Th>
                <Table.Th>Profit</Table.Th>
              </>
            )}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {project.people.map(row => (
            <Table.Tr key={row.user_id}>
              <Table.Th scope='row'>
                <Person name={row.user_name} />
              </Table.Th>
              <Table.Td data-label='Logged time'>{hours(row.total_minutes)}</Table.Td>
              <Table.Td data-label='Project rate'>
                {billable ? format(row.project_rate) : '—'}
              </Table.Td>
              {showRates && (
                <>
                  <Table.Td data-label='User rate'>{format(row.user_rate)}</Table.Td>
                  <Table.Td data-label='Expense'>{format(row.expense)}</Table.Td>
                  <Table.Td
                    data-label='Profit'
                    className={classes.profit}
                    data-sign={Math.sign(Number(row.profit))}
                  >
                    {format(row.profit)}
                  </Table.Td>
                </>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      {estimates?.length && (
        <details className={classes.estimates}>
          <summary>
            Estimated tasks · {hours(sum(estimates, 'total_minutes'))} logged of{' '}
            {sum(estimates, 'estimation').toFixed(2)} h estimated
          </summary>
          <p>Logged time reflects the selected filters. Estimates cover the full task.</p>
          {estimates.map(task => (
            <div key={task.id}>
              <span>
                #{task.number} {task.name}
              </span>
              <EstimateUsage
                hours={Number(task.estimation)}
                minutes={Number(task.total_minutes)}
              />
            </div>
          ))}
        </details>
      )}
    </section>
  );
}

export default function LoggedTimeSum() {
  const { projects, filters, estimates } = usePage<{
    estimates: Record<number, Estimate[]>;
    projects: LoggedTime[][];
    filters: { billable: boolean };
  }>().props;
  const groups = groupBy(
    projects.map(rows => projectTotals(rows, filters.billable)),
    'currency'
  );
  return (
    <Report
      title={title}
      icon={IconClock}
      rows={() => [
        [
          'Client',
          'Project',
          'User',
          'Minutes',
          'Currency',
          'Project rate',
          ...('user_rate' in projects[0][0] ? ['User rate', 'Expense', 'Profit'] : []),
        ],
        ...Object.values(groups)
          .flat()
          .flatMap(group =>
            group.people.map(row => [
              row.company,
              row.project_name,
              row.user_name,
              Number(row.total_minutes),
              row.currency,
              filters.billable ? Number(row.project_rate) / 100 : null,
              ...('user_rate' in row
                ? [Number(row.user_rate) / 100, Number(row.expense) / 100, Number(row.profit) / 100]
                : []),
            ])
          ),
      ]}
      empty={!projects.length && 'No logged time found'}
    >
      {Object.values(groups).map(group => {
        const currency = group[0].currency;
        const showRates = 'user_rate' in group[0];
        const profit = showRates ? sum(group, 'profit') : 0;
        return (
          <Card key={currency}>
            <Summary
              metrics={[
                [IconClock, 'Logged time', hours(sum(group, 'minutes'))],
                showRates && [
                  IconReceipt,
                  'Expense · ' + (currency || 'No currency'),
                  amount(sum(group, 'expense'), currency),
                ],
                showRates && [
                  IconTrendingUp,
                  'Profit · ' + (currency || 'No currency'),
                  <span
                    key='profit'
                    className={classes.profit}
                    data-sign={Math.sign(profit)}
                  >
                    {amount(profit, currency)}
                  </span>,
                ],
              ]}
            />
            {group.map(project => (
              <Project
                key={project.project_id}
                project={project}
                billable={filters.billable}
                estimates={estimates?.[project.project_id]}
              />
            ))}
          </Card>
        );
      })}
    </Report>
  );
}
LoggedTimeSum.layout = (page: React.ReactNode) => <Layout title={title}>{page}</Layout>;
