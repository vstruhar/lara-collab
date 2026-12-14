import useForm from '@/hooks/useForm';
import ContainerBox from '@/layouts/ContainerBox';
import { currentUrlParams } from '@/utils/route';
import { usePage } from '@inertiajs/react';
import { Button, Checkbox, Group, MultiSelect, SimpleGrid } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { IconCalendar } from '@tabler/icons-react';
import dayjs from 'dayjs';

export default function ReportFilters({ routeName }) {
  const { dropdowns } = usePage().props;
  const params = currentUrlParams();
  const [form, submit, updateValue] = useForm('get', route(routeName), {
    projects: params.projects?.map(String) || [],
    users: params.users?.map(String) || [],
    dateRange:
      params.dateRange?.[0] && params.dateRange[1]
        ? [String(params.dateRange[0]).slice(0, 10), String(params.dateRange[1]).slice(0, 10)]
        : [dayjs().subtract(1, 'week').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')],
    completed: params.completed ?? true,
    billable: params.billable ?? true,
  });

  return (
    <ContainerBox>
      <form onSubmit={submit}>
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <MultiSelect
            label='Projects'
            placeholder={form.data.projects.length ? null : 'Select projects'}
            required
            searchable
            value={form.data.projects}
            onChange={values => updateValue('projects', values)}
            data={dropdowns.projects}
            error={form.errors.projects}
          />
          <MultiSelect
            label='Users'
            placeholder={form.data.users.length ? null : 'Select users'}
            required
            searchable
            value={form.data.users}
            onChange={values => updateValue('users', values)}
            data={dropdowns.users}
            error={form.errors.users}
          />
          <DatePickerInput
            label='Date range'
            leftSection={<IconCalendar size={17} />}
            type='range'
            valueFormat='MMM D, YYYY'
            placeholder='Pick dates'
            clearable
            allowSingleDateInRange
            value={form.data.dateRange}
            onChange={dates => updateValue('dateRange', dates)}
          />
        </SimpleGrid>
        <Group
          justify='space-between'
          mt='lg'
        >
          <Group gap='lg'>
            <Checkbox
              label='Billable'
              checked={form.data.billable}
              onChange={event => updateValue('billable', event.currentTarget.checked)}
            />
            <Checkbox
              label='Completed'
              checked={form.data.completed}
              onChange={event => updateValue('completed', event.currentTarget.checked)}
            />
          </Group>
          <Button
            type='submit'
            loading={form.processing}
          >
            Run report
          </Button>
        </Group>
      </form>
    </ContainerBox>
  );
}
