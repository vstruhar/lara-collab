import { Label } from '@/components/Label';
import { PricingType } from '@/utils/enums';
import { getInitials } from '@/utils/user';
import { usePage } from '@inertiajs/react';
import { Avatar, Group, MultiSelect, NumberInput, Pill, Select, Text } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconBell,
  IconCalendar,
  IconClockHour4,
  IconFlag,
  IconListDetails,
  IconReceipt,
  IconTag,
  IconUser,
  IconWallet,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import Timer from './Timer';
import classes from './css/TaskDrawer.module.css';

function UserAvatar({ user }) {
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

function renderUser({ option }) {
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

export default function TaskProperties({
  task,
  data,
  updateValue,
  errors,
  readOnly,
  fixedPriceEvents,
}) {
  const { taskGroups, usersWithAccessToProject, labels, priorities, currency } = usePage().props;
  const people = usersWithAccessToProject.map(user => ({
    value: String(user.id),
    label: user.name,
    avatar: user.avatar,
  }));
  const assignee = people.find(person => person.value === String(data.assigned_to_user_id));
  const priority = priorities?.find(item => item.id === data.priority_id);
  const canLogTime = can('view time logs') || can('add time log');

  const showTimer =
    task && (can('add time log') || (can('view time logs') && task.time_logs.length > 0));

  const field = (name, Icon, label) => ({
    className: classes.field,
    variant: 'unstyled',
    label: (
      <>
        <Icon
          size={17}
          aria-hidden
        />
        {label}
      </>
    ),
    value: data[name],
    onChange: value => updateValue(name, value),
    error: errors[name],
    readOnly,
  });

  return (
    <aside
      className={classes.sidebar}
      aria-label='Task details'
      data-read-only={readOnly}
    >
      <div className={classes.card}>
        <Select
          {...field('group_id', IconListDetails, 'Task group')}
          required={!task}
          error={errors.group_id && !data.group_id ? 'Choose a task group.' : errors.group_id}
          allowDeselect={false}
          placeholder='Select group'
          value={data.group_id ? String(data.group_id) : null}
          data={taskGroups.map(group => ({ value: String(group.id), label: group.name }))}
        />
        <Select
          {...field('assigned_to_user_id', IconUser, 'Assignee')}
          placeholder='Unassigned'
          searchable
          clearable
          clearButtonProps={{ tabIndex: 0, 'aria-hidden': false, 'aria-label': 'Clear assignee' }}
          clearSectionMode='clear'
          value={data.assigned_to_user_id ? String(data.assigned_to_user_id) : null}
          data={people}
          title={assignee?.label}
          renderOption={renderUser}
          leftSection={assignee && <UserAvatar user={assignee} />}
          nothingFoundMessage='No matching people'
        />
        <DateInput
          {...field('due_on', IconCalendar, 'Due date')}
          clearable
          clearButtonProps={{ tabIndex: 0, 'aria-hidden': false, 'aria-label': 'Clear due date' }}
          value={data.due_on || null}
          valueFormat='DD MMM YYYY'
          minDate={dayjs().format('YYYY-MM-DD')}
          placeholder='Set date'
        />
        <Select
          {...field('priority_id', IconFlag, 'Priority')}
          placeholder='No priority'
          value={data.priority_id || null}
          clearable
          clearSectionMode='clear'
          clearButtonProps={{ tabIndex: 0, 'aria-hidden': false, 'aria-label': 'Clear priority' }}
          data={priorities?.map(item => ({ value: item.id, label: item.label, color: item.color }))}
          renderOption={({ option }) => (
            <Label
              name={option.label}
              color={option.color}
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
      </div>
      <div className={classes.card}>
        <MultiSelect
          {...field('labels', IconTag, 'Labels')}
          placeholder={data.labels.length ? undefined : 'Add labels'}
          data={labels.map(item => ({ value: item.id, label: item.name, color: item.color }))}
          renderOption={({ option }) => (
            <Label
              name={option.label}
              color={option.color}
              size={14}
            />
          )}
          renderPill={({ option, onRemove }) =>
            option && (
              <Pill
                withRemoveButton={!readOnly}
                onRemove={onRemove}
                className={classes.label}
                style={{ '--label-color': option.color }}
              >
                <Label
                  name={option.label}
                  color={option.color}
                  size={12}
                />
              </Pill>
            )
          }
          nothingFoundMessage='No labels'
        />
        <MultiSelect
          {...field('subscribed_users', IconBell, 'Subscribers')}
          placeholder={data.subscribed_users.length ? undefined : 'Add subscribers'}
          searchable
          data={people}
          renderOption={renderUser}
          nothingFoundMessage='No matching people'
        />
      </div>
      <div className={classes.card}>
        <NumberInput
          {...field('estimation', IconClockHour4, 'Estimate')}
          decimalScale={2}
          fixedDecimalScale
          min={0}
          allowNegative={false}
          step={0.5}
          suffix=' hours'
          placeholder='0.00 hours'
        />
        <Select
          {...field('pricing_type', IconReceipt, 'Pricing type')}
          allowDeselect={false}
          data={[
            { value: PricingType.HOURLY, label: 'Hourly' },
            { value: PricingType.FIXED, label: 'Fixed' },
          ]}
        />
        {data.pricing_type === PricingType.FIXED
          ? (!task || canLogTime) && (
              <NumberInput
                {...field('fixed_price', IconWallet, 'Fixed price')}
                {...fixedPriceEvents}
                decimalScale={2}
                fixedDecimalScale
                min={0}
                allowNegative={false}
                prefix={currency?.symbol || ''}
                placeholder={`${currency?.symbol || ''}0.00`}
              />
            )
          : showTimer && <Timer task={task} />}
      </div>
    </aside>
  );
}
