import { reloadWithoutQueryParams } from '@/utils/route';
import { ActionIcon, Tooltip } from '@mantine/core';
import { IconX } from '@tabler/icons-react';

export default function ClearFiltersButton() {
  return (
    <Tooltip
      label='Clear filters'
      openDelay={500}
      withArrow
    >
      <ActionIcon
        aria-label='Clear filters'
        variant='default'
        size='lg'
        onClick={() => reloadWithoutQueryParams({ keep: ['archived'] })}
      >
        <IconX size={17} />
      </ActionIcon>
    </Tooltip>
  );
}
