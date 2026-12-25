import { openConfirmModal } from '@/components/ConfirmModal';
import FormLink from '@/components/FormLink';
import { removeDirectoryRow, type DirectoryPage } from '@/utils/table';
import { mutationOptions } from '@/utils/mutation';
import { router } from '@inertiajs/react';
import { Table, Tooltip, UnstyledButton } from '@mantine/core';
import { IconArchive, IconArchiveOff, IconPencil } from '@tabler/icons-react';
import classes from './css/Directory.module.css';

export type RowItem = { id: number; name?: string; label?: string; number?: string };
type RowProps = { item: RowItem; resource: string; singular: string; restore: boolean };
export function EditableRow({ children }: { children: React.ReactNode }) {
  const edit = (event: React.MouseEvent<HTMLTableRowElement>) => {
    const row = event.currentTarget;
    if (
      event.defaultPrevented ||
      !(event.target instanceof Element) ||
      !row.contains(event.target) ||
      event.target.closest(
        'a, button, input, select, textarea, [role="button"], [aria-haspopup], [data-row-ignore]'
      ) ||
      !window.getSelection()?.isCollapsed
    )
      return;

    row.querySelector<HTMLElement>('[data-row-edit]')?.click();
  };

  return <Table.Tr onClick={edit}>{children}</Table.Tr>;
}

function StatusAction({
  item,
  resource,
  singular,
  name,
  restore,
  compact,
}: RowProps & { name: string; compact: boolean }) {
  const label = restore ? 'Restore' : 'Archive';
  const Icon = restore ? IconArchiveOff : IconArchive;
  function changeArchive() {
    const options = mutationOptions(label.toLowerCase() + ' ' + singular);
    router.optimistic<DirectoryPage<RowItem>>(page =>
      removeDirectoryRow(page, item.id, restore ? 'restore' : 'archive')
    );
    if (restore) router.post(route(resource + '.restore', item.id), {}, options);
    else router.delete(route(resource + '.destroy', item.id), options);
  }

  function confirm() {
    const account = resource === 'clients.users' || resource === 'users';
    const detail = restore
      ? 'They will be able to sign in again.'
      : 'They will lose sign-in access. Their previous work will stay in the workspace.';
    openConfirmModal({
      type: restore ? 'info' : 'danger',
      title: label + ' ' + singular,
      content: label + ' ' + name + '?' + (account ? ' ' + detail : ''),
      confirmLabel: label,
      onConfirm: changeArchive,
    });
  }

  return (
    <Tooltip
      label={label + ' ' + singular}
      openDelay={350}
      disabled={!compact}
    >
      <UnstyledButton
        className={classes.action}
        data-archive={!restore || undefined}
        aria-label={label + ' ' + name}
        onClick={confirm}
      >
        <Icon
          size={17}
          aria-hidden
        />
        {!compact && <span>{label}</span>}
      </UnstyledButton>
    </Tooltip>
  );
}

export default function TableRowActions({
  resource,
  singular,
  item,
  edit,
  archive,
  restore,
  children,
}: RowProps & { edit: boolean; archive: boolean; children?: React.ReactNode }) {
  const name = item.name ?? item.label ?? 'invoice ' + item.number;
  return (
    <Table.Td
      className={classes.actions}
      data-row-ignore
    >
      {(edit || archive || restore || children) && (
        <div
          className={classes.controls}
          role='group'
          aria-label={'Actions for ' + name}
        >
          {children}
          {edit && (
            <FormLink
              data-row-edit
              className={classes.action}
              formRoute={resource + '.edit'}
              params={item.id}
              aria-label={'Edit ' + name}
            >
              <IconPencil
                size={16}
                aria-hidden
              />
              <span>Edit</span>
            </FormLink>
          )}
          {(archive || restore) && (
            <StatusAction
              item={item}
              name={name}
              resource={resource}
              singular={singular}
              restore={restore}
              compact={edit || !!children}
            />
          )}
        </div>
      )}
    </Table.Td>
  );
}
