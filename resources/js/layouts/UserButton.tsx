import { getInitials } from '@/utils/user';
import { Link, router, usePage } from '@inertiajs/react';
import { Avatar, Menu, Text, UnstyledButton } from '@mantine/core';
import {
  IconBell,
  IconSelector,
  IconLogout,
  IconPlugConnected,
  IconUser,
} from '@tabler/icons-react';
import classes from './css/UserButton.module.css';

export default function UserButton({
  onClose,
  collapsed,
}: {
  onClose?: () => void;
  collapsed: boolean;
}) {
  const { user } = usePage().props.auth;
  if (!user) return null;

  return (
    <Menu
      position={collapsed ? 'right-end' : 'top-start'}
      offset={collapsed ? 18 : 8}
      width={210}
      shadow='md'
    >
      <Menu.Target>
        <UnstyledButton
          className={classes.user}
          aria-label='Account menu'
          data-collapsed={collapsed || undefined}
        >
          <Avatar
            src={user.avatar}
            radius='xl'
            color='blue'
            alt=''
          >
            {getInitials(user.name)}
          </Avatar>
          {!collapsed && (
            <>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text
                  size='sm'
                  fw={600}
                  lineClamp={2}
                >
                  {user.name}
                </Text>
                <Text
                  c='dimmed'
                  size='xs'
                  truncate
                >
                  {user.job_title || user.email}
                </Text>
              </div>
              <IconSelector
                size={18}
                stroke={1.8}
              />
            </>
          )}
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{collapsed ? user.name : 'Account'}</Menu.Label>
        <Menu.Item
          component={Link}
          href={route('account.profile.edit')}
          onClick={onClose}
          leftSection={<IconUser size={17} />}
        >
          My profile
        </Menu.Item>
        <Menu.Item
          component={Link}
          href={route('account.mcp.index')}
          onClick={onClose}
          leftSection={<IconPlugConnected size={17} />}
        >
          MCP connections
        </Menu.Item>
        <Menu.Item
          component={Link}
          href={route('notifications')}
          onClick={onClose}
          leftSection={<IconBell size={17} />}
        >
          Notifications
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item
          color='red'
          leftSection={<IconLogout size={17} />}
          onClick={() => router.delete(route('logout'))}
        >
          Log out
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
