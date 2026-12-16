import { currentUrlParams, reloadWithQuery, reloadWithoutQueryParams } from '@/utils/route';
import { usePage } from '@inertiajs/react';

export default function useTaskFilters() {
  const { url } = usePage();
  const params = currentUrlParams(new URL(url, location.origin).search);
  const filters = {
    groups: params.groups || [],
    assignees: params.assignees || [],
    labels: params.labels || [],
    not_set: params.not_set,
    overdue: params.overdue,
    status: params.status,
    search: params.search,
  };
  const prioritySort = params['sort[priority]'] || null;
  const hasFilters = Object.values(filters).some(value =>
    Array.isArray(value) ? value.length : value
  );

  const toggleArrayFilter = (field, id) => {
    const selected = filters[field];
    const next = selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
    reloadWithQuery({ [field]: next }, true);
  };

  const toggleValueFilter = (field, value) => {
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
