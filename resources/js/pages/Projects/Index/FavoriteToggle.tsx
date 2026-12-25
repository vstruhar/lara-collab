import type { ProjectSummary } from '@/types';
import { ActionIcon } from '@mantine/core';
import { IconStar, IconStarFilled } from '@tabler/icons-react';
import { mutationOptions } from '@/utils/mutation';
import { router } from '@inertiajs/react';
import { useState } from 'react';

export default function ToggleFavorite({ item }: { item: ProjectSummary }) {
  const [saving, setSaving] = useState(false);
  function toggle() {
    setSaving(true);
    router
      .optimistic<{ items: ProjectSummary[] }>(({ items }) => ({
        items: items.map(project =>
          project.id === item.id ? { ...project, favorite: !item.favorite } : project
        ),
      }))
      .put(
        route('projects.favorite.toggle', item.id),
        {},
        {
          ...mutationOptions('update favorite'),
          onFinish: () => setSaving(false),
        }
      );
  }
  const Star = item.favorite ? IconStarFilled : IconStar;
  return (
    <ActionIcon
      aria-label={`Favorite ${item.name}`}
      aria-pressed={Boolean(item.favorite)}
      size={34}
      onClick={toggle}
      disabled={saving}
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
