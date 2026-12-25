import type { Icon as TablerIcon } from '@tabler/icons-react';
import { Title } from '@mantine/core';
import classes from './css/FormSection.module.css';

export default function FormSection({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: TablerIcon;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={classes.section}>
      <div className={classes.header}>
        <Title
          order={2}
          size='h3'
          fw={600}
        >
          <Icon
            size={20}
            aria-hidden
          />
          {title}
        </Title>
        {action}
      </div>
      {children}
    </section>
  );
}
