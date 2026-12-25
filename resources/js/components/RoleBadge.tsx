import useRoles from '@/hooks/useRoles';
import { Badge } from '@mantine/core';

export default function RoleBadge({ role }: { role: string }) {
  const { getColor } = useRoles();

  return (
    <Badge
      color={getColor(role)}
      variant='light'
      tt='capitalize'
      size='md'
      fw={600}
      lts={0}
      c='var(--secondary)'
    >
      {role}
    </Badge>
  );
}
