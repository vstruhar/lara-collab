import { Link, router } from '@inertiajs/react';
import { Modal, Text, TextInput, UnstyledButton } from '@mantine/core';
import { useDisclosure, useHotkeys } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import classes from './css/MainLayout.module.css';

export default function PageSearch({ sections }) {
  const [opened, { open, close }] = useDisclosure();
  const [query, setQuery] = useState('');
  useHotkeys([['mod+K', open]]);
  const pages = sections.flatMap(section =>
    section.items.flatMap(item =>
      item.links
        ? item.links.map(child => ({
            ...child,
            icon: item.icon,
            label: item.label + ' / ' + child.label,
          }))
        : item
    )
  );
  const matches = pages.filter(page =>
    page.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <>
      <UnstyledButton
        className={classes.search}
        onClick={open}
        aria-label='Search pages'
      >
        <IconSearch size={17} />
        <span>Search pages</span>
        <kbd>{navigator.platform.includes('Mac') ? '⌘ K' : 'Ctrl K'}</kbd>
      </UnstyledButton>
      <Modal
        opened={opened}
        onClose={close}
        onExitTransitionEnd={() => setQuery('')}
        title='Go to page'
      >
        <TextInput
          leftSection={<IconSearch size={18} />}
          data-autofocus
          placeholder='Search pages'
          aria-label='Search pages'
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && matches.length) {
              close();
              router.visit(matches[0].link);
            }
          }}
        />
        <div className={classes.results}>
          {matches.map(page => (
            <Link
              key={page.link}
              href={page.link}
              onClick={close}
            >
              <page.icon size={18} />
              {page.label}
            </Link>
          ))}
          {!matches.length && (
            <Text
              c='dimmed'
              size='sm'
              p='sm'
            >
              No matching pages
            </Text>
          )}
        </div>
      </Modal>
    </>
  );
}
