import type { Option } from '@/types';
import { Select } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useState } from 'react';

export default function TaskPicker({
  project,
  label,
  onPick,
  exclude = [],
}: {
  project: number;
  label: string;
  onPick: (id: number) => void;
  exclude?: number[];
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [search] = useDebouncedValue(term, 180);
  const [options, setOptions] = useState<Option[]>([]);
  const [message, setMessage] = useState('Loading tasks…');

  useEffect(() => {
    if (!open || term !== search) return;
    const controller = new AbortController();

    axios
      .get<Option[]>(route('projects.tasks.options', project), {
        signal: controller.signal,
        params: { search },
      })
      .then(({ data }) => {
        setOptions(data);
        setMessage('No matching tasks');
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage('Could not load tasks. Close and retry.');
      });
    return () => controller.abort();
  }, [open, project, search, term]);

  return (
    <Select
      searchable
      aria-label={label}
      placeholder={label}
      leftSection={
        <IconSearch
          size={16}
          stroke={1.5}
        />
      }
      value={null}
      data={options.filter(item => !exclude.includes(Number(item.value)))}
      filter={({ options }) => options}
      onDropdownOpen={() => {
        setOptions([]);
        setMessage('Loading tasks…');
        setOpen(true);
      }}
      onDropdownClose={() => setOpen(false)}
      onSearchChange={term => {
        setTerm(term);
        setOptions([]);
        setMessage('Loading tasks…');
      }}
      onChange={value => {
        if (value) onPick(Number(value));
      }}
      nothingFoundMessage={message}
      comboboxProps={{ floatingStrategy: 'fixed' }}
      styles={{ options: { overscrollBehavior: 'contain' } }}
    />
  );
}
