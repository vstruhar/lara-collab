import type { Priority } from '@/types';
import { ColorValue } from '@/components/DirectoryCells';
import { Table } from '@mantine/core';
import { IconFlag } from '@tabler/icons-react';
import classes from '@/components/css/Directory.module.css';

export default function TableRow({ item }: { item: Priority }) {
  return (
    <>
      <Table.Td className={classes.primary}>
        <div className={classes.identity}>
          <span
            className={classes.marker}
            style={{ '--tint': item.color }}
          >
            <IconFlag
              size={19}
              aria-hidden
            />
          </span>
          {item.label}
        </div>
      </Table.Td>
      <ColorValue color={item.color} />
      <Table.Td>
        <span className={classes.order}>
          <span>Order </span>
          {item.order}
        </span>
      </Table.Td>
    </>
  );
}
