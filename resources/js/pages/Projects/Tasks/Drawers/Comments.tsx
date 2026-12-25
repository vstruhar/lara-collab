import type { Task } from '@/types';
import type { EditorHandle } from '@/components/RichTextEditor';
import useTasksStore from '@/hooks/store/useTasksStore';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { hasRoles } from '@/utils/user';
import { usePage } from '@inertiajs/react';
import { IconLock } from '@tabler/icons-react';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import {
  Avatar,
  Box,
  Button,
  Center,
  Badge,
  Switch,
  Group,
  Loader,
  Skeleton,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import classes from './css/Comments.module.css';

const RichTextEditor = lazy(() => import('@/components/RichTextEditor'));

export default function Comments({ task }: { task: Task }) {
  const { comments, fetchComments, saveComment } = useTasksStore();
  const client = hasRoles(usePage().props.auth.user, ['client']);
  const [internal, setInternal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const selectedId = Number(new URLSearchParams(location.search).get('comment'));
  const selected = useRef<HTMLDivElement>(null);
  const editorRef = useRef<EditorHandle>(null);

  useEffect(() => {
    fetchComments(task, () => setLoading(false));
  }, []);

  useEffect(() => {
    if (!loading) selected.current?.scrollIntoView({ block: 'center' });
  }, [loading, selectedId]);

  return (
    <Box>
      <Title
        order={3}
        mb='sm'
      >
        Discussion
        {!loading && (
          <Text
            c='dimmed'
            fw={500}
            span
            ml={6}
            size='sm'
          >
            ({comments.length})
          </Text>
        )}
      </Title>
      <Suspense
        fallback={
          <Skeleton
            height={150}
            aria-label='Loading comment editor'
          />
        }
      >
        <RichTextEditor
          ref={editorRef}
          placeholder='Write a comment'
          height={100}
          content={comment}
          onChange={content => setComment(content)}
        />
      </Suspense>
      <Group
        justify='flex-end'
        mt='md'
      >
        {!client && (
          <Switch
            mr='auto'
            label='Team only'
            description={internal ? 'Hidden from clients' : undefined}
            checked={internal}
            disabled={saving}
            onChange={event => setInternal(event.currentTarget.checked)}
          />
        )}
        <Button
          loading={saving}
          leftSection={
            internal && (
              <IconLock
                size={16}
                aria-hidden
              />
            )
          }
          disabled={comment.length <= 7}
          onClick={async () => {
            setSaving(true);
            await saveComment(
              task,
              comment,
              () => {
                setComment('');
                editorRef.current?.setContent('');
              },
              internal
            );
            setSaving(false);
          }}
        >
          {internal ? 'Add internal comment' : 'Add comment'}
        </Button>
      </Group>

      {loading ? (
        <Center mih={100}>
          <Loader color='blue' />
        </Center>
      ) : (
        <Stack
          gap={30}
          mt='md'
        >
          {comments.map(comment => (
            <div
              key={comment.id}
              ref={comment.id === selectedId ? selected : null}
              className={comment.id === selectedId ? classes.selected : undefined}
            >
              <Group justify='space-between'>
                <Group>
                  <Avatar
                    src={comment.user.avatar}
                    radius='xl'
                    color='blue'
                  />
                  <div>
                    <Text
                      size='sm'
                      c='blue'
                      fw={500}
                    >
                      {comment.user.name}
                    </Text>
                    <Text
                      size='xs'
                      c='dimmed'
                    >
                      {comment.user.job_title}
                    </Text>
                  </div>
                </Group>
                {comment.internal && (
                  <Badge
                    variant='light'
                    color='gray'
                    tt='none'
                    leftSection={
                      <IconLock
                        size={13}
                        aria-hidden
                      />
                    }
                  >
                    Team only
                  </Badge>
                )}
                <Tooltip
                  label={dateTime(comment.created_at)}
                  openDelay={250}
                  withArrow
                >
                  <Text
                    size='xs'
                    c='dimmed'
                  >
                    {diffForHumans(comment.created_at)}
                  </Text>
                </Tooltip>
              </Group>
              <Text
                pl={54}
                pt={6}
                size='sm'
                className={classes.comment}
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(comment.content) }}
              ></Text>
            </div>
          ))}
        </Stack>
      )}
    </Box>
  );
}
