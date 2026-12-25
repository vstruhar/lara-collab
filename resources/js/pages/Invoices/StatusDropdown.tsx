import type { Invoice } from './invoiceDraft';
import { removeDirectoryRow, type DirectoryPage } from '@/utils/table';
import { mutationOptions } from '@/utils/mutation';
import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Menu, UnstyledButton } from '@mantine/core';
import { IconCheck, IconChevronDown } from '@tabler/icons-react';
import classes from './css/Index.module.css';

export const statuses: { value: Invoice['status']; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'sent', label: 'Sent' },
  { value: 'paid', label: 'Paid' },
];

export default function StatusDropdown({ item, archived }: { item: Invoice; archived: boolean }) {
  const [saving, setSaving] = useState(false);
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

  function changeStatus(value: Invoice['status']) {
    if (item.status === value) return;
    setSaving(true);
    const status = route().params.status;
    router
      .optimistic<DirectoryPage<Invoice>>(page => {
        if (status && status !== value) return removeDirectoryRow(page, item.id, 'filter');
        const { items } = page;
        const invoice = items.data.find(row => row.id === item.id);
        if (invoice) invoice.status = value;
        return { items };
      })
      .put(
        route('invoices.status', item.id),
        { status: value },
        { ...mutationOptions('change invoice status'), onFinish: () => setSaving(false) }
      );
  }

  return (
    <Menu
      position='bottom-start'
      width={150}
    >
      <Menu.Target>
        <UnstyledButton
          className={classes.status}
          data-status={item.status}
          disabled={saving}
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
            onClick={() => changeStatus(value)}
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
