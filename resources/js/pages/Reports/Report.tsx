import type { ReportRows } from './csv';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import Card from '@/components/Card';
import EmptyWithIcon from '@/components/EmptyWithIcon';
import { getInitials } from '@/utils/user';
import { Avatar } from '@mantine/core';
import ReportFilters from './ReportFilters';
import classes from './Reports.module.css';

export default function Report({
  title,
  icon,
  empty,
  rows,
  children,
}: {
  title: string;
  icon: TablerIcon;
  rows: ReportRows;
  empty: string | false;
  children: React.ReactNode;
}) {
  return (
    <div className={classes.page}>
      <ReportFilters
        title={title}
        rows={empty ? undefined : rows}
      />
      {empty ? (
        <Card>
          <div
            className={classes.empty}
            role='status'
          >
            <EmptyWithIcon
              title={empty}
              icon={icon}
              subtitle='Try a different date range or change the filters.'
            />
          </div>
        </Card>
      ) : (
        children
      )}
    </div>
  );
}

export function Summary({
  metrics,
}: {
  metrics: (false | [TablerIcon, string, React.ReactNode])[];
}) {
  return (
    <dl className={classes.summary}>
      {metrics
        .filter(metric => metric !== false)
        .map(([Icon, label, value]) => (
          <div key={label}>
            <dt>
              <Icon
                size={17}
                aria-hidden
              />
              {label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function Person({ name }: { name: string }) {
  return (
    <span className={classes.person}>
      <Avatar
        name={name}
        color='initials'
        size={32}
        aria-hidden
      >
        {getInitials(name)}
      </Avatar>
      {name}
    </span>
  );
}
