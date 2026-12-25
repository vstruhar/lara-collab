import type { Sort } from '@/types';
import type { DirectoryPage } from '@/utils/table';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import type { Column } from './TableHead';
import type { FilterSelect } from './IndexToolbar';
import type { RowItem } from './TableRowActions';
import type { FormDataConvertible } from '@inertiajs/core';
import { router, usePage } from '@inertiajs/react';
import { Button, Pagination, Table } from '@mantine/core';
import { IconArchive, IconSearch } from '@tabler/icons-react';
import { reloadWithQuery } from '@/utils/route';
import Card from './Card';
import CountFilters from './CountFilters';
import EmptyWithIcon from './EmptyWithIcon';
import IndexToolbar from './IndexToolbar';
import TableHead from './TableHead';
import TableRowActions, { EditableRow } from './TableRowActions';
import classes from './css/Directory.module.css';

const filters = { active: 'Active', archived: 'Archived' };

function EmptyDirectory({
  plural,
  icon,
  filtered,
  archived,
  reset,
}: {
  plural: string;
  icon: TablerIcon;
  filtered: boolean;
  archived: boolean;
  reset: () => void;
}) {
  const title = filtered ? 'No matching' : archived ? 'No archived' : 'No active';
  return (
    <div
      className={classes.empty}
      role='status'
    >
      <EmptyWithIcon
        icon={filtered ? IconSearch : archived ? IconArchive : icon}
        title={title + ' ' + plural}
        subtitle={
          filtered
            ? 'Try another search or clear the filters.'
            : archived
              ? 'Archived ' + plural + ' will appear here.'
              : 'New ' + plural + ' will appear here.'
        }
      />
      {filtered && (
        <Button
          variant='light'
          onClick={reset}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}

type DirectoryProps<T> = {
  resource: string;
  title: string;
  singular: string;
  plural: string;
  icon: TablerIcon;
  permission?: string;
  archivePermission?: string;
  columns: Column[];
  row: React.ComponentType<{ item: T; archived: boolean }>;
  select?: FilterSelect;
  defaultSort?: Sort;
  sortMenu?: React.ComponentType<{ sort: Sort; onSort: (field: string) => void }>;
  extraActions?: React.ComponentType<{ item: T }> | null;
  allowEdit?: (item: T) => boolean;
  allowArchive?: (item: T) => boolean;
  variant?: string;
};
export default function Directory<T extends RowItem>({
  resource,
  title,
  singular,
  plural,
  icon,
  permission = singular,
  archivePermission = 'archive ' + permission,
  columns,
  row: Row,
  select,
  defaultSort = { name: 'asc' },
  sortMenu: SortMenu,
  extraActions: ExtraActions,
  allowEdit,
  allowArchive,
  variant = 'contacts',
}: DirectoryProps<T>) {
  const {
    items: { data, meta },
    counts,
  } = usePage<DirectoryPage<T>>().props;
  const params = route().params;
  const archived = params.archived !== undefined;
  const sort = params.sort ?? defaultSort;
  const edit = !archived && can('edit ' + permission);
  const archive = !archived && can(archivePermission);
  const restore = archived && can('restore ' + permission);
  const showActions = edit || archive || restore || !!ExtraActions;

  function filter(changes: Record<string, FormDataConvertible>) {
    reloadWithQuery({ ...params, page: undefined, ...changes });
  }
  function onSort(field: string) {
    filter({ sort: { [field]: sort[field] === 'asc' ? 'desc' : 'asc' } });
  }

  return (
    <div
      className={classes.page}
      data-variant={variant}
    >
      <IndexToolbar
        title={title}
        placeholder={'Search ' + plural}
        createLabel={'Create ' + singular}
        createRoute={can('create ' + permission) && resource + '.create'}
        select={select}
        filter={filter}
      />
      <div className={classes.filters}>
        <CountFilters
          label={'Filter ' + plural + ' by status'}
          options={filters}
          counts={counts}
          value={archived ? 'archived' : 'active'}
          onChange={status => filter({ archived: status === 'archived' ? 1 : undefined })}
        />
        {SortMenu && (
          <SortMenu
            sort={sort}
            onSort={onSort}
          />
        )}
      </div>
      <Card aria-label={(archived ? 'Archived ' : 'Active ') + plural}>
        {data.length ? (
          <Table
            className={classes.table}
            aria-label={title}
          >
            <TableHead
              columns={columns}
              actions={showActions}
              sort={sort}
              onSort={onSort}
            />
            <Table.Tbody>
              {data.map(item => (
                <EditableRow key={item.id}>
                  <Row
                    item={item}
                    archived={archived}
                  />
                  {showActions && (
                    <TableRowActions
                      resource={resource}
                      singular={singular}
                      item={item}
                      edit={edit && (!allowEdit || allowEdit(item))}
                      archive={archive && (!allowArchive || allowArchive(item))}
                      restore={restore}
                    >
                      {ExtraActions && <ExtraActions item={item} />}
                    </TableRowActions>
                  )}
                </EditableRow>
              ))}
            </Table.Tbody>
          </Table>
        ) : (
          <EmptyDirectory
            plural={plural}
            icon={icon}
            filtered={!!(params.search || (select && params[select.key]))}
            archived={archived}
            reset={() => filter({ search: undefined, ...(select && { [select.key]: undefined }) })}
          />
        )}
        {data.length > 0 && meta.last_page > 1 && (
          <div className={classes.footer}>
            <span>
              {meta.from}–{meta.to} of {meta.total} {plural}
            </span>
            <Pagination
              value={meta.current_page}
              total={meta.last_page}
              siblings={0}
              onChange={page => router.get(route(resource + '.index', { ...params, page }))}
              aria-label={title + ' pages'}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
