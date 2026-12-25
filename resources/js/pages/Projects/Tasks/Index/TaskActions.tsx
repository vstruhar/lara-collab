import type { Task as TaskRecord } from '@/types';
import type { GroupProps } from '@mantine/core';
import useTaskDrawerStore from '@/hooks/store/useTaskDrawerStore';
import { openConfirmModal } from '@/components/ConfirmModal';
import { ActionIcon, Group, Menu, rem } from '@mantine/core';
import { IconArchive, IconArchiveOff, IconCopy, IconDots } from '@tabler/icons-react';
import { useForm } from '@inertiajs/react';

export default function TaskActions({ task, ...props }: { task: TaskRecord } & GroupProps) {
  const archiveForm = useForm(
    'delete',
    route('projects.tasks.destroy', [task.project_id, task.id]),
    {}
  );
  const restoreForm = useForm(
    'post',
    route('projects.tasks.restore', [task.project_id, task.id]),
    {}
  );

  const openArchiveModal = () =>
    openConfirmModal({
      type: 'danger',
      title: 'Archive task',
      content: `Are you sure you want to archive this task?`,
      confirmLabel: 'Archive',
      confirmProps: { color: 'red' },
      onConfirm: () => archiveForm.submit({ preserveScroll: true }),
    });

  const openRestoreModal = () =>
    openConfirmModal({
      type: 'info',
      title: 'Restore task',
      content: `Are you sure you want to restore this task?`,
      confirmLabel: 'Restore',
      confirmProps: { color: 'blue' },
      onConfirm: () => restoreForm.submit({ preserveScroll: true }),
    });

  return (
    <Group
      gap={0}
      justify='flex-end'
      {...props}
    >
      {(((can('archive task') || can('create task')) && !route().params.archived) ||
        (can('restore task') && route().params.archived)) && (
        <Menu
          withArrow
          position='bottom-end'
          withinPortal
          shadow='md'
          transitionProps={{ duration: 100, transition: 'pop-top-right' }}
          offset={{ mainAxis: 3, alignmentAxis: 5 }}
        >
          <Menu.Target>
            <ActionIcon
              aria-label='Task actions'
              variant='subtle'
              color='gray'
            >
              <IconDots
                style={{ width: rem(20), height: rem(20) }}
                stroke={1.5}
              />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {can('create task') && !route().params.archived && (
              <Menu.Item
                leftSection={
                  <IconCopy
                    size={16}
                    stroke={1.5}
                  />
                }
                onClick={() => useTaskDrawerStore.getState().openCreateTask(task.group_id, task.id)}
              >
                Duplicate task
              </Menu.Item>
            )}
            {can('restore task') && route().params.archived && (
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
            {can('archive task') && !route().params.archived && (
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
    </Group>
  );
}
