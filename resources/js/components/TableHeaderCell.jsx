import { Table, UnstyledButton } from '@mantine/core';
import { IconSelector, IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import classes from './css/TableHeader.module.css';

export default function TableHeader({ children, reversed, sorted, sortable, onSort }) {
  const Icon = sorted ? (reversed ? IconChevronDown : IconChevronUp) : IconSelector;
  return (
    <Table.Th
      className={classes.th}
      aria-sort={sorted ? (reversed ? 'descending' : 'ascending') : undefined}
    >
      {sortable !== false ? (
        <UnstyledButton
          onClick={onSort}
          className={classes.control}
        >
          {children}
          <Icon
            size={15}
            stroke={2}
          />
        </UnstyledButton>
      ) : (
        <div className={classes.control}>{children}</div>
      )}
    </Table.Th>
  );
}
