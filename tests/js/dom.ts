import type { TestContext } from 'node:test';
import { after, afterEach } from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement as h } from 'react';

const dom = new JSDOM('<!doctype html><div id="root"></div>', {
  url: 'https://workspace.test/',
  pretendToBeVisual: true,
});
const { window } = dom;
Object.assign(globalThis, {
  window,
  document: window.document,
  location: window.location,
  HTMLElement: window.HTMLElement,
  Element: window.Element,
  Node: window.Node,
  CustomEvent: window.CustomEvent,
  requestAnimationFrame: window.requestAnimationFrame,
  cancelAnimationFrame: window.cancelAnimationFrame,
  IS_REACT_ACT_ENVIRONMENT: true,
});
window.performance.getEntriesByType = () => [];
window.matchMedia = media =>
  Object.assign(new window.EventTarget(), {
    matches: false,
    media,
    onchange: null,
    addListener() {},
    removeListener() {},
  });

const { createRoot } = await import('react-dom/client');
const { MantineProvider } = await import('@mantine/core');
const { App, router } = await import('@inertiajs/react');

let root: import('react-dom/client').Root | null;
export function mount(
  t: TestContext,
  Component: React.ComponentType,
  props: Record<string, unknown> = {}
) {
  // Keep Inertia's page context without starting browser navigation.
  t.mock.method(router, 'init', () => {});
  const mounted = createRoot(document.getElementById('root')!);
  root = mounted;
  const initialPage = {
    component: 'Test',
    version: null,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
    props: { errors: {}, ...props },
    url: location.pathname + location.search,
  };
  act(() =>
    mounted.render(
      h(MantineProvider, { env: 'test' }, h(App, { initialPage, initialComponent: Component }))
    )
  );
}

export function enter(input: Element | null, value: string) {
  if (!input) throw new Error('Missing input');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

afterEach(() => {
  if (root) act(() => root?.unmount());
  root = null;
  window.history.replaceState({}, '', '/');
  Reflect.deleteProperty(globalThis, 'route');
  Reflect.deleteProperty(globalThis, 'can');
});
after(() => window.close());
export { act, h, router };
