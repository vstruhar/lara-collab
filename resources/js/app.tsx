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
  radius: { xs: '0.3rem', sm: '0.625rem', md: '0.875rem', lg: '1.125rem', xl: '2rem' },
  fontFamily: '-apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  headings: {
    sizes: {
      h1: { fontSize: '1.75rem', lineHeight: '1.2' },
      h2: { fontSize: '1.25rem' },
      h3: { fontSize: '1.0625rem' },
    },
  },
  respectReducedMotion: true,
  components: {
    Modal: {
      defaultProps: {
        radius: 'lg',
        overlayProps: { backgroundOpacity: 0.38, blur: 4 },
        transitionProps: {
          transition: {
            in: { opacity: 1, transform: 'none' },
            out: { opacity: 0, transform: 'translateY(6px)' },
            transitionProperty: 'opacity, transform',
          },
          duration: 240,
          exitDuration: 180,
          timingFunction: 'cubic-bezier(0.25, 0.1, 0.35, 1)',
        },
      },
    },
    Drawer: {
      defaultProps: {
        overlayProps: { backgroundOpacity: 0.36, blur: 3 },
        transitionProps: { duration: 240, timingFunction: 'cubic-bezier(0.2, 0.8, 0.25, 1)' },
      },
    },
  },
  primaryColor: 'blue',
  primaryShade: { light: 6, dark: 6 },
  colors: {
    blue: [
      '#e9f2ff',
      '#d5e6ff',
      '#afcfff',
      '#88baff',
      '#5a9fff',
      '#337ff7',
      '#1667df',
      '#0b58c9',
      '#104aa4',
      '#133d81',
    ],
    dark: [
      '#f1f4f9',
      '#c7cdd8',
      '#a2abba',
      '#808999',
      '#3b424f',
      '#2c323e',
      '#202531',
      '#181d27',
      '#131720',
      '#0d1017',
    ],
  },
});

const appName = window.document.getElementsByTagName('title')[0]?.innerText || 'Laravel';

createInertiaApp({
  title: title => `${title} - ${appName}`,
  resolve: name =>
    resolvePageComponent(
      `./pages/${name}.tsx`,
      import.meta.glob<React.ComponentType>(
        [
          './pages/**/*.tsx',
          '!./pages/**/{Cards,Drawers,Index}/**/*.tsx',
          '!./pages/**/TableRow.tsx',
        ],
        { import: 'default' }
      )
    ),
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
