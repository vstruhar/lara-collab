import type { Icon } from '@tabler/icons-react';
import {
  IconActivity,
  IconBuildingSkyscraper,
  IconCheckbox,
  IconFileInvoice,
  IconFolders,
  IconLayoutDashboard,
  IconReportAnalytics,
  IconSettings,
  IconUsers,
} from '@tabler/icons-react';

type PageLink = { label: string; link: string; active: boolean; visible: boolean };
export type NavItem = {
  label: string;
  icon: Icon;
  active: boolean;
  visible: boolean;
  parent?: string;
} & ({ link: string; links?: never } | { links: PageLink[]; link?: never });
export type Section = { label: string; items: NavItem[] };
export default function navigation(can: (permission: string) => boolean): Section[] {
  const page = (
    label: string,
    name: string,
    permission: string | null,
    icon?: Icon,
    pattern = name.replace(/\.index$/, '.*')
  ) => ({
    label,
    icon,
    link: route(name),
    active: route().current(pattern),
    visible: !permission || can(permission),
  });
  function group(label: string, icon: Icon, children: PageLink[]) {
    const links = children.filter(child => child.visible);
    return {
      label,
      icon,
      links,
      active: links.some(child => child.active),
      visible: links.length > 0,
    };
  }

  return (
    [
      {
        label: 'Workspace',
        items: [
          page('Dashboard', 'dashboard', null, IconLayoutDashboard),
          page('Projects', 'projects.index', 'view projects', IconFolders),
          page('My tasks', 'my-work.tasks.index', 'view tasks', IconCheckbox),
          page('Activity', 'my-work.activity.index', 'view activities', IconActivity),
        ],
      },
      {
        label: 'Management',
        items: [
          group('Clients', IconBuildingSkyscraper, [
            page('Client users', 'clients.users.index', 'view client users'),
            page('Companies', 'clients.companies.index', 'view client companies'),
          ]),
          page('Users', 'users.index', 'view users', IconUsers),
          page('Invoices', 'invoices.index', 'view invoices', IconFileInvoice),
          group('Reports', IconReportAnalytics, [
            page('Logged time sum', 'reports.logged-time.sum', 'view logged time sum report'),
            page('Daily logged time', 'reports.logged-time.daily', 'view daily logged time report'),
            {
              ...page('Unbilled work', 'reports.unbilled', 'view invoices'),
              visible: can('view invoices') && can('view project'),
            },
            page('Fixed price sum', 'reports.fixed-price.sum', 'view fixed price sum report'),
          ]),
          group('Settings', IconSettings, [
            page('Company', 'settings.company.edit', 'view owner company'),
            page('Roles', 'settings.roles.index', 'view roles'),
            page('Labels', 'settings.labels.index', 'view labels'),
            page('Task priorities', 'settings.task-priorities.index', 'view task priority'),
          ]),
        ],
      },
    ] as Section[]
  )
    .map(section => ({ ...section, items: section.items.filter(item => item.visible) }))
    .filter(section => section.items.length);
}
