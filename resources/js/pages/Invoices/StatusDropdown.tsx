import type { Invoice } from './invoiceDraft';
import { router } from '@inertiajs/react';
import { Menu, UnstyledButton } from '@mantine/core';
import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import classes from './css/Index.module.css';

export const statuses = [
  { value: 'new', label: 'New' },
  { value: 'sent', label: 'Sent' },
  { value: 'paid', label: 'Paid' },
];

export default function StatusDropdown({ item, archived }: { item: Invoice; archived: boolean }) {
  const label = statuses.find(s => s.value === item.status)?.label ?? item.status;
  if (archived || !can('change invoice status'))
    return (
      <span
        className={classes.status}
        data-status={item.status}
      >
        {label}
      </span>
    );

  return (
    <Menu
      position='bottom-start'
      width={150}
    >
      <Menu.Target>
        <UnstyledButton
          className={classes.status}
          data-status={item.status}
          aria-label={'Invoice ' + item.number + ' status, ' + label}
        >
          {label}
          <IconChevronDown
            size={14}
            aria-hidden
          />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className={classes.menu}>
        {statuses.map(({ value, label }) => (
          <Menu.Item
            key={value}
            rightSection={
              item.status === value && (
                <IconCheck
                  size={16}
                  aria-label='Selected'
                />
              )
            }
            onClick={() => {
              if (item.status !== value)
                router.put(
                  route('invoices.status', item.id),
                  { status: value },
                  { preserveScroll: true }
                );
            }}
          >
            <span
              className={classes.status}
              data-status={value}
            >
              {label}
            </span>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
