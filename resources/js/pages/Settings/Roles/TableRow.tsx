import type { Named } from '@/types';
import { Table } from '@mantine/core';
import { IconShield, IconShieldLock } from '@tabler/icons-react';
import classes from '@/components/css/Directory.module.css';

export default function TableRow({ item }: { item: Named & { permissions_count: number } }) {
  const system = ['admin', 'client'].includes(item.name);
  const Icon = system ? IconShieldLock : IconShield;
  return (
    <>
      <Table.Td className={classes.primary}>
        <div className={classes.identity}>
          <span
            className={classes.marker}
            data-system={system}
          >
            <Icon
              size={19}
              aria-hidden
            />
          </span>
          <span className={classes.role}>{item.name}</span>
          {system && <span className={classes.system}>System</span>}
        </div>
      </Table.Td>
      <Table.Td>
        <span className={classes.detailCount}>
          {item.permissions_count} {item.permissions_count === 1 ? 'permission' : 'permissions'}
        </span>
      </Table.Td>
    </>
  );
}
