import { Link } from '@inertiajs/react';
import { Collapse, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import classes from './css/NavbarLinksGroup.module.css';

export default function NavbarLinksGroup({ item, onClose }) {
  const [opened, setOpened] = useState(item.active);
  const content = (
    <>
      <item.icon
        size={20}
        stroke={item.active ? 2.4 : 1.8}
      />
      {item.label}
    </>
  );

  if (!item.links) {
    return (
      <Link
        href={item.link}
        onClick={onClose}
        className={classes.control}
        aria-current={item.active ? 'page' : undefined}
      >
        {content}
      </Link>
    );
  }

  return (
    <>
      <UnstyledButton
        onClick={() => setOpened(!opened)}
        className={classes.control}
        aria-expanded={opened}
        data-active={item.active || undefined}
      >
        {content}
        <IconChevronDown
          size={15}
          className={classes.chevron}
        />
      </UnstyledButton>
      <Collapse expanded={opened}>
        {item.links.map(child => (
          <Link
            key={child.label}
            className={classes.link}
            href={child.link}
            onClick={onClose}
            aria-current={child.active ? 'page' : undefined}
          >
            {child.label}
          </Link>
        ))}
      </Collapse>
    </>
  );
}
