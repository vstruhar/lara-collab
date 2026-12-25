import type { ProjectSummary } from '@/types';
import { openConfirmModal } from '@/components/ConfirmModal';
import { mutationOptions } from '@/utils/mutation';
import { router } from '@inertiajs/react';
import FormLink from '@/components/FormLink';
import { ActionIcon, Menu, rem } from '@mantine/core';
import { IconArchive, IconArchiveOff, IconDots, IconPencil, IconUsers } from '@tabler/icons-react';
import UserAccessModal from './Modals/UserAccessModal';
import classes from './css/ProjectCard.module.css';

export default function ProjectCardActions({ item }: { item: ProjectSummary }) {
  const archived = route().params.archived !== undefined;
  const canArchive = !archived && can('archive project');
  const canRestore = archived && can('restore project');

  function changeArchive(restore: boolean) {
    const options = mutationOptions(restore ? 'restore project' : 'archive project');
    router.optimistic<{ items: ProjectSummary[] }>(({ items }) => ({
      items: items.filter(project => project.id !== item.id),
    }));
    if (restore) router.post(route('projects.restore', item.id), {}, options);
    else router.delete(route('projects.destroy', item.id), options);
  }

  const openArchiveModal = () =>
    openConfirmModal({
      type: 'danger',
      title: 'Archive project',
      content: `Are you sure you want to archive this project? This action will prevent users from accessing it.`,
      confirmLabel: 'Archive',
      confirmProps: { color: 'red' },
      onConfirm: () => changeArchive(false),
    });

  const openRestoreModal = () =>
    openConfirmModal({
      type: 'info',
      title: 'Restore project',
      content: `Are you sure you want to restore this project?`,
      confirmLabel: 'Restore',
      confirmProps: { color: 'blue' },
      onConfirm: () => changeArchive(true),
    });

  const openUserAccess = () => UserAccessModal(item);

  return (
    <>
      {(can('edit project user access') || can('edit project') || canRestore || canArchive) && (
        <Menu
          withArrow
          position='bottom-end'
          shadow='md'
          transitionProps={{ duration: 100, transition: 'pop-top-right' }}
          offset={{ mainAxis: 3, alignmentAxis: 5 }}
        >
          <Menu.Target>
            <ActionIcon
              aria-label={`Project actions for ${item.name}`}
              size={34}
              variant='subtle'
              color='gray'
            >
              <IconDots
                style={{ width: rem(20), height: rem(20) }}
                stroke={1.5}
              />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown className={classes.menu}>
            {can('edit project user access') && (
              <Menu.Item
                leftSection={
                  <IconUsers
                    style={{ width: rem(16), height: rem(16) }}
                    stroke={1.5}
                  />
                }
                onClick={openUserAccess}
              >
                User access
              </Menu.Item>
            )}
            {can('edit project') && (
              <Menu.Item
                leftSection={
                  <IconPencil
                    style={{ width: rem(16), height: rem(16) }}
                    stroke={1.5}
                  />
                }
                component={FormLink}
                formRoute='projects.edit'
                params={item.id}
              >
                Edit
              </Menu.Item>
            )}
            {canRestore && (
              <Menu.Item
                leftSection={
                  <IconArchiveOff
                    style={{ width: rem(16), height: rem(16) }}
                    stroke={1.5}
                  />
                }
                color='blue'
                onClick={openRestoreModal}
              >
                Restore
              </Menu.Item>
            )}
            {canArchive && (
              <Menu.Item
                leftSection={
                  <IconArchive
                    style={{ width: rem(16), height: rem(16) }}
                    stroke={1.5}
                  />
                }
                color='red'
                onClick={openArchiveModal}
              >
                Archive
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      )}
    </>
  );
}
