import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import classes from '../css/Index.module.css';

export default function PreviewList<T>({
  items,
  limit,
  label,
  children,
}: {
  items: T[];
  limit: number;
  label: string;
  children: (item: T) => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const remaining = items.length - limit;
  return (
    <>
      {(expanded ? items : items.slice(0, limit)).map(children)}
      {remaining > 0 && (
        <UnstyledButton
          className={classes.expand}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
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
