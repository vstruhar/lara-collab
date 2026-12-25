import { Center } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import EmptyWithIcon from './EmptyWithIcon';

export function EmptyResult({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <Center mih='40vh'>
      <EmptyWithIcon
        title={title}
        subtitle={subtitle}
        icon={IconSearch}
      />
    </Center>
  );
}
