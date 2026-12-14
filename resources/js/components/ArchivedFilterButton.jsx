import { reloadWithQuery, reloadWithoutQueryParams } from '@/utils/route';
import { ActionIcon, Tooltip } from '@mantine/core';
import { IconArchive } from '@tabler/icons-react';

export default function ArchivedFilterButton() {
  const selected = route().params?.archived !== undefined;
  const toggle = () => {
    if (selected) reloadWithoutQueryParams({ exclude: ['archived', 'page'] });
    else reloadWithQuery({ archived: 1, page: undefined }, true);
  };

  return (
    <Tooltip
      label='Show archived'
      openDelay={500}
      withArrow
    >
      <ActionIcon
        aria-label='Show archived'
        aria-pressed={selected}
        variant={selected ? 'filled' : 'default'}
        size='lg'
        onClick={toggle}
      >
        <IconArchive
          size={18}
          stroke={2}
        />
      </ActionIcon>
    </Tooltip>
  );
}
