import EmptyWithIcon from '@/components/EmptyWithIcon';
import ReportFilters from './ReportFilters';
import ContainerBox from '@/layouts/ContainerBox';
import Layout from '@/layouts/MainLayout';
import { money } from '@/utils/currency';
import { usePage } from '@inertiajs/react';
import { Box, Center, Table, Title } from '@mantine/core';
import { IconCurrencyDollar } from '@tabler/icons-react';

const FixedPriceSum = () => {
  let { users } = usePage().props;

  const getTotalFixedPrice = () => {
    return users.reduce((total, user) => total + parseInt(user.total_fixed_price), 0);
  };

  const getTotalTasks = () => {
    return users.reduce((total, user) => total + parseInt(user.total_tasks), 0);
  };

  return (
    <>
      <Title
        order={1}
        mb={20}
      >
        Fixed price sum
      </Title>

      <ReportFilters routeName='reports.fixed-price.sum' />

      <Box mt='xl'>
        {users.length ? (
          <ContainerBox
            px={{ base: 12, sm: 24 }}
            py={15}
            my={25}
          >
            <Table
              horizontalSpacing='xl'
              verticalSpacing='md'
              striped
              highlightOnHover
            >
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>User</Table.Th>
                  <Table.Th>Total Tasks</Table.Th>
                  <Table.Th>Total Fixed Price</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {users.map(user => (
                  <Table.Tr key={user.user_id}>
                    <Table.Td>{user.user_name}</Table.Td>
                    <Table.Td>{user.total_tasks}</Table.Td>
                    <Table.Td>{money(user.total_fixed_price)}</Table.Td>
                  </Table.Tr>
                ))}
                <Table.Tr style={{ fontWeight: 'bold', borderTop: '2px solid #e9ecef' }}>
                  <Table.Td>Total</Table.Td>
                  <Table.Td>{getTotalTasks()}</Table.Td>
                  <Table.Td>{money(getTotalFixedPrice())}</Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          </ContainerBox>
        ) : (
          <Center mih={300}>
            <EmptyWithIcon
              title='No fixed price tasks found'
              subtitle='Try changing selected filters'
              icon={IconCurrencyDollar}
            />
          </Center>
        )}
      </Box>
    </>
  );
};

FixedPriceSum.layout = page => <Layout title='Fixed price sum'>{page}</Layout>;

export default FixedPriceSum;
