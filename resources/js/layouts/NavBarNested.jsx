import Logo from '@/components/Logo';
import { Link, usePage } from '@inertiajs/react';
import { CloseButton } from '@mantine/core';
import NavbarLinksGroup from './NavbarLinksGroup';
import UserButton from './UserButton';
import classes from './css/NavBarNested.module.css';

export default function Sidebar({ sections, onClose }) {
  const { version } = usePage().props;

  return (
    <nav
      className={classes.navbar}
      aria-label='Main'
    >
      <div className={classes.header}>
        <Link
          href={route('dashboard')}
          onClick={onClose}
          aria-label='LaraCollab dashboard'
        >
          <Logo />
        </Link>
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
              />
            ))}
          </section>
        ))}
      </div>
      <div className={classes.footer}>
        <UserButton
          onClose={onClose}
          version={version}
        />
      </div>
    </nav>
  );
}
