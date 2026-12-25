import type { InboxItem } from '@/types';
import { usePage } from '@inertiajs/react';
import { showNotification } from '@mantine/notifications';
import axios from 'axios';
import { create } from 'zustand';

const initialState = { incoming: [], readIds: [], pending: [], markingAll: false };

// Keep session changes separate from Inertia's snapshots, including cached back navigation.
type NotificationStore = {
  incoming: InboxItem[];
  readIds: string[];
  pending: string[];
  markingAll: boolean;
  reset(): void;
  addNotification(item: Omit<InboxItem, 'created_at'>): void;
  markRead(ids: string[], all?: boolean): Promise<void>;
};
const useNotificationsStore = create<NotificationStore>((set, get) => ({
  ...initialState,
  reset: () => set(initialState),
  addNotification: item => {
    if (get().incoming.some(entry => entry.id === item.id)) return;
    set(state => ({
      incoming: [{ ...item, created_at: new Date().toISOString() }, ...state.incoming],
    }));
  },
  markRead: async (ids, all = false) => {
    const { pending, markingAll } = get();
    if (!ids.length || markingAll || (all ? pending.length : pending.includes(ids[0]))) return;

    set(state => ({ pending: [...state.pending, ...ids], markingAll: all }));
    try {
      await axios.put(all ? route('notifications.read.all') : route('notifications.read', ids[0]));
      set(state => ({ readIds: [...state.readIds, ...ids] }));
    } catch {
      showNotification({
        color: 'red',
        message: 'Could not update notifications. Please try again.',
      });
    } finally {
      set(state => ({
        pending: state.pending.filter(id => !ids.includes(id)),
        markingAll: false,
      }));
    }
  },
}));

export function useInbox() {
  const inbox = usePage().props.inbox!;
  const { incoming, readIds, pending, markingAll, markRead } = useNotificationsStore();
  const known = new Set(inbox.items.map(item => item.id));
  // An older broadcast may already have dropped out of the six-item preview.
  const newest = Date.parse(inbox.items[0]?.created_at) || 0;
  const arrivals = incoming.filter(
    item => !known.has(item.id) && Date.parse(item.created_at) >= newest
  );
  const unread = new Set([...inbox.unreadIds, ...arrivals.map(item => item.id)]);
  for (const id of [...readIds, ...pending]) unread.delete(id);

  return {
    items: [...arrivals, ...inbox.items].map(item => ({
      ...item,
      unread: unread.has(item.id),
      pending: !markingAll && pending.includes(item.id),
      markingAll,
    })),
    unreadCount: unread.size,
    markingAll,
    busy: pending.length > 0,
    markAsRead: (id: string) => markRead([id]),
    markAllAsRead: () => markRead([...unread], true),
  };
}

export default useNotificationsStore;
