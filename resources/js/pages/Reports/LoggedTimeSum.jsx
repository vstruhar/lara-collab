import EmptyWithIcon from '@/components/EmptyWithIcon';
import ReportFilters from './ReportFilters';
import ContainerBox from '@/layouts/ContainerBox';
import Layout from '@/layouts/MainLayout';
import { money } from '@/utils/currency';
import { usePage } from '@inertiajs/react';
import { Box, Center, Table, Text, Title } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import round from 'lodash/round';

const LoggedTimeSum = () => {
  let { projects, clientCompanies } = usePage().props;

  const formatMoney = (value, clientCompanyId) => {
    const currency = clientCompanies.find(i => i.id === clientCompanyId)?.currency;
    return money(value, currency?.code, currency?.decimals);
  };

  const calculateProfit = row => {
    return row.total_hours * row.project_rate - row.total_hours * row.user_rate;
  };

  return (
    <>
      <Title
        order={1}
        mb={20}
      >
        Logged time sum
      </Title>

      <ReportFilters routeName='reports.logged-time.sum' />

      <Box mt='xl'>
        {Object.keys(projects).length ? (
          Object.keys(projects).map(projectId => (
            <ContainerBox
              key={projectId}
              px={{ base: 12, sm: 24 }}
              py={15}
              my={25}
            >
              <Text
                fz={20}
                fw={600}
              >
                {projects[projectId][0].project_name}
              </Text>
              <Table
                horizontalSpacing='xl'
                verticalSpacing='md'
                striped
                highlightOnHover
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>User</Table.Th>
                    <Table.Th>Logged time</Table.Th>
                    <Table.Th>Project rate</Table.Th>
                    <Table.Th>User rate</Table.Th>
                    <Table.Th>Expense</Table.Th>
                    <Table.Th>Profit</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {projects[projectId].map(row => (
                    <Table.Tr key={row.user_id}>
                      <Table.Td>{row.user_name}</Table.Td>
                      <Table.Td>{round(row.total_hours, 2).toFixed(2)} h</Table.Td>
                      <Table.Td>{formatMoney(row.project_rate, row.client_company_id)}</Table.Td>
                      <Table.Td opacity={row.user_rate === 0 ? 0.3 : 1}>
                        {formatMoney(row.user_rate, row.client_company_id)}
                      </Table.Td>
                      <Table.Td opacity={row.user_rate === 0 ? 0.3 : 1}>
                        {formatMoney(row.total_hours * row.user_rate, row.client_company_id)}
                      </Table.Td>
                      <Table.Td c={calculateProfit(row) < 0 ? 'red.7' : 'green.7'}>
                        {formatMoney(calculateProfit(row), row.client_company_id)}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ContainerBox>
          ))
        ) : (
          <Center mih={300}>
            <EmptyWithIcon
              title='No logged time found'
              subtitle='Try changing selected filters'
              icon={IconClock}
            />
          </Center>
        )}
      </Box>
    </>
  );
};

LoggedTimeSum.layout = page => <Layout title='Logged time sum'>{page}</Layout>;

export default LoggedTimeSum;
