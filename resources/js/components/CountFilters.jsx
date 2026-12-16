import { UnstyledButton } from '@mantine/core';
import classes from './css/CountFilters.module.css';

export default function CountFilters({ label, options, counts, value, onChange, alertKey }) {
  return (
    <div
      className={classes.filters}
      role='group'
      aria-label={label}
    >
      {Object.entries(options).map(([key, text]) => (
        <UnstyledButton
          key={key}
          className={classes.filter}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          <span>{text}</span>
          <span
            className={classes.count}
            data-alert={key === alertKey && counts[key] > 0}
          >
            {counts[key]}
          </span>
        </UnstyledButton>
      ))}
    </div>
  );
}
