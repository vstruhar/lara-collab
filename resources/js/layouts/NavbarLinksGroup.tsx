import type { NavItem } from './navigation';
import { Link } from '@inertiajs/react';
import { Collapse, Menu, Tooltip, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import classes from './css/NavbarLinksGroup.module.css';

function NavControl({
  item,
  collapsed,
  ...props
}: {
  item: NavItem;
  collapsed?: boolean;
  'aria-expanded'?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const control = (
    <UnstyledButton<'button' | typeof Link>
      {...props}
      component={item.links ? 'button' : Link}
      className={classes.control}
      aria-label={collapsed ? item.label : undefined}
      data-active={item.active || undefined}
    >
      <item.icon
        size={20}
        stroke={item.active ? 2.4 : 1.8}
        aria-hidden
      />
      {!collapsed && item.label}
      {!collapsed && item.links && (
        <IconChevronDown
          size={15}
          className={classes.chevron}
          aria-hidden
        />
      )}
    </UnstyledButton>
  );

  if (!collapsed) return control;

  return (
    <Tooltip
      label={item.label}
      position='right'
      offset={18}
      openDelay={250}
      events={{ hover: true, focus: true, touch: false }}
      disabled={props['aria-expanded']}
    >
      {control}
    </Tooltip>
  );
}

export default function NavbarLinksGroup({
  item,
  onClose,
  collapsed,
}: {
  item: NavItem;
  collapsed: boolean;
  onClose?: () => void;
}) {
  const [opened, setOpened] = useState(item.active);

  if (!item.links) {
    return (
      <NavControl
        item={item}
        collapsed={collapsed}
        href={item.link}
        onClick={onClose}
        aria-current={item.active ? 'page' : undefined}
      />
    );
  }

  return (
    <>
      {collapsed ? (
        <Menu
          position='right-start'
          offset={18}
          width={200}
          shadow='md'
        >
          <Menu.Target>
            <NavControl
              item={item}
              collapsed
              aria-current={item.active || undefined}
            />
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>{item.label}</Menu.Label>
            {item.links.map(child => (
              <Menu.Item
                key={child.label}
                component={Link}
                href={child.link}
                aria-current={child.active ? 'page' : undefined}
                className={classes.menuLink}
              >
                {child.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      ) : (
        <NavControl
          item={item}
          onClick={() => setOpened(!opened)}
          aria-expanded={opened}
        />
      )}
      <Collapse
        expanded={!collapsed && opened}
        inert={collapsed || !opened}
        transitionTimingFunction='var(--ease-out)'
      >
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
