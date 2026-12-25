import type { Icon as TablerIcon } from '@tabler/icons-react';
import type { Named, User } from '@/types';
import { Avatar, Table } from '@mantine/core';
import { getInitials } from '@/utils/user';
import FormLink from './FormLink';
import classes from './css/Directory.module.css';

export function Contact({
  item,
  icon: Icon,
}: {
  item: Named & Partial<Pick<User, 'avatar' | 'job_title'>>;
  icon?: TablerIcon;
}) {
  return (
    <Table.Td className={classes.primary}>
      <div className={classes.identity}>
        <Avatar
          src={item.avatar}
          name={item.name}
          size={38}
          radius={Icon ? 'md' : 'xl'}
          color='initials'
          aria-hidden
        >
          {Icon ? <Icon size={20} /> : getInitials(item.name)}
        </Avatar>
        <div>
          {item.name}
          {item.job_title && <div className={classes.detail}>{item.job_title}</div>}
        </div>
      </div>
    </Table.Td>
  );
}

export function Email({ email }: { email?: string | null }) {
  return (
    <Table.Td className={classes.email}>
      {email ? <a href={'mailto:' + email}>{email}</a> : 'No email'}
    </Table.Td>
  );
}

export function Memberships({
  items,
  icon: Icon,
  editRoute,
  empty,
}: {
  items: Named[];
  icon: TablerIcon;
  editRoute?: string | false;
  empty: string;
}) {
  return (
    <Table.Td className={classes.memberships}>
      <div className={classes.badges}>
        {items.length ? (
          items.map(item => {
            const label = (
              <>
                <Icon
                  size={15}
                  aria-hidden
                />
                {item.name}
              </>
            );
            return editRoute ? (
              <FormLink
                key={item.id}
                className={classes.badge}
                formRoute={editRoute}
                params={item.id}
              >
                {label}
              </FormLink>
            ) : (
              <span
                key={item.id}
                className={classes.badge}
              >
                {label}
              </span>
            );
          })
        ) : (
          <span>{empty}</span>
        )}
      </div>
    </Table.Td>
  );
}

export function ColorValue({ color }: { color: string }) {
  return (
    <Table.Td>
      <div className={classes.color}>
        <span style={{ backgroundColor: color }} />
        {color}
      </div>
    </Table.Td>
  );
}
