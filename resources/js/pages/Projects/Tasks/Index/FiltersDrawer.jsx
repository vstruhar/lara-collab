import { Drawer, Text, rem } from '@mantine/core';
import Filters from './Filters';

export default function FiltersDrawer({ opened, onClose }) {
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      title={
        <Text
          fz={rem(28)}
          fw={600}
          mt='sm'
        >
          Filters
        </Text>
      }
      position='right'
      size={312}
      overlayProps={{ backgroundOpacity: 0.4 }}
      transitionProps={{
        transition: 'slide-left',
        duration: 400,
        timingFunction: 'ease',
      }}
    >
      <Filters />
    </Drawer>
  );
}
