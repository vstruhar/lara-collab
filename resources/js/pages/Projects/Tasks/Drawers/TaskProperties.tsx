import type { TaskFields } from './TaskDrawer';
import type { TaskForm, Board } from '@/types';
import type { SelectProps } from '@mantine/core';
import EstimateUsage from '@/components/EstimateUsage';
import { Label } from '@/components/Label';
import { PricingType } from '@/utils/enums';
import { getInitials, hasRoles } from '@/utils/user';
import { usePage } from '@inertiajs/react';
import {
  Avatar,
  Checkbox,
  Group,
  MultiSelect,
  NumberInput,
  Pill,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import dayjs from 'dayjs';
import Timer from './Timer';
import Recurrence from './Recurrence';
import classes from './css/TaskDrawer.module.css';

// Mantine keeps custom option fields at runtime but only exposes the base item type.
const optionColor = (option: object) =>
  'color' in option && typeof option.color === 'string' ? option.color : 'gray';
type PersonOption = { label: string; avatar?: string | null };

// Keep dropdowns from widening the mobile viewport and resetting the drawer scroll.
const dropdownProps = { floatingStrategy: 'fixed' } as const;

function UserAvatar({ user }: { user: PersonOption }) {
  return (
    <Avatar
      aria-hidden
      size={22}
      radius='xl'
      color='blue'
      src={user.avatar}
    >
      {getInitials(user.label)}
    </Avatar>
  );
}

function renderUser({ option }: { option: PersonOption }) {
  return (
    <Group
      gap={8}
      wrap='nowrap'
    >
      <UserAvatar user={option} />
      <Text
        size='sm'
        truncate
      >
        {option.label}
      </Text>
    </Group>
  );
}

export function usePeople(hiddenFromClients = false) {
  const { usersWithAccessToProject } = usePage<Board>().props;
  return usersWithAccessToProject
    .filter(user => !hiddenFromClients || !hasRoles(user, ['client']))
    .map(user => ({
      value: String(user.id),
      label: user.name,
      avatar: user.avatar,
    }));
}

export function AssigneeSelect({
  people,
  value,
  leftSection,
  readOnly,
  subtaskName,
  ...props
}: Omit<SelectProps, 'value'> & {
  people: ReturnType<typeof usePeople>;
  value?: number | string | null;
  subtaskName?: string;
}) {
  const assignee = people.find(person => person.value === String(value));
  const unavailable = value && !assignee;

  return (
    <Select
      {...props}
      comboboxProps={{ ...dropdownProps, ...props.comboboxProps }}
      aria-label={subtaskName ? 'Assignee for ' + subtaskName : undefined}
      searchable
      readOnly={readOnly}
      clearable={!readOnly}
      clearButtonProps={{
        tabIndex: 0,
        'aria-hidden': false,
        'aria-label': subtaskName ? 'Clear assignee for ' + subtaskName : 'Clear assignee',
      }}
      clearSectionMode='clear'
      value={value ? String(value) : null}
      data={
        unavailable
          ? [{ value: String(value), label: 'Unavailable', disabled: true }, ...people]
          : people
      }
      title={unavailable ? 'This person no longer has access' : assignee?.label}
      renderOption={renderUser}
      leftSection={assignee ? <UserAvatar user={assignee} /> : leftSection}
      nothingFoundMessage='No matching people'
    />
  );
}

export function TaskSubscribers({ data, updateValue, errors, readOnly }: TaskFields) {
  const people = usePeople();
  return (
    <MultiSelect
      label='Subscribers'
      comboboxProps={dropdownProps}
      value={data.subscribed_users}
      onChange={value => updateValue('subscribed_users', value)}
      error={errors.subscribed_users}
      readOnly={readOnly}
      placeholder={data.subscribed_users.length ? undefined : 'Select subscribers'}
      searchable
      data={people}
      renderOption={renderUser}
      nothingFoundMessage='No matching people'
    />
  );
}

export default function TaskProperties({
  task,
  data,
  updateValue,
  errors,
  readOnly,
  fixedPriceEvents,
}: TaskFields & { fixedPriceEvents: { onFocus: () => void; onBlur: () => void } }) {
  const {
    taskGroups,
    labels,
    priorities,
    currency,
    auth: { user },
  } = usePage<Board>().props;
  const people = usePeople();
  const priority = priorities?.find(item => item.id === data.priority_id);
  const canLogTime = can('view time logs') || can('add time log');

  const showTimer =
    task && (can('add time log') || (can('view time logs') && task.time_logs.length > 0));

  const field = <K extends keyof TaskForm>(name: K, label: string) => ({
    label,
    value: data[name],
    onChange: (value: TaskForm[K]) => updateValue(name, value),
    error: errors[name],
    readOnly,
  });

  return (
    <Stack
      component='aside'
      className={classes.sidebar}
      aria-label='Task details'
      gap='sm'
    >
      <Select
        {...field('group_id', 'Task group')}
        comboboxProps={dropdownProps}
        required={!task}
        error={errors.group_id && !data.group_id ? 'Choose a task group.' : errors.group_id}
        allowDeselect={false}
        placeholder='Select task group'
        value={data.group_id ? String(data.group_id) : null}
        data={taskGroups.map(group => ({ value: String(group.id), label: group.name }))}
      />
      <AssigneeSelect
        {...field('assigned_to_user_id', 'Assignee')}
        people={people}
        placeholder='Select assignee'
      />
      <DateInput
        {...field('due_on', 'Due date')}
        popoverProps={dropdownProps}
        clearable
        clearButtonProps={{ tabIndex: 0, 'aria-hidden': false, 'aria-label': 'Clear due date' }}
        value={data.due_on || null}
        valueFormat='DD MMM YYYY'
        minDate={dayjs().format('YYYY-MM-DD')}
        placeholder='Pick task due date'
      />
      {can('edit task') && can('create task') && (
        <Recurrence
          task={task}
          data={data}
          updateValue={updateValue}
          errors={errors}
        />
      )}
      <MultiSelect
        {...field('labels', 'Labels')}
        comboboxProps={dropdownProps}
        placeholder={data.labels.length ? undefined : 'Select labels'}
        data={labels.map(item => ({ value: item.id, label: item.name, color: item.color }))}
        renderOption={({ option }) => (
          <Label
            name={option.label}
            color={optionColor(option)}
            size={14}
          />
        )}
        renderPill={({ option, onRemove }) =>
          option && (
            <Pill
              withRemoveButton={!readOnly}
              onRemove={onRemove}
              className={classes.label}
              style={{ '--label-color': optionColor(option) }}
            >
              <Label
                name={option.label}
                color={optionColor(option)}
                size={12}
              />
            </Pill>
          )
        }
        nothingFoundMessage='No labels'
      />
      <NumberInput
        {...field('estimation', 'Time estimation')}
        decimalScale={2}
        fixedDecimalScale
        min={0}
        allowNegative={false}
        step={0.5}
        suffix=' hours'
        placeholder='0.00 hours'
      />
      {task && can('view time logs') && Number(data.estimation) > 0 && (
        <EstimateUsage
          hours={Number(data.estimation)}
          minutes={task.time_logs.reduce((sum, log) => sum + (log.minutes ?? 0), 0)}
        />
      )}
      <Select
        {...field('priority_id', 'Priority')}
        comboboxProps={dropdownProps}
        placeholder='Select priority'
        value={data.priority_id || null}
        clearable
        clearSectionMode='clear'
        clearButtonProps={{ tabIndex: 0, 'aria-hidden': false, 'aria-label': 'Clear priority' }}
        data={priorities?.map(item => ({ value: item.id, label: item.label, color: item.color }))}
        renderOption={({ option }) => (
          <Label
            name={option.label}
            color={optionColor(option)}
            size={14}
          />
        )}
        leftSection={
          priority && (
            <span
              className={classes.dot}
              style={{ backgroundColor: priority.color }}
            />
          )
        }
        leftSectionWidth={24}
        nothingFoundMessage='No priorities'
      />
      <Select
        {...field('pricing_type', 'Pricing type')}
        comboboxProps={dropdownProps}
        required={!task}
        allowDeselect={false}
        data={[
          { value: PricingType.HOURLY, label: 'Hourly' },
          { value: PricingType.FIXED, label: 'Fixed' },
        ]}
      />
      {data.pricing_type === PricingType.FIXED
        ? (!task || canLogTime) && (
            <NumberInput
              {...field('fixed_price', 'Fixed price')}
              {...fixedPriceEvents}
              decimalScale={2}
              fixedDecimalScale
              min={0}
              allowNegative={false}
              prefix={currency?.symbol || ''}
              placeholder={`${currency?.symbol || ''}0.00`}
            />
          )
        : null}
      {showTimer && (data.pricing_type !== PricingType.FIXED || task.time_logs.length > 0) && (
        <Timer
          key={task.id}
          task={task}
        />
      )}
      <Checkbox
        label='Billable'
        checked={data.billable}
        disabled={readOnly}
        onChange={event => updateValue('billable', event.currentTarget.checked)}
      />
      {!hasRoles(user, ['client']) && (
        <Checkbox
          label='Hide entire task from clients'
          checked={data.hidden_from_clients}
          disabled={readOnly}
          onChange={event => updateValue('hidden_from_clients', event.currentTarget.checked)}
        />
      )}
      {task && (
        <TaskSubscribers
          data={data}
          updateValue={updateValue}
          errors={errors}
          readOnly={readOnly}
        />
      )}
    </Stack>
  );
}
