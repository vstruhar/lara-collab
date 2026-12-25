import { usePage } from '@inertiajs/react';

export default function useAuthorization() {
  const { auth } = usePage().props;

  const can = (permission: string) => {
    return auth.user?.permissions.includes(permission) ?? false;
  };

  const isAdmin = () => {
    return auth.user?.roles.includes('admin') ?? false;
  };

  return { can, isAdmin };
}
