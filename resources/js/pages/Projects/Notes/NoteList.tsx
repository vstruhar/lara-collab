import type { ProjectNote } from '@/types';
import { dateTime } from '@/utils/datetime';
import {
  ActionIcon,
  Button,
  CloseButton,
  Group,
  Menu,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconArrowsSort, IconCheck, IconFileText, IconLock, IconSearch } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import classes from './css/Index.module.css';

const sorts: Record<string, string> = {
  updated: 'Last edited',
  created: 'Date created',
  title: 'Title (A–Z)',
};

function preview(note: ProjectNote) {
  if (note.is_locked || !note.content) return '';
  const template = document.createElement('template');
  template.innerHTML = note.content.replace(/<[^>]+>/g, ' ');
  return template.content.textContent.replace(/\s+/g, ' ').trim();
}

export default function NoteList({
  notes,
  selectedId,
  onSelect,
  busy,
  search,
  setSearch,
}: {
  notes: ProjectNote[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  busy: boolean;
  search: string;
  setSearch: (query: string) => void;
}) {
  const [sort, setSort] = useState('updated');
  const entries = useMemo(() => notes.map(note => ({ ...note, preview: preview(note) })), [notes]);
  const query = search.trim().toLocaleLowerCase();
  const results = entries.filter(note =>
    [note.title, note.preview].some(text => text.toLocaleLowerCase().includes(query))
  );
  if (sort === 'title')
    results.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  if (sort === 'created') results.sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <aside
      className={classes.library}
      aria-label='Project notes'
    >
      <div className={classes.listHeader}>
        <Group
          gap={9}
          mb={12}
        >
          <Title order={3}>{query ? 'Results' : 'All notes'}</Title>
          <span className={classes.count}>{results.length}</span>
          <Menu
            position='bottom-end'
            shadow='md'
            width={180}
          >
            <Menu.Target>
              <ActionIcon
                variant='subtle'
                color='gray'
                c='var(--secondary)'
                size='lg'
                ms='auto'
                aria-label='Sort notes'
              >
                <IconArrowsSort size={18} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Sort by</Menu.Label>
              {Object.entries(sorts).map(([key, label]) => (
                <Menu.Item
                  key={key}
                  onClick={() => setSort(key)}
                  role='menuitemradio'
                  aria-checked={sort === key}
                  rightSection={
                    sort === key && (
                      <IconCheck
                        size={16}
                        color='var(--accent)'
                      />
                    )
                  }
                >
                  {label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        </Group>
        <TextInput
          placeholder='Search notes'
          aria-label='Search notes'
          value={search}
          onChange={event => setSearch(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === 'Escape') setSearch('');
          }}
          leftSection={<IconSearch size={17} />}
          rightSection={
            search && (
              <CloseButton
                aria-label='Clear search'
                onClick={() => setSearch('')}
              />
            )
          }
        />
      </div>
      <div className={classes.list}>
        {results.map(note => {
          const Icon = note.is_locked ? IconLock : IconFileText;
          const edited = dayjs(note.updated_at);
          return (
            <UnstyledButton
              key={note.id}
              className={classes.item}
              onClick={() => onSelect(note.id)}
              disabled={busy}
              aria-current={selectedId === note.id || undefined}
            >
              <Icon
                size={19}
                aria-hidden
              />
              <span className={classes.itemTitle}>{note.title}</span>
              <time
                dateTime={note.updated_at}
                title={dateTime(note.updated_at)}
              >
                {edited.format(edited.year() === dayjs().year() ? 'MMM D' : 'MMM D, YYYY')}
              </time>
              <span className={classes.preview}>
                {note.is_locked ? 'Locked note' : note.preview || 'No content'}
              </span>
            </UnstyledButton>
          );
        })}
        {!results.length && (
          <div className={classes.noResults}>
            <Text
              size='sm'
              fw={600}
            >
              No matching notes
            </Text>
            <Button
              variant='subtle'
              size='compact-sm'
              mt='xs'
              onClick={() => setSearch('')}
            >
              Clear search
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}
