import ExportCsv from './ExportCsv';
import type { ReportRows } from './csv';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import type { Option } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { ActionIcon, Button, Group, MultiSelect, Select, Title, Tooltip } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconCalendar,
  IconChartBar,
  IconChevronDown,
  IconCircleCheck,
  IconFolder,
  IconReceipt,
  IconRestore,
  IconUsers,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import isEqual from 'lodash/isEqual';
import { useState } from 'react';
import classes from './Reports.module.css';

type Range = [string | null, string | null];
type Filters = {
  projects: string[];
  users: string[];
  completed: boolean;
  billable: boolean;
  dateRange: Range;
};
function formatRange({ date }: { date: string | Date | null | (string | Date | null)[] }) {
  if (!Array.isArray(date)) return '';
  const [start, end] = date;
  if (!start) return '';
  const from = dayjs(start);
  if (!end || start === end) return from.format('MMM D, YYYY');
  const to = dayjs(end);
  return (
    from.format(from.isSame(to, 'year') ? 'MMM D' : 'MMM D, YYYY') +
    ' – ' +
    to.format('MMM D, YYYY')
  );
}

function presets() {
  const today = dayjs();
  const lastMonth = today.subtract(1, 'month');
  return (
    [
      ['Today', today, today],
      ['Last 7 days', today.subtract(6, 'day'), today],
      ['Last 30 days', today.subtract(29, 'day'), today],
      ['This month', today.startOf('month'), today],
      ['Last month', lastMonth.startOf('month'), lastMonth.endOf('month')],
    ] as const
  ).map(([label, from, to]) => ({
    label,
    value: [from.format('YYYY-MM-DD'), to.format('YYYY-MM-DD')] as [string, string],
  }));
}

export default function ReportFilters({ title, rows }: { title: string; rows?: ReportRows }) {
  const { filters, dropdowns } = usePage<{
    filters: Filters;
    dropdowns: Record<'users' | 'projects', Option[]>;
  }>().props;
  const [draft, setDraft] = useState(filters);
  const [loading, setLoading] = useState(false);
  const narrow = useMediaQuery('(max-width: 32em)');
  const incomplete = !draft.dateRange[1];
  const changed = !isEqual(filters, draft);

  function update<K extends keyof Filters>(field: K, value: Filters[K]) {
    setDraft(current => ({ ...current, [field]: value }));
  }
  function run(data: Partial<Filters>) {
    setLoading(true);
    router.get(route(route().current()!), data, { onFinish: () => setLoading(false) });
  }

  const multi = (name: 'projects' | 'users', label: string, Icon: TablerIcon) => (
    <MultiSelect
      aria-label={label}
      placeholder={draft[name].length ? undefined : 'All ' + label.toLowerCase()}
      leftSection={
        <Icon
          size={17}
          aria-hidden
        />
      }
      searchable
      clearable
      clearSectionMode={draft[name].length ? 'clear' : 'rightSection'}
      rightSection={
        <IconChevronDown
          size={15}
          aria-hidden
        />
      }
      hidePickedOptions
      clearButtonProps={{ 'aria-label': 'Clear ' + name, 'aria-hidden': false, tabIndex: 0 }}
      nothingFoundMessage={'No matching ' + name}
      value={draft[name]}
      data={dropdowns[name]}
      onChange={values => update(name, values)}
      classNames={{ dropdown: classes.dropdown }}
    />
  );
  const choice = (
    name: 'billable' | 'completed',
    label: string,
    yes: string,
    no: string,
    Icon: TablerIcon
  ) => (
    <Select
      aria-label={label}
      allowDeselect={false}
      leftSection={
        <Icon
          size={17}
          aria-hidden
        />
      }
      rightSection={
        <IconChevronDown
          size={15}
          aria-hidden
        />
      }
      data={[
        { value: 'true', label: yes },
        { value: 'false', label: no },
      ]}
      value={String(draft[name])}
      onChange={value => update(name, value === 'true')}
      classNames={{ dropdown: classes.dropdown }}
    />
  );

  return (
    <form
      className={classes.filters}
      onSubmit={event => {
        event.preventDefault();
        if (!incomplete && !loading) run(draft);
      }}
    >
      <Group gap='xs'>
        <Title>{title}</Title>
        {rows && (
          <ExportCsv
            title={title}
            rows={rows}
            disabled={loading || changed}
          />
        )}
      </Group>
      <DatePickerInput
        aria-label='Date range'
        className={classes.dates}
        leftSection={
          <IconCalendar
            size={17}
            aria-hidden
          />
        }
        rightSection={
          <IconChevronDown
            size={15}
            aria-hidden
          />
        }
        rightSectionPointerEvents='none'
        type='range'
        valueFormatter={formatRange}
        placeholder='Select dates'
        allowSingleDateInRange
        presets={narrow ? undefined : presets()}
        value={draft.dateRange}
        onChange={dates => update('dateRange', dates)}
        popoverProps={{ classNames: { dropdown: classes.calendar } }}
      />
      <Button
        className={classes.run}
        type='submit'
        disabled={incomplete}
        loading={loading}
        leftSection={
          <IconChartBar
            size={17}
            aria-hidden
          />
        }
      >
        Run report
      </Button>
      <div className={classes.options}>
        {multi('projects', 'Projects', IconFolder)}
        {multi('users', 'Users', IconUsers)}
        {choice('billable', 'Billing', 'Billable', 'Non-billable', IconReceipt)}
        {choice('completed', 'Task status', 'Completed', 'Incomplete', IconCircleCheck)}
      </div>
      <Tooltip
        label='Reset filters'
        openDelay={400}
      >
        <ActionIcon
          className={classes.reset}
          variant='default'
          size={36}
          aria-label='Reset filters'
          disabled={loading}
          onClick={() => run({})}
        >
          <IconRestore
            size={17}
            aria-hidden
          />
        </ActionIcon>
      </Tooltip>
      {(incomplete || changed) && (
        <div
          className={classes.pending}
          role='status'
        >
          {incomplete ? 'Select an end date.' : 'Run the report to apply your changes.'}
        </div>
      )}
    </form>
  );
}
