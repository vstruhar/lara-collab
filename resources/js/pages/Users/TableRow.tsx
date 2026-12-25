import type { User } from '@/types';
import { Contact, Email } from '@/components/DirectoryCells';
import RoleBadge from '@/components/RoleBadge';
import { money } from '@/utils/currency';
import { Table } from '@mantine/core';
import classes from '@/components/css/Directory.module.css';

export default function TableRow({ item }: { item: User }) {
  return (
    <>
      <Contact item={item} />
      <Email email={item.email} />
      <Table.Td className={classes.memberships}>
        <div className={classes.badges}>
          {item.roles.length
            ? item.roles.map(role => (
                <RoleBadge
                  role={role}
                  key={role}
                />
              ))
            : 'No role'}
        </div>
      </Table.Td>
      {can('view user rate') && (
        <Table.Td className={classes.rate}>
          {item.rate == null ? (
            'No rate'
          ) : (
            <>
              {money(item.rate)}
              <span>/hr</span>
            </>
          )}
        </Table.Td>
      )}
    </>
  );
}
