import Card from '@/components/Card';
import { dateTime, diffForHumans } from '@/utils/datetime';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import { getInitials } from '@/utils/user';
import { Link } from '@inertiajs/react';
import { Avatar, Group, Text, Title } from '@mantine/core';
import { IconMessages } from '@tabler/icons-react';
import classes from '../css/Index.module.css';

export default function RecentComments({ comments }) {
  return (
    <Card>
      <div className={classes.heading}>
        <Title order={2}>Recent comments</Title>
      </div>
      <div className={classes.scroll}>
        {comments.length ? (
          comments.map(comment => (
            <article
              key={comment.id}
              className={classes.row}
            >
              <Avatar
                src={comment.user.avatar}
                color='blue'
                radius='xl'
              >
                {getInitials(comment.user.name)}
              </Avatar>
              <div className={classes.details}>
                <Group
                  justify='space-between'
                  gap={6}
                >
                  <Text
                    size='sm'
                    fw={600}
                  >
                    {comment.user.name}
                  </Text>
                  <time
                    className={classes.time}
                    title={dateTime(comment.created_at)}
                  >
                    {diffForHumans(comment.created_at)}
                  </time>
                </Group>
                <Link
                  className={classes.subject}
                  href={route('projects.tasks.open', [comment.task.project_id, comment.task_id])}
                >
                  {comment.task.project.name} · {comment.task.name}
                </Link>
                <div
                  className={classes.comment}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(comment.content) }}
                />
              </div>
            </article>
          ))
        ) : (
          <div className={classes.empty}>
            <IconMessages
              size={36}
              stroke={1.5}
            />
            <Text size='sm'>No comments on your tasks yet</Text>
          </div>
        )}
      </div>
    </Card>
  );
}
