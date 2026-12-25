import type { Section } from './navigation';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import type { Named } from '@/types';
import useAuthorization from '@/hooks/useAuthorization';
import { Link } from '@inertiajs/react';
import { CloseButton, Modal, UnstyledButton } from '@mantine/core';
import { useDisclosure, useHotkeys } from '@mantine/hooks';
import { IconCornerDownLeft, IconFolder, IconSearch } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useId, useRef, useState } from 'react';
import classes from './css/PageSearch.module.css';

export default function PageSearch({ sections }: { sections: Section[] }) {
  const { can } = useAuthorization();
  const includeProjects = can('view projects') && can('view tasks');
  const label = includeProjects ? 'Search pages and projects' : 'Search pages';
  const [opened, { open, close }] = useDisclosure();
  const [projects, setProjects] = useState<
    { label: string; link: string; icon: TablerIcon; parent: string }[] | null
  >(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const results = useRef<HTMLDivElement>(null);
  const listId = useId();
  useHotkeys([['mod+K', open]]);

  useEffect(() => {
    if (!opened || !includeProjects) return;
    const controller = new AbortController();
    axios
      .get<{ projects: Named[] }>(route('dropdown.values', { projects: true }), {
        signal: controller.signal,
      })
      .then(({ data }) => {
        setProjects(
          data.projects.map(project => ({
            label: project.name,
            link: route('projects.tasks', project.id),
            icon: IconFolder,
            parent: 'Project',
          }))
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [opened, includeProjects]);

  const pages = sections.flatMap(section =>
    section.items.flatMap<{ label: string; link: string; icon: TablerIcon; parent?: string }>(
      item =>
        item.links
          ? item.links.map(child => ({ ...child, icon: item.icon, parent: item.label }))
          : item
    )
  );
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = [...pages, ...(includeProjects && projects ? projects : [])].filter(page => {
    const name = [page.parent, page.label].filter(Boolean).join(' / ').toLowerCase();
    return terms.every(term => name.includes(term));
  });

  function reset(value: string) {
    setQuery(value);
    setIndex(0);
    results.current?.scrollTo(0, 0);
  }

  function navigate(event: React.KeyboardEvent) {
    if (!matches.length || event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      (results.current?.children[index] as HTMLElement | undefined)?.click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = (index + step + matches.length) % matches.length;
      setIndex(next);
      results.current?.children[next].scrollIntoView({ block: 'nearest' });
    }
  }

  return (
    <>
      <UnstyledButton
        className={classes.search}
        onClick={open}
        aria-label={label}
      >
        <IconSearch size={18} />
        <span>Search</span>
        <kbd>{navigator.platform.includes('Mac') ? '⌘ K' : 'Ctrl K'}</kbd>
      </UnstyledButton>
      <Modal
        opened={opened}
        onClose={close}
        onExitTransitionEnd={() => {
          reset('');
          setProjects(null);
          setFailed(false);
        }}
        aria-label={label}
        withCloseButton={false}
        size='32rem'
        padding={0}
        xOffset={12}
        yOffset='min(12dvh, 7rem)'
      >
        <div className={classes.field}>
          <IconSearch
            size={22}
            aria-hidden
          />
          <input
            data-autofocus
            role='combobox'
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={matches[index] ? listId + index : undefined}
            aria-autocomplete='list'
            autoComplete='off'
            spellCheck={false}
            placeholder={label}
            aria-label={label}
            value={query}
            onChange={event => reset(event.target.value)}
            onKeyDown={navigate}
          />
          <CloseButton
            size='lg'
            onClick={close}
            aria-label='Close search'
          />
        </div>
        <div
          ref={results}
          id={listId}
          className={classes.results}
          role='listbox'
          aria-label='Search results'
        >
          {matches.map((page, i) => (
            <Link
              key={page.link}
              id={listId + i}
              role='option'
              aria-selected={index === i}
              tabIndex={-1}
              href={page.link}
              onPointerMove={event => {
                if (event.pointerType === 'mouse' && i !== index) setIndex(i);
              }}
              onClick={close}
            >
              <page.icon
                size={19}
                stroke={1.8}
                aria-hidden
              />
              <span>{page.label}</span>
              {page.parent && <small>{page.parent}</small>}
              {i === index && (
                <IconCornerDownLeft
                  size={16}
                  aria-hidden
                />
              )}
            </Link>
          ))}
        </div>
        {(failed || !matches.length) && (
          <p
            className={classes.empty}
            role='status'
          >
            {failed
              ? 'Could not load projects'
              : includeProjects && !projects
                ? 'Loading projects…'
                : 'No results found'}
          </p>
        )}
        <div
          className={classes.keys}
          aria-hidden
        >
          <kbd>↑</kbd>
          <kbd>↓</kbd> Navigate <kbd>↵</kbd> Open <kbd>Esc</kbd> Close
        </div>
      </Modal>
    </>
  );
}
