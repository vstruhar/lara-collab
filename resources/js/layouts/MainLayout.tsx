import type { Named } from '@/types';
import FlashNotification from '@/components/FlashNotification';
import ThemeToggle from '@/components/ThemeToggle';
import useNotificationsStore from '@/hooks/store/useNotificationsStore';
import useAuthorization from '@/hooks/useAuthorization';
import useWebSockets from '@/hooks/useWebSockets';
import { Head, Link, usePage } from '@inertiajs/react';
import { ActionIcon, Drawer, Group, Text } from '@mantine/core';
import { useDisclosure, useLocalStorage, useMediaQuery } from '@mantine/hooks';
import { IconChevronRight, IconLayoutSidebar, IconMenu2 } from '@tabler/icons-react';
import { useEffect } from 'react';
import ActiveTimers from './ActiveTimers';
import NavBarNested from './NavBarNested';
import Notifications from './Notifications';
import PageSearch from './PageSearch';
import { FormProvider } from '@/components/FormLink';
import navigation from './navigation';
import classes from './css/MainLayout.module.css';

export default function MainLayout({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: string;
}) {
  const { can } = useAuthorization();
  window.can = can;
  const { initUserWebSocket } = useWebSockets();
  const { auth, project } = usePage<{ project?: Named }>().props;
  const resetNotifications = useNotificationsStore(state => state.reset);
  const [opened, drawer] = useDisclosure();
  const [collapsed, setCollapsed] = useLocalStorage({
    key: 'sidebar-collapsed',
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const mobile = useMediaQuery('(max-width: 61.99em)', undefined, {
    getInitialValueInEffect: false,
  });
  const toggleLabel = mobile
    ? 'Toggle navigation'
    : collapsed
      ? 'Expand sidebar'
      : 'Collapse sidebar';
  const sections = navigation(can);
  const active = sections.flatMap(section => section.items).find(item => item.active);
  const projectPage = project && active?.link && route().current('projects.*');
  const sectionTitle =
    active?.label === 'Reports'
      ? active.label
      : active?.links?.find(item => item.active)?.label || active?.label || title;

  useEffect(() => {
    const unsubscribe = initUserWebSocket();
    return () => {
      unsubscribe();
      resetNotifications();
    };
  }, [auth.user!.id]);

  return (
    <div className={classes.shell}>
      <Head title={project ? [project.name, title].filter(Boolean).join(' - ') : title} />
      <FlashNotification />
      {mobile ? (
        <Drawer
          position='left'
          size='min(19rem, 88vw)'
          padding={0}
          withCloseButton={false}
          opened={opened}
          onClose={drawer.close}
          aria-label='Navigation'
        >
          <NavBarNested
            sections={sections}
            onClose={drawer.close}
          />
        </Drawer>
      ) : (
        <aside
          className={classes.sidebar}
          data-collapsed={collapsed || undefined}
          id='desktop-sidebar'
        >
          <NavBarNested
            sections={sections}
            key={sectionTitle}
            collapsed={collapsed}
          />
        </aside>
      )}
      <div className={classes.workspace}>
        <header className={classes.header}>
          <Group
            gap={8}
            wrap='nowrap'
            miw={0}
          >
            <ActionIcon
              variant='subtle'
              size='lg'
              color='gray'
              c='var(--secondary)'
              aria-label={toggleLabel}
              title={toggleLabel}
              aria-controls={mobile ? undefined : 'desktop-sidebar'}
              aria-expanded={mobile ? opened : !collapsed}
              onClick={mobile ? drawer.toggle : () => setCollapsed(!collapsed)}
            >
              {mobile ? (
                <IconMenu2 size={20} />
              ) : (
                <IconLayoutSidebar
                  size={20}
                  stroke={1.8}
                />
              )}
            </ActionIcon>
            {projectPage && (
              <Link
                className={classes.parent}
                href={active.link}
              >
                Projects
                <IconChevronRight
                  size={15}
                  aria-hidden
                />
              </Link>
            )}
            <Text
              fw={600}
              className={classes.title}
              truncate
            >
              {projectPage ? title || 'Tasks' : sectionTitle}
            </Text>
          </Group>
          <Group
            gap={4}
            wrap='nowrap'
          >
            <ActiveTimers />
            <PageSearch sections={sections} />
            <ThemeToggle />
            <Notifications />
          </Group>
        </header>
        <main className={classes.main}>
          <FormProvider>{children}</FormProvider>
        </main>
      </div>
    </div>
  );
}
