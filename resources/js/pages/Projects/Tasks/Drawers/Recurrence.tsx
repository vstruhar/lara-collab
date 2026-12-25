import type { Task } from '@/types';
import type { TaskFields } from './TaskDrawer';
import { previewTask } from '@/hooks/store/boardChanges';
import useTasksStore from '@/hooks/store/useTasksStore';
import { Select, Stack, Text } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { IconRepeat } from '@tabler/icons-react';
import axios from 'axios';
import dayjs from 'dayjs';
import { useState } from 'react';

export default function Recurrence({ task, data, updateValue, errors }: TaskFields) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const updateTask = useTasksStore(state => state.updateTaskLocally);
  const schedule = task ? task.recurrence : data.recurrence;
  const active = schedule?.frequency;

  async function change(recurrence: Task['recurrence']) {
    if (!task) return updateValue('recurrence', recurrence);
    setSaving(true);
    setError('');
    const clear = previewTask(task.id, current => {
      current.recurrence = recurrence;
    });
    try {
      const response = await axios.put<{ recurrence: Task['recurrence'] }>(
        route('projects.tasks.recurrence', [task.project_id, task.id]),
        { recurrence }
      );
      updateTask(task.id, 'recurrence', response.data.recurrence);
    } catch (e) {
      setError(
        (axios.isAxiosError(e) && e.response?.data?.errors?.['recurrence.next_on']?.[0]) ||
          'Could not save the schedule. Please try again.'
      );
    } finally {
      clear();
      setSaving(false);
    }
  }

  const setFrequency = (frequency: string | null) => {
    if (frequency !== 'weekly' && frequency !== 'monthly') return change(null);
    const start =
      data.due_on && dayjs(data.due_on).isAfter(dayjs(), 'day') ? dayjs(data.due_on) : dayjs();
    return change({
      frequency,
      next_on: start.add(1, frequency === 'weekly' ? 'week' : 'month').format('YYYY-MM-DD'),
    });
  };

  return (
    <Stack gap='xs'>
      <Select
        label='Repeat'
        value={active ?? 'none'}
        data={[
          { value: 'none', label: 'Does not repeat' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
        ]}
        disabled={saving}
        allowDeselect={false}
        onChange={setFrequency}
        error={error || errors['recurrence.frequency'] || errors.recurrence}
        leftSection={
          <IconRepeat
            size={16}
            stroke={1.5}
          />
        }
        comboboxProps={{ floatingStrategy: 'fixed' }}
      />
      {schedule && (
        <>
          <DatePickerInput
            label='Next copy'
            value={schedule.next_on}
            minDate={dayjs().add(1, 'day').format('YYYY-MM-DD')}
            onChange={next_on => {
              if (next_on) change({ ...schedule, next_on });
            }}
            valueFormat='DD MMM YYYY'
            disabled={saving}
            popoverProps={{ floatingStrategy: 'fixed' }}
            error={errors['recurrence.next_on']}
          />
          <Text
            size='xs'
            c='dimmed'
          >
            Each copy starts with an open checklist and is due on its scheduled date. Choose “Does
            not repeat” here to stop.
          </Text>
        </>
      )}
    </Stack>
  );
}
