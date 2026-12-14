import EmptyWithIcon from '@/components/EmptyWithIcon';
import ReportFilters from './ReportFilters';
import ContainerBox from '@/layouts/ContainerBox';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import { Box, Center, Table, Title } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import { round } from 'lodash';

const DailyLoggedTime = () => {
  let { items, users } = usePage().props;

  return (
    <>
      <Title
        order={1}
        mb={20}
      >
        Daily logged time
      </Title>

      <ReportFilters routeName='reports.logged-time.daily' />

      <Box mt='xl'>
        {Object.keys(items).length ? (
          <ContainerBox
            px={{ base: 12, sm: 24 }}
            py={15}
          >
            <Table
              horizontalSpacing='xl'
              verticalSpacing='md'
              striped
              highlightOnHover
            >
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Date</Table.Th>
                  {Object.keys(users).map(key => (
                    <Table.Th key={users[key].user_id}>{users[key].user_name}</Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {Object.keys(items).map(date => (
                  <Table.Tr key={date}>
                    <Table.Td>{date}</Table.Td>
                    {Object.keys(users).map(userId => (
                      <Table.Td key={`${date}-${userId}`}>
                        {round(items[date][userId]?.total_hours || 0, 2).toFixed(2)} h
                      </Table.Td>
                    ))}
                  </Table.Tr>
                ))}
                <Table.Tr fw={800}>
                  <Table.Td align='right'>SUM</Table.Td>
                  {Object.keys(users).map(userId => (
                    <Table.Td key={userId}>
                      {Object.keys(items)
                        .reduce(
                          (acc, date) => acc + Number(items[date][userId]?.total_hours || 0),
                          0
                        )
                        .toFixed(2)}{' '}
                      h
                    </Table.Td>
                  ))}
                </Table.Tr>
              </Table.Tbody>
            </Table>
          </ContainerBox>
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

DailyLoggedTime.layout = page => <Layout title='Daily logged time'>{page}</Layout>;

export default DailyLoggedTime;
