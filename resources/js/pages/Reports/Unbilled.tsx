import ExportCsv from './ExportCsv';
import Card from '@/components/Card';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import Layout from '@/layouts/MainLayout';
import { Link, usePage } from '@inertiajs/react';
import { Button, Group, Table, Text, Title } from '@mantine/core';
import { IconFileInvoice } from '@tabler/icons-react';
import groupBy from 'lodash/groupBy';
import { amount, hours, sum } from './totals';
import classes from './Reports.module.css';

type Project = {
  id: number;
  name: string;
  client_id: number;
  client: string;
  currency: string | null;
  tasks: number;
  minutes: number;
  fixed: number;
  estimate: number | null;
};

const title = 'Unbilled work';

export default function Unbilled() {
  const { projects } = usePage<{ projects: Project[] }>().props;
  const create = can('create invoice');
  return (
    <div className={classes.page}>
      <div>
        <Group gap='xs'>
          <Title>{title}</Title>
          {!!projects.length && (
            <ExportCsv
              title={title}
              rows={() => [
                [
                  'Client',
                  'Project',
                  'Tasks',
                  'Hourly minutes',
                  'Currency',
                  'Fixed price',
                  'Estimate before tax',
                ],
                ...projects.map(row => [
                  row.client,
                  row.name,
                  row.tasks,
                  row.minutes,
                  row.currency,
                  row.fixed / 100,
                  row.estimate === null ? null : row.estimate / 100,
                ]),
              ]}
            />
          )}
        </Group>
        <Text
          size='sm'
          c='dimmed'
          mt={4}
        >
          Completed billable work. Estimates use each project’s hourly rate and exclude tax.
        </Text>
      </div>
      {!projects.length && (
        <Card>
          <EmptyWithIcon
            title='No unbilled work'
            icon={IconFileInvoice}
          />
        </Card>
      )}
      {Object.values(groupBy(projects, 'client_id'))
        .sort((a, b) => a[0].client.localeCompare(b[0].client))
        .map(rows => {
          const { client_id, client, currency } = rows[0];
          const format = (value: number | null) =>
            value === null ? 'Rate needed' : amount(value, currency);
          return (
            <Card key={client_id}>
              <Group
                justify='space-between'
                px='lg'
                py='md'
              >
                <Title
                  order={2}
                  fz='md'
                >
                  {client}
                </Title>
                <Text fw={600}>
                  {!currency
                    ? 'Currency needed'
                    : rows.some(row => row.estimate === null)
                      ? 'Rate needed'
                      : currency + ' · ' + format(sum(rows, 'estimate'))}
                </Text>
              </Group>
              <Table
                className={classes.table}
                aria-label={'Unbilled work for ' + client}
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Project</Table.Th>
                    <Table.Th>Tasks</Table.Th>
                    <Table.Th>Hourly work</Table.Th>
                    <Table.Th>Fixed price</Table.Th>
                    <Table.Th>Estimate</Table.Th>
                    {create && <Table.Th aria-label='Actions' />}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {rows.map(row => (
                    <Table.Tr key={row.id}>
                      <Table.Th scope='row'>{row.name}</Table.Th>
                      <Table.Td data-label='Tasks'>{row.tasks}</Table.Td>
                      <Table.Td data-label='Hourly work'>{hours(row.minutes)}</Table.Td>
                      <Table.Td data-label='Fixed price'>{format(row.fixed)}</Table.Td>
                      <Table.Td data-label='Estimate'>{format(row.estimate)}</Table.Td>
                      {create && (
                        <Table.Td>
                          {currency && (
                            <Button
                              variant='light'
                              size='xs'
                              component={Link}
                              href={route('invoices.create', { project: row.id })}
                              aria-label={'Create invoice for ' + row.name}
                              leftSection={
                                <IconFileInvoice
                                  size={15}
                                  aria-hidden
                                />
                              }
                            >
                              Create invoice
                            </Button>
                          )}
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Card>
          );
        })}
    </div>
  );
}

Unbilled.layout = (page: React.ReactNode) => <Layout title={title}>{page}</Layout>;
