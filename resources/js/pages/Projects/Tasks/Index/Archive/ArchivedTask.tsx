import type { Task as TaskRecord } from '@/types';
import FormLink from '@/components/FormLink';
import { Label } from '@/components/Label';
import { isOverdue } from '@/utils/task';
import { shortName } from '@/utils/user';
import { Checkbox, Flex, Group, Pill, Text, Tooltip } from '@mantine/core';
import classes from '../Task/css/TaskRow.module.css';
import TaskActions from '../TaskActions';

export default function ArchivedTask({ task }: { task: TaskRecord }) {
  return (
    <Flex className={`${classes.task} ${task.completed_at !== null && classes.completed}`}>
      <Group gap='sm'>
        <Checkbox
          size='sm'
          radius='xl'
          color='green'
          defaultChecked={task.completed_at !== null}
          disabled
        />
        {task.assigned_to_user && (
          <FormLink
            formRoute='users.edit'
            params={task.assigned_to_user.id}
          >
            <Tooltip
              label={task.assigned_to_user.name}
              openDelay={1000}
              withArrow
            >
              <Pill size='sm'>{shortName(task.assigned_to_user.name)}</Pill>
            </Tooltip>
          </FormLink>
        )}
        <Text
          key={task.id}
          className={classes.name}
          style={{ cursor: 'default' }}
          size='sm'
          fw={500}
          c={isOverdue(task) && task.completed_at === null ? 'red' : ''}
        >
          #{task.number + ': ' + task.name}
        </Text>

        <Group
          gap={12}
          ml={8}
        >
          {task.labels.map(label => (
            <Label
              key={label.id}
              name={label.name}
              color={label.color}
            />
          ))}
        </Group>

        <TaskActions task={task} />
      </Group>
    </Flex>
  );
}
