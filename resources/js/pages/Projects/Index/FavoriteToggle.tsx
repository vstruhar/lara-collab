import type { ProjectSummary } from '@/types';
import { ActionIcon } from '@mantine/core';
import { IconStar, IconStarFilled } from '@tabler/icons-react';
import { useForm } from '@inertiajs/react';

export default function ToggleFavorite({ item }: { item: ProjectSummary }) {
  const favorite = useForm('put', route('projects.favorite.toggle', item.id), {});
  const Star = item.favorite ? IconStarFilled : IconStar;
  return (
    <ActionIcon
      aria-label={`Favorite ${item.name}`}
      aria-pressed={Boolean(item.favorite)}
      size={34}
      onClick={() => favorite.submit({ preserveScroll: true })}
      loading={favorite.processing}
      variant='subtle'
      color={item.favorite ? 'yellow' : 'gray'}
    >
      <Star
        size={18}
        stroke={2}
      />
    </ActionIcon>
  );
}
