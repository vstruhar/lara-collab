import { useEffect, useState } from 'react';

export default function useSorting(sort: (params: { sort: Record<string, string> }) => void) {
  const [sortBy, setSortBy] = useState<string | null>(null);
  const [reverseSortDirection, setReverseSortDirection] = useState(false);

  const setSorting = (field: string) => {
    const reversed = field === sortBy ? !reverseSortDirection : false;
    setReverseSortDirection(reversed);
    setSortBy(field);

    sort({ sort: { [field]: reversed ? 'desc' : 'asc' } });
  };

  useEffect(() => {
    const currentSort = route().params.sort;

    if (currentSort) {
      const key = Object.keys(currentSort)[0];
      setSortBy(key);
      setReverseSortDirection(currentSort[key] === 'desc');
    }
  }, []);

  return [sortBy, reverseSortDirection, setSorting] as const;
}
