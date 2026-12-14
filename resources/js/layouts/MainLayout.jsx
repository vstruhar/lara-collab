import FlashNotification from '@/components/FlashNotification';
import ThemeToggle from '@/components/ThemeToggle';
import useNotificationsStore from '@/hooks/store/useNotificationsStore';
import useAuthorization from '@/hooks/useAuthorization';
import useWebSockets from '@/hooks/useWebSockets';
import { Head, usePage } from '@inertiajs/react';
import { ActionIcon, Drawer, Group, Text } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconLayoutSidebar, IconMenu2 } from '@tabler/icons-react';
import { useEffect } from 'react';
import NavBarNested from './NavBarNested';
import Notifications from './Notifications';
import PageSearch from './PageSearch';
import navigation from './navigation';
import classes from './css/MainLayout.module.css';

export default function MainLayout({ children, title }) {
  const { can } = useAuthorization();
  window.can = can;
  const { initUserWebSocket } = useWebSockets();
  const { auth, project } = usePage().props;
  const setNotifications = useNotificationsStore(state => state.setNotifications);
  const [opened, drawer] = useDisclosure();
  const [collapsed, sidebar] = useDisclosure();
  const mobile = useMediaQuery('(max-width: 61.99em)');
  const sections = navigation(can);
  const active = sections.flatMap(section => section.items).find(item => item.active);
  const sectionTitle =
    active?.label === 'Reports'
      ? active.label
      : active?.links?.find(item => item.active)?.label || active?.label || title;

  useEffect(() => {
    setNotifications(auth.notifications);
    return initUserWebSocket();
  }, []);

  return (
    <div className={classes.shell}>
      <Head title={project ? [project.name, title].filter(Boolean).join(' - ') : title} />
      <FlashNotification />
      {mobile ? (
        <Drawer
          position='left'
          size={278}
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
        !collapsed && (
          <aside className={classes.sidebar}>
            <NavBarNested
              sections={sections}
              key={sectionTitle}
            />
          </aside>
        )
      )}
      <div className={classes.workspace}>
        <header className={classes.header}>
          <Group
            gap='sm'
            wrap='nowrap'
            miw={0}
          >
            <ActionIcon
              variant='subtle'
              size='lg'
              color='gray'
              c='var(--secondary)'
              aria-label='Toggle navigation'
              aria-expanded={mobile ? opened : !collapsed}
              onClick={mobile ? drawer.toggle : sidebar.toggle}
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
            <Text
              fw={600}
              fz={17}
              truncate
            >
              {sectionTitle}
            </Text>
          </Group>
          <Group
            gap={6}
            wrap='nowrap'
          >
            <PageSearch sections={sections} />
            <ThemeToggle />
            <Notifications />
          </Group>
        </header>
        <main className={classes.main}>{children}</main>
      </div>
    </div>
  );
}
