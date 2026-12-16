import { Title } from '@mantine/core';
import classes from './css/FormSection.module.css';

export default function FormSection({ icon: Icon, title, action, children }) {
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
