import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/dropzone/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/tiptap/styles.css';
import 'nprogress/nprogress.css';
import '../css/app.css';
import './bootstrap';

import { createInertiaApp } from '@inertiajs/react';
import { MantineProvider, createTheme, v8CssVariablesResolver } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const theme = createTheme({
  defaultRadius: 'sm',
  radius: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '32px' },
  fontFamily: 'Figtree, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  headings: {
    sizes: {
      h1: { fontSize: '1.75rem' },
      h2: { fontSize: '1.25rem' },
      h3: { fontSize: '1.0625rem' },
    },
  },
  respectReducedMotion: true,
  primaryColor: 'blue',
  primaryShade: { light: 6, dark: 6 },
  colors: {
    blue: [
      '#edf3ff',
      '#dbe7ff',
      '#b7ceff',
      '#92b1ff',
      '#6e97fa',
      '#4c7df4',
      '#3165e5',
      '#2454cd',
      '#2146aa',
      '#1d3c85',
    ],
    dark: [
      '#e6ecf7',
      '#c2cada',
      '#a1adc3',
      '#79859e',
      '#354056',
      '#283247',
      '#1c2536',
      '#161e2e',
      '#111827',
      '#0c1321',
    ],
  },
});

const appName = window.document.getElementsByTagName('title')[0]?.innerText || 'Laravel';

createInertiaApp({
  title: title => `${title} - ${appName}`,
  resolve: name =>
    resolvePageComponent(`./pages/${name}.jsx`, import.meta.glob('./pages/**/*.jsx')),
  setup({ el, App, props }) {
    const root = createRoot(el);

    root.render(
      <MantineProvider
        theme={theme}
        cssVariablesResolver={v8CssVariablesResolver}
        defaultColorScheme='auto'
      >
        <Notifications />
        <ModalsProvider>
          <App {...props} />
        </ModalsProvider>
      </MantineProvider>
    );
  },
  progress: false,
});
