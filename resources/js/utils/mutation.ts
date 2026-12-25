import type { Errors } from '@inertiajs/core';
import { showNotification } from '@mantine/notifications';

export function mutationFailed(action: string, message?: string) {
  showNotification({ color: 'red', message: message || `Could not ${action}. Please try again.` });
}

export function mutationOptions(action: string) {
  function failed() {
    mutationFailed(action);
    return false;
  }

  return {
    preserveScroll: true,
    onError: (errors: Errors) => mutationFailed(action, Object.values(errors)[0]),
    onHttpException: failed,
    onNetworkError: failed,
    onCancel: () => mutationFailed(action),
  };
}
