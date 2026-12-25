import type { Label } from '@/types';
import { ColorValue } from '@/components/DirectoryCells';
import { Table } from '@mantine/core';
import { IconTag } from '@tabler/icons-react';
import classes from '@/components/css/Directory.module.css';

export default function TableRow({ item }: { item: Label }) {
  return (
    <>
      <Table.Td className={classes.primary}>
        <div className={classes.identity}>
          <span
            className={classes.marker}
            style={{ '--tint': item.color }}
          >
            <IconTag
              size={19}
              aria-hidden
            />
          </span>
          {item.name}
        </div>
      </Table.Td>
      <ColorValue color={item.color} />
    </>
  );
}
