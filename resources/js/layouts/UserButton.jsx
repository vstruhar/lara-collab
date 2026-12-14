import { getInitials } from '@/utils/user';
import { Link, router, usePage } from '@inertiajs/react';
import { Avatar, Menu, Text, UnstyledButton } from '@mantine/core';
import { IconBell, IconSelector, IconLogout, IconUser } from '@tabler/icons-react';
import classes from './css/UserButton.module.css';

export default function UserButton({ onClose, version }) {
  const { user } = usePage().props.auth;

  return (
    <Menu
      position='top-start'
      offset={8}
      width={210}
      shadow='md'
    >
      <Menu.Target>
        <UnstyledButton
          className={classes.user}
          aria-label='Account menu'
        >
          <Avatar
            src={user.avatar}
            radius='xl'
            color='blue'
            alt=''
          >
            {getInitials(user.name)}
          </Avatar>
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
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Account</Menu.Label>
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
        {version && <Menu.Label>LaraCollab v{version}</Menu.Label>}
      </Menu.Dropdown>
    </Menu>
  );
}
