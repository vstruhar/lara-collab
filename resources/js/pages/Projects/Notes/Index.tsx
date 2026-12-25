import type { ProjectNote, Named } from '@/types';
import type { Unlocked } from './NoteLock';
import { openConfirmModal } from '@/components/ConfirmModal';
import RichTextEditor from '@/components/RichTextEditor';
import Layout from '@/layouts/MainLayout';
import { mutationOptions } from '@/utils/mutation';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { Link, router, usePage } from '@inertiajs/react';
import { ActionIcon, Button, Menu, Text, Textarea, ThemeIcon, Title } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import {
  IconArrowLeft,
  IconChevronLeft,
  IconClock,
  IconDots,
  IconLock,
  IconLockOff,
  IconNotes,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import NoteList from './NoteList';
import { LockedNote, LockModal } from './NoteLock';
import classes from './css/Index.module.css';

function NotesIndex() {
  const { project, notes: savedNotes } = usePage<{ project: Named; notes: ProjectNote[] }>().props;
  const { ref, width } = useElementSize();
  const [selectedId, setSelectedId] = useState(savedNotes[0]?.id);
  const [detailOpen, setDetailOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<{ title?: string; content?: string }>({});
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const compact = width > 0 && width < 690;
  const deleting = action === 'destroy';
  const note = savedNotes.find(n => n.id === selectedId) ?? savedNotes[0];
  const notes = deleting ? savedNotes.filter(item => item.id !== note.id) : savedNotes;
  const protectedNote = note?.is_locked;
  const locked = protectedNote && unlocked?.id !== note.id;
  const editable = can('edit note') && !locked;
  const canDelete = can('delete note');
  const stored = (protectedNote ? unlocked?.content : note?.content) ?? '';
  const title = draft.title ?? note?.title ?? '';
  const content = draft.content ?? stored;
  const dirty = note && (title !== note.title || content !== stored);
  const busy = !!action;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    const unsubscribe = router.on('before', event => {
      if (
        event.detail.visit.method === 'get' &&
        !window.confirm('Discard unsaved changes to this note?')
      )
        event.preventDefault();
    });
    return () => {
      window.removeEventListener('beforeunload', warn);
      unsubscribe();
    };
  }, [dirty]);

  function resetEditor(id: number, open: boolean) {
    setSelectedId(id);
    setDetailOpen(open);
    setUnlocked(null);
    setDraft({});
    setError(null);
  }

  function confirmDiscard(proceed: () => void) {
    if (!dirty) return proceed();
    openConfirmModal({
      type: 'warning',
      title: 'Discard changes?',
      content: 'Your unsaved changes to this note will be lost.',
      confirmLabel: 'Discard changes',
      onConfirm: proceed,
    });
  }

  function selectNote(id: number) {
    if (note.id === id) return setDetailOpen(true);
    confirmDiscard(() => resetEditor(id, true));
  }

  function request(
    name: string,
    data: Record<string, string>,
    onSuccess: (notes: ProjectNote[]) => void
  ) {
    if (busy) return;
    setError(null);
    setAction(name);
    const creating = name === 'store';
    const params = creating ? project.id : [project.id, note.id];
    router.visit(route('projects.notes.' + name, params), {
      method: name === 'destroy' ? 'delete' : name === 'update' ? 'put' : 'post',
      data,
      ...mutationOptions(name === 'destroy' ? 'delete note' : 'save note'),
      preserveState: true,
      onSuccess: ({ props }) => {
        if (props.flash?.type === 'error') return;
        onSuccess(props.notes as ProjectNote[]);
      },
      onError: errors => setError(Object.values(errors)[0]),
      onFinish: () => setAction(null),
    });
  }

  function createNote() {
    confirmDiscard(() =>
      request('store', { title: 'Untitled', content: '' }, updated => {
        const existing = new Set(notes.map(n => n.id));
        const created = updated.find(n => !existing.has(n.id));
        if (!created) return;
        setSearch('');
        resetEditor(created.id, true);
        requestAnimationFrame(() =>
          document.querySelector<HTMLTextAreaElement>('#note-title')?.select()
        );
      })
    );
  }

  function saveNote() {
    if (!editable || !title.trim() || !dirty) return;
    request(
      'update',
      { title: title.trim(), content, ...(protectedNote && { passcode: unlocked!.passcode }) },
      () => {
        if (protectedNote && unlocked) setUnlocked({ ...unlocked, content });
        // Keep any edits made while the save request was in flight.
        setDraft(current => (current === draft ? {} : current));
      }
    );
  }

  function lockNote(passcode: string) {
    request('lock', { passcode, content }, () => {
      setUnlocked({ id: note.id, passcode, content });
      setLockOpen(false);
    });
  }

  function removeLock() {
    openConfirmModal({
      type: 'danger',
      title: 'Remove lock?',
      content:
        'Anyone with access to project notes will be able to read this note without a passcode.',
      confirmLabel: 'Remove lock',
      onConfirm: () =>
        request('remove-lock', { passcode: unlocked!.passcode, content }, () => setUnlocked(null)),
    });
  }

  function deleteNote() {
    openConfirmModal({
      type: 'danger',
      title: 'Delete note?',
      content: `“${note.title}” will be permanently deleted. This action cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => request('destroy', {}, updated => resetEditor(updated[0]?.id, false)),
    });
  }

  const newNoteButton = can('create note') && (
    <Button
      leftSection={<IconPlus size={17} />}
      onClick={createNote}
      loading={action === 'store'}
      disabled={busy}
    >
      New note
    </Button>
  );
  const showLockActions = editable && protectedNote;
  return (
    <div
      className={classes.page}
      ref={ref}
    >
      <div className={classes.heading}>
        <div>
          {can('view tasks') ? (
            <Link
              href={route('projects.tasks', project.id)}
              className={classes.project}
              title='Back to tasks'
            >
              <IconArrowLeft size={16} />
              <span>{project.name}</span>
            </Link>
          ) : (
            <Text
              size='sm'
              c='dimmed'
            >
              {project.name}
            </Text>
          )}
          <Title order={1}>Project notes</Title>
        </div>
        {notes.length > 0 && newNoteButton}
      </div>

      {!notes.length ? (
        <div className={classes.empty}>
          <ThemeIcon
            size={52}
            radius='lg'
            variant='light'
          >
            <IconNotes size={26} />
          </ThemeIcon>
          <Title
            order={2}
            mt='md'
          >
            No notes yet
          </Title>
          <Text
            size='sm'
            c='dimmed'
            mt={5}
            mb='lg'
          >
            Keep meeting notes, decisions and ideas for {project.name} here.
          </Text>
          {newNoteButton}
          {error && (
            <Text
              c='var(--danger)'
              role='alert'
            >
              {error}
            </Text>
          )}
        </div>
      ) : (
        <div
          className={classes.workspace}
          data-detail={detailOpen && !deleting}
        >
          <NoteList
            notes={notes}
            selectedId={compact || deleting ? null : note.id}
            onSelect={selectNote}
            busy={busy}
            search={search}
            setSearch={setSearch}
          />
          {!deleting && (!compact || detailOpen) && (
            <section
              className={classes.document}
              aria-label='Note'
              onFocus={() => setDetailOpen(true)}
              onKeyDown={event => {
                if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
                  event.preventDefault();
                  saveNote();
                }
              }}
            >
              <div className={classes.documentHeader}>
                <div className={classes.actions}>
                  <Button
                    variant='subtle'
                    size='compact-sm'
                    leftSection={<IconChevronLeft size={16} />}
                    className={classes.back}
                    disabled={busy}
                    onClick={() => confirmDiscard(() => resetEditor(note.id, false))}
                  >
                    All notes
                  </Button>
                  <div className={classes.tools}>
                    {editable && (
                      <Button
                        size='compact-md'
                        onClick={saveNote}
                        disabled={!dirty || !title.trim() || busy}
                        loading={action === 'update'}
                      >
                        Save
                      </Button>
                    )}
                    {(canDelete || editable || (!locked && protectedNote)) && (
                      <Menu
                        position='bottom-end'
                        shadow='md'
                        width={185}
                      >
                        <Menu.Target>
                          <ActionIcon
                            aria-label='Note actions'
                            size='lg'
                            variant='subtle'
                            color='gray'
                            c='var(--secondary)'
                            disabled={busy}
                          >
                            <IconDots size={20} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          {editable && !protectedNote && (
                            <Menu.Item
                              leftSection={<IconLock size={17} />}
                              onClick={() => {
                                setError(null);
                                setLockOpen(true);
                              }}
                            >
                              Lock note
                            </Menu.Item>
                          )}
                          {protectedNote && !locked && (
                            <Menu.Item
                              leftSection={<IconLock size={17} />}
                              onClick={() => confirmDiscard(() => resetEditor(note.id, true))}
                            >
                              Lock now
                            </Menu.Item>
                          )}
                          {showLockActions && (
                            <Menu.Item
                              leftSection={<IconLockOff size={17} />}
                              onClick={removeLock}
                            >
                              Remove lock
                            </Menu.Item>
                          )}
                          {canDelete && (
                            <Menu.Item
                              color='red'
                              leftSection={<IconTrash size={17} />}
                              onClick={deleteNote}
                            >
                              Delete note
                            </Menu.Item>
                          )}
                        </Menu.Dropdown>
                      </Menu>
                    )}
                  </div>
                </div>
                <div className={classes.titleBlock}>
                  {editable ? (
                    <Textarea
                      id='note-title'
                      aria-label='Note title'
                      autosize
                      maxRows={3}
                      maxLength={255}
                      placeholder='Note title'
                      value={title}
                      error={!title.trim() && 'Title is required'}
                      onChange={event => setDraft({ ...draft, title: event.currentTarget.value })}
                    />
                  ) : (
                    <Title order={2}>{title}</Title>
                  )}
                  <div
                    className={classes.meta}
                    aria-live='polite'
                  >
                    {dirty ? (
                      <span className={classes.unsaved}>Unsaved changes</span>
                    ) : (
                      <>
                        <IconClock size={15} />
                        <time
                          dateTime={note.updated_at}
                          title={dateTime(note.updated_at)}
                        >
                          Edited {diffForHumans(note.updated_at)}
                        </time>
                      </>
                    )}
                    {protectedNote && !locked && (
                      <span className={classes.protected}>
                        <IconLock size={14} />
                        Protected
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {error && !lockOpen && (
                <Text
                  role='alert'
                  c='var(--danger)'
                  size='sm'
                  px='lg'
                  pb='sm'
                >
                  {error}
                </Text>
              )}
              {locked ? (
                <LockedNote
                  key={note.id}
                  noteId={note.id}
                  projectId={project.id}
                  onUnlock={setUnlocked}
                />
              ) : (
                <div className={classes.editor}>
                  <RichTextEditor
                    key={note.id}
                    content={content}
                    onChange={value => setDraft(current => ({ ...current, content: value }))}
                    placeholder='Start writing your note…'
                    height={0}
                    fill
                    readOnly={!editable}
                  />
                </div>
              )}
            </section>
          )}
        </div>
      )}
      <LockModal
        opened={lockOpen}
        onClose={() => {
          setLockOpen(false);
          setError(null);
        }}
        onLock={lockNote}
        busy={busy}
        error={error}
      />
    </div>
  );
}

NotesIndex.layout = (page: React.ReactNode) => <Layout title='Notes'>{page}</Layout>;
export default NotesIndex;
