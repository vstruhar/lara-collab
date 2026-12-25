import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import classes from '../css/Index.module.css';

export default function PreviewList<T>({
  items,
  limit,
  total = items.length,
  loadMore,
  loading,
  label,
  children,
}: {
  items: T[];
  limit: number;
  total?: number;
  loadMore?: (show: () => void) => void;
  loading?: boolean;
  label: string;
  children: (item: T) => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const remaining = total - limit;
  return (
    <>
      {(expanded ? items : items.slice(0, limit)).map(children)}
      {remaining > 0 && (
        <UnstyledButton
          className={classes.expand}
          aria-expanded={expanded}
          disabled={loading}
          aria-busy={loading}
          onClick={() => {
            if (loadMore && items.length < total) loadMore(() => setExpanded(true));
            else setExpanded(!expanded);
          }}
        >
          {expanded
            ? 'Show fewer ' + label
            : 'Show ' + remaining + ' more ' + (remaining === 1 ? label.slice(0, -1) : label)}
          <IconChevronDown
            size={15}
            aria-hidden
          />
        </UnstyledButton>
      )}
    </>
  );
}
