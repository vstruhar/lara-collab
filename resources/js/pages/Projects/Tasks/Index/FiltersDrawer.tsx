import useTaskFilters from '@/hooks/useTaskFilters';
import { reloadWithoutQueryParams } from '@/utils/route';
import { Button, Drawer, Group } from '@mantine/core';
import { IconFilter } from '@tabler/icons-react';
import Filters from './Filters';
import classes from './css/FiltersDrawer.module.css';

export default function FiltersDrawer({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) {
  const { hasFilters, prioritySort } = useTaskFilters();

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      title={
        <>
          <IconFilter size={20} />
          Filters
        </>
      }
      position='right'
      size={340}
      classNames={classes}
      overlayProps={{ backgroundOpacity: 0.4 }}
    >
      <Filters />
      <Group
        className={classes.footer}
        justify='space-between'
      >
        <Button
          variant='subtle'
          disabled={!hasFilters && !prioritySort}
          onClick={() => reloadWithoutQueryParams({ keep: ['archived'] })}
        >
          Reset all
        </Button>
        <Button onClick={onClose}>Show results</Button>
      </Group>
    </Drawer>
  );
}
