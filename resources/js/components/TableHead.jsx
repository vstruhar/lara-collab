import { Table } from '@mantine/core';
import TableHeaderCell from './TableHeaderCell';
import classes from './css/Directory.module.css';

export default function TableHead({ columns, actions, sort, onSort }) {
  return (
    <Table.Thead>
      <Table.Tr>
        {columns.map(({ field, label, width }) => (
          <TableHeaderCell
            key={label}
            width={width}
            sortable={!!field}
            sorted={!!sort[field]}
            reversed={sort[field] === 'desc'}
            onSort={() => onSort(field)}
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
