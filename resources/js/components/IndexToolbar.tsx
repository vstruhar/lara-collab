import type { Icon as TablerIcon } from '@tabler/icons-react';
import type { Option } from '@/types';
import { Button, Select, Title } from '@mantine/core';
import { IconChevronDown, IconPlus } from '@tabler/icons-react';
import FormLink from './FormLink';
import SearchInput from './SearchInput';
import classes from './css/Directory.module.css';

export type FilterSelect = {
  icon: TablerIcon;
  key: 'role' | 'status' | 'client' | 'company';
  all: string;
  options: Option[];
};
export default function IndexToolbar({
  title,
  placeholder,
  createRoute,
  createLabel,
  select,
  filter,
}: {
  title: string;
  placeholder: string;
  createRoute: string | false;
  createLabel: string;
  select?: FilterSelect;
  filter: (change: Record<string, string | null | undefined>) => void;
}) {
  const Icon = select?.icon ?? IconChevronDown;
  return (
    <div className={classes.toolbar}>
      <Title>{title}</Title>
      <SearchInput
        className={classes.search}
        placeholder={placeholder}
        search={search => filter({ search })}
      />
      {select && (
        <Select
          className={classes.select}
          classNames={{ dropdown: classes.dropdown }}
          aria-label={'Filter by ' + select.key}
          placeholder={select.all}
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
          data={[{ value: 'all', label: select.all }, ...select.options]}
          value={route().params[select.key] ?? 'all'}
          onChange={value => filter({ [select.key]: value === 'all' ? undefined : value })}
          searchable
          onFocus={event => event.currentTarget.select()}
          nothingFoundMessage='No matches'
          allowDeselect={false}
        />
      )}
      {createRoute && (
        <Button
          component={FormLink}
          formRoute={createRoute}
          leftSection={
            <IconPlus
              size={17}
              aria-hidden
            />
          }
          className={classes.create}
          aria-label={createLabel}
        >
          <span>{createLabel}</span>
          <span>Create</span>
        </Button>
      )}
    </div>
  );
}
