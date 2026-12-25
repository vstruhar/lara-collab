import type { Named, Person } from '@/types';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import { getInitials } from '@/utils/user';
import { Link, router } from '@inertiajs/react';
import { Avatar, Spoiler } from '@mantine/core';
import { IconMessages } from '@tabler/icons-react';
import { useState } from 'react';
import PreviewList from './PreviewList';
import classes from '../css/Index.module.css';

export type RecentComment = {
  id: number;
  total?: number;
  user: Person | null;
  created_at: string;
  content: string;
  internal: boolean;
  task: Named & { project_id: number; project?: Named };
};
function Comment({ comment }: { comment: RecentComment }) {
  const { user, task, created_at: created } = comment;
  const subject = [task.project?.name, task.name].filter(Boolean).join(' · ');
  return (
    <article className={classes.commentRow}>
      <Avatar
        src={user?.avatar}
        name={user?.name}
        color='initials'
        size={34}
        radius='xl'
      >
        {user && getInitials(user.name)}
      </Avatar>
      <div className={classes.details}>
        <div className={classes.line}>
          <strong>
            {user?.name ?? 'Former user'}
            {comment.internal && ' · Team only'}
          </strong>
          <time
            className={classes.time}
            dateTime={created}
            title={dateTime(created)}
          >
            {diffForHumans(created)}
          </time>
        </div>
        <Spoiler
          className={classes.comment}
          maxHeight={84}
          showLabel='Read more'
          hideLabel='Show less'
        >
          <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(comment.content) }} />
        </Spoiler>
        {can('view tasks') ? (
          <Link
            className={classes.subject}
            href={route('projects.tasks.open', [task.project_id, task.id])}
          >
            {subject}
          </Link>
        ) : (
          <span className={classes.subject}>{subject}</span>
        )}
      </div>
    </article>
  );
}

export default function RecentComments({ comments }: { comments: RecentComment[] }) {
  const [loading, setLoading] = useState(false);

  return comments.length ? (
    <PreviewList
      items={comments}
      limit={3}
      label='comments'
      total={comments[0].total}
      loading={loading}
      loadMore={show => {
        setLoading(true);
        router.reload({
          only: ['recentComments'],
          data: { comments: 'all' },
          replace: true,
          onSuccess: show,
          onFinish: () => setLoading(false),
        });
      }}
    >
      {comment => (
        <Comment
          key={comment.id}
          comment={comment}
        />
      )}
    </PreviewList>
  ) : (
    <div className={classes.empty}>
      <IconMessages aria-hidden />
      No comments on your tasks yet
    </div>
  );
}
