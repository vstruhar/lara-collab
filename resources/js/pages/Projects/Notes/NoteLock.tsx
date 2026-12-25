import { Button, Group, Modal, PasswordInput, Stack, Text, Title } from '@mantine/core';
import { IconLock, IconLockOpen, IconSparkle } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import classes from './css/Index.module.css';
import modal from '@/components/css/FormModal.module.css';

export type Unlocked = { id: number; passcode: string; content: string };

export function LockedNote({
  projectId,
  noteId,
  onUnlock,
}: {
  projectId: number;
  noteId: number;
  onUnlock: (note: Unlocked) => void;
}) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (passcode.length < 4) {
      setError('Enter a passcode of at least 4 characters.');
      return;
    }
    setBusy(true);
    try {
      request.current = new AbortController();
      const { data } = await axios.post<{ content: string | null }>(
        route('projects.notes.unlock', [projectId, noteId]),
        { passcode },
        { signal: request.current.signal }
      );
      if (typeof data.content !== 'string' && data.content !== null) throw new Error();
      onUnlock({ id: noteId, passcode, content: data.content ?? '' });
    } catch (e) {
      if (axios.isCancel(e)) return;
      setError(
        axios.isAxiosError(e) && e.response?.status === 422
          ? 'Incorrect passcode'
          : 'Could not unlock this note. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={classes.locked}>
      <form
        onSubmit={unlock}
        className={classes.unlockForm}
      >
        <div
          className={classes.art}
          aria-hidden
        >
          <div className={classes.sheet}>
            <span />
            <span />
            <span />
          </div>
          <div className={classes.padlock}>
            <i />
          </div>
          <IconSparkle size={20} />
          <IconSparkle size={13} />
        </div>
        <Title order={2}>This note is locked</Title>
        <Text
          size='sm'
          c='dimmed'
          mt={6}
          mb='lg'
        >
          Enter the passcode to view its contents.
        </Text>
        <PasswordInput
          placeholder='Passcode'
          aria-label='Passcode'
          autoComplete='off'
          value={passcode}
          leftSection={<IconLock size={17} />}
          disabled={busy}
          error={error}
          onChange={event => {
            setPasscode(event.target.value);
            setError(null);
          }}
        />
        <Button
          type='submit'
          fullWidth
          mt='sm'
          leftSection={<IconLockOpen size={17} />}
          loading={busy}
        >
          Unlock note
        </Button>
      </form>
    </div>
  );
}

export function LockModal({
  opened,
  onClose,
  onLock,
  busy,
  error,
}: {
  opened: boolean;
  onClose: () => void;
  onLock: (passcode: string) => void;
  busy: boolean;
  error: string | null;
}) {
  const [passcode, setPasscode] = useState('');
  const [confirm, setConfirm] = useState('');
  const valid = passcode.length >= 4 && passcode === confirm;
  return (
    <Modal
      opened={opened}
      onExitTransitionEnd={() => {
        setPasscode('');
        setConfirm('');
      }}
      onClose={() => {
        if (!busy) onClose();
      }}
      centered
      radius='lg'
      classNames={modal}
      title={
        <>
          <IconLock size={20} />
          Lock note
        </>
      }
    >
      <form
        onSubmit={event => {
          event.preventDefault();
          if (valid && !busy) onLock(passcode);
        }}
      >
        <Stack>
          <Text
            size='sm'
            c='var(--secondary)'
          >
            The title stays visible. You’ll need this passcode to read the note. If you forget it,
            the contents can’t be recovered.
          </Text>
          <PasswordInput
            data-autofocus
            label='Passcode'
            placeholder='At least 4 characters'
            autoComplete='new-password'
            value={passcode}
            onChange={event => setPasscode(event.target.value)}
            disabled={busy}
          />
          <PasswordInput
            label='Confirm passcode'
            placeholder='Repeat passcode'
            autoComplete='new-password'
            value={confirm}
            onChange={event => setConfirm(event.target.value)}
            disabled={busy}
            error={confirm && passcode !== confirm ? 'Passcodes do not match' : error}
          />
        </Stack>
        <Group
          justify='flex-end'
          className={modal.footer}
        >
          <Button
            variant='default'
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type='submit'
            loading={busy}
            disabled={!valid}
          >
            Lock note
          </Button>
        </Group>
      </form>
    </Modal>
  );
}
