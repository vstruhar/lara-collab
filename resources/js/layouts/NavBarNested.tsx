import type { Section } from './navigation';
import Logo from '@/components/Logo';
import { Link, usePage } from '@inertiajs/react';
import { CloseButton, Group, Text, Tooltip } from '@mantine/core';
import NavbarLinksGroup from './NavbarLinksGroup';
import UserButton from './UserButton';
import classes from './css/NavBarNested.module.css';

export default function Sidebar({
  sections,
  onClose,
  collapsed = false,
}: {
  sections: Section[];
  collapsed?: boolean;
  onClose?: () => void;
}) {
  const { version } = usePage().props;

  return (
    <nav
      className={classes.navbar}
      aria-label='Main'
      data-collapsed={collapsed || undefined}
    >
      <div className={classes.header}>
        <Group
          gap={8}
          wrap='nowrap'
        >
          <Tooltip
            disabled={!collapsed || !version}
            label={`LaraCollab v${version}`}
            position='right'
            offset={18}
            openDelay={250}
            events={{ hover: true, focus: true, touch: false }}
          >
            <Link
              href={route('dashboard')}
              onClick={onClose}
              aria-label='LaraCollab dashboard'
            >
              <Logo compact={collapsed} />
            </Link>
          </Tooltip>
          {!collapsed && version && (
            <Text
              size='xs'
              c='dimmed'
            >
              v{version}
            </Text>
          )}
        </Group>
        {onClose && (
          <CloseButton
            aria-label='Close navigation'
            onClick={onClose}
          />
        )}
      </div>
      <div className={classes.links}>
        {sections.map(section => (
          <section key={section.label}>
            <h2>{section.label}</h2>
            {section.items.map(item => (
              <NavbarLinksGroup
                key={item.label}
                item={item}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </section>
        ))}
      </div>
      <div className={classes.footer}>
        <UserButton
          onClose={onClose}
          collapsed={collapsed}
        />
      </div>
    </nav>
  );
}
