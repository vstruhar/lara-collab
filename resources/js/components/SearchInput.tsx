import type { TextInputProps } from '@mantine/core';
import { reloadWithoutQueryParams } from '@/utils/route';
import { CloseButton, TextInput } from '@mantine/core';
import { useDebouncedValue, useDidUpdate } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';

export default function SearchInput({
  search,
  ...props
}: TextInputProps & { search: (query: string) => void }) {
  const initialSearch = route().params.search || '';
  const [value, setValue] = useState(initialSearch);
  const [debounced] = useDebouncedValue(value, 250);

  useDidUpdate(() => {
    if (initialSearch === '') setValue('');
  }, [initialSearch]);

  useDidUpdate(() => {
    if (debounced === initialSearch) return;
    if (debounced !== '') search(debounced);
    else reloadWithoutQueryParams({ exclude: ['search'] });
  }, [debounced]);

  return (
    <TextInput
      aria-label={props.placeholder}
      value={value}
      onChange={event => setValue(event.currentTarget.value)}
      leftSection={
        <IconSearch
          size={17}
          stroke={2}
        />
      }
      rightSection={
        value && (
          <CloseButton
            aria-label='Clear search'
            onClick={() => setValue('')}
          />
        )
      }
      {...props}
    />
  );
}
