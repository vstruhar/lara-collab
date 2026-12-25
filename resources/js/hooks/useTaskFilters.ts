import { currentUrlParams, reloadWithQuery, reloadWithoutQueryParams } from '@/utils/route';
import { usePage } from '@inertiajs/react';

export default function useTaskFilters() {
  const { url } = usePage();
  const params = currentUrlParams(new URL(url, location.origin).search) as {
    groups?: number[];
    assignees?: number[];
    labels?: number[];
    not_set?: number;
    overdue?: boolean | number;
    status?: string;
    search?: string;
    'sort[priority]'?: 'asc' | 'desc';
  };
  const filters = {
    groups: params.groups || [],
    assignees: params.assignees || [],
    labels: params.labels || [],
    not_set: params.not_set,
    overdue: params.overdue,
    status: params.status,
    search: params.search,
  };
  const sort = params['sort[priority]'];
  const prioritySort = sort === 'asc' || sort === 'desc' ? sort : null;
  const hasFilters = Object.values(filters).some(value =>
    Array.isArray(value) ? value.length : value
  );

  const toggleArrayFilter = (field: 'groups' | 'assignees' | 'labels', id: number) => {
    const selected = filters[field];
    const next = selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
    reloadWithQuery({ [field]: next }, true);
  };

  const toggleValueFilter = (
    field: 'not_set' | 'overdue' | 'status',
    value: string | boolean | number
  ) => {
    if (filters[field] === value) reloadWithoutQueryParams({ exclude: [field] });
    else reloadWithQuery({ [field]: value }, true);
  };

  return {
    filters,
    hasFilters,
    toggleArrayFilter,
    toggleValueFilter,
    prioritySort,
    sortHighToLow: () => reloadWithQuery({ 'sort[priority]': 'asc' }, true),
    sortLowToHigh: () => reloadWithQuery({ 'sort[priority]': 'desc' }, true),
    clearPrioritySort: () => reloadWithoutQueryParams({ exclude: ['sort[priority]'] }),
  };
}
