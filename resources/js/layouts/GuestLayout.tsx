import FlashNotification from '@/components/FlashNotification';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { Head } from '@inertiajs/react';
import classes from './css/GuestLayout.module.css';

export default function GuestLayout({
  title,
  children,
}: {
  children: React.ReactNode;
  title: string;
}) {
  return (
    <main className={classes.page}>
      <Head title={title} />
      <FlashNotification />
      <header className={classes.header}>
        <Logo />
        <ThemeToggle />
      </header>
      <div className={classes.form}>{children}</div>
    </main>
  );
}
