import { completedSubtasks } from '@/utils/task';
import { IconChecklist } from '@tabler/icons-react';
import classes from './Drawers/css/Subtasks.module.css';

export default function SubtaskCount({ items }) {
  if (!items?.length) return null;

  const done = completedSubtasks(items);
  const label = `${done} of ${items.length} subtasks done`;

  return (
    <span
      className={classes.count}
      data-complete={done === items.length}
      title={label}
      aria-label={label}
    >
      <IconChecklist
        size={16}
        aria-hidden
      />
      {done}/{items.length}
    </span>
  );
}
