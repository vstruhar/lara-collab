import type { AxiosStatic } from 'axios';
import type { AuthUser, Named, InboxItem, Sort } from './types';
import type Echo from 'laravel-echo';
import type Pusher from 'pusher-js';

declare module '@inertiajs/core' {
  interface InertiaConfig {
    sharedPageProps: {
      auth: { user: AuthUser | null };
      shared: { roles: Named[] };
      inbox: { items: InboxItem[]; unreadIds: string[] } | null;
      flash: {
        type: 'info' | 'success' | 'warning' | 'error';
        title: string;
        message: string;
      } | null;
      version: string;
    };
    flashDataType: { newClientId?: number };
  }
}

declare module 'axios' {
  interface AxiosRequestConfig {
    progress?: boolean;
  }
  interface AxiosStatic {
    pendingRequests: number;
  }
}

declare global {
  var can: (permission: string) => boolean;
  function route(): {
    params: {
      project: string;
      archived?: string;
      sort?: Sort;
      search?: string;
      email?: string;
      role?: string;
      status?: string;
      client?: string;
      company?: string;
    };
    current(pattern: string): boolean;
    current(): string | undefined;
  };
  function route(name: string, params?: string | number | object): string;
  interface Window {
    axios: AxiosStatic;
    Echo: Echo<'pusher'>;
    Pusher: typeof Pusher;
  }
}

declare module 'react' {
  interface CSSProperties {
    '--column-width'?: string | number;
    '--group-color'?: string | number;
    '--label'?: string | number;
    '--label-color'?: string | number;
    '--primary'?: string | number;
    '--rich-text-editor-height'?: string | number;
    '--secondary'?: string | number;
    '--share'?: string | number;
    '--tint'?: string | number;
  }
}
