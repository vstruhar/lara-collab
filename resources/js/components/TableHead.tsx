import type { Sort } from '@/types';
import { Table } from '@mantine/core';
import TableHeaderCell from './TableHeaderCell';
import classes from './css/Directory.module.css';

export type Column = { field?: string; label: string; width?: string };
export default function TableHead({
  columns,
  actions,
  sort,
  onSort,
}: {
  columns: Column[];
  actions: boolean;
  sort: Sort;
  onSort: (field: string) => void;
}) {
  return (
    <Table.Thead>
      <Table.Tr>
        {columns.map(({ field, label, width }) => (
          <TableHeaderCell
            key={label}
            width={width}
            sortable={!!field}
            sorted={!!field && !!sort[field]}
            reversed={!!field && sort[field] === 'desc'}
            onSort={() => field && onSort(field)}
          >
            {label}
          </TableHeaderCell>
        ))}
        {actions && (
          <TableHeaderCell
            sortable={false}
            className={classes.actionHeader}
          >
            Actions
          </TableHeaderCell>
        )}
      </Table.Tr>
    </Table.Thead>
  );
}
