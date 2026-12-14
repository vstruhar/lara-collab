import FlashNotification from '@/components/FlashNotification';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { Head } from '@inertiajs/react';
import classes from './css/GuestLayout.module.css';

export default function GuestLayout({ title, children }) {
  return (
    <main className={classes.page}>
      <Head title={title} />
      <FlashNotification />
      <div className={classes.panel}>
        <header className={classes.header}>
          <Logo />
          <ThemeToggle />
        </header>
        <div className={classes.form}>{children}</div>
      </div>
      <div
        aria-hidden='true'
        className={classes.scene}
      />
    </main>
  );
}
