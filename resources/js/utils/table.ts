import type { Paginated } from '@/types';

export const prepareColumns = <T extends { visible?: boolean }>(columns: T[]) => {
  return columns.filter(c => c.visible !== false);
};

export const actionColumnVisibility = (name: string) => {
  return (
    (can(`edit ${name}`) && !route().params.archived) ||
    (can(`archive ${name}`) && !route().params.archived) ||
    (can(`restore ${name}`) && route().params.archived)
  );
};

export type DirectoryPage<T> = {
  items: Paginated<T>;
  counts: Record<string, number>;
};

export function removeDirectoryRow<T extends { id: number }>(
  { items, counts }: DirectoryPage<T>,
  id: number,
  action: 'archive' | 'restore' | 'filter'
) {
  const index = items.data.findIndex(row => row.id === id);
  if (index === -1) return;
  items.data.splice(index, 1);
  items.meta.total--;
  items.meta.to--;
  counts.active += action === 'restore' ? 1 : -1;
  if (action !== 'filter') counts.archived += action === 'restore' ? -1 : 1;
  return { items, counts };
}
