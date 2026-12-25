import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { act, enter, mount, router } from './dom.ts';
import { load } from './vite.ts';

const { default: Login } = await load('pages/Auth/Login.tsx');
const { default: ForgotPassword } = await load('pages/Auth/ForgotPassword.tsx');
const { default: ResetPassword } = await load('pages/Auth/ResetPassword.tsx');
const { default: ErrorPage } = await load('pages/Error.tsx');
const email = 'member@example.test';

beforeEach(() => {
  Object.assign(globalThis, {
    route: (name?: string) => (name ? '/' + name : { params: { email } }),
  });
});

test('login prefills the invited address, focuses password and submits the remember choice', t => {
  const post = t.mock.method(router, 'post', () => {});
  mount(t, Login, { notify: 'password-reset' });
  assert.match(
    document.querySelector<HTMLElement>('[role="alert"]')!.textContent,
    /Password was reset/
  );
  assert.equal(document.querySelector<HTMLInputElement>('[type="email"]')!.value, email);
  const password = document.querySelector<HTMLInputElement>('[type="password"]')!;
  assert.equal(document.activeElement, password);
  enter(password, 'example-secret');
  act(() => document.querySelector<HTMLInputElement>('[type="checkbox"]')!.click());
  act(() => document.querySelector<HTMLElement>('[type="submit"]')!.click());
  assert.deepEqual(post.mock.calls[0].arguments.slice(0, 2), [
    '/auth.login.attempt',
    { email, password: 'example-secret', remember: true },
  ]);
});

test('Google login failure explains the fallback and back navigation clears the busy state', t => {
  mount(t, Login, { notify: 'social-login-failed' });
  assert.match(
    document.querySelector<HTMLElement>('[role="alert"]')!.textContent,
    /email and password/
  );
  const google = document.querySelector<HTMLElement>('a[href="/auth.login.social.google"]')!;
  google.addEventListener('click', event => event.preventDefault());
  act(() => google.click());
  assert.ok(google.hasAttribute('data-loading'));
  act(() => {
    window.dispatchEvent(new window.Event('pageshow'));
  });
  assert.equal(google.hasAttribute('data-loading'), false);
});

test('forgot password shows confirmation and provides a route back to sign in', t => {
  mount(t, ForgotPassword, { status: 'Reset link sent' });
  assert.match(
    document.querySelector<HTMLElement>('[role="alert"]')!.textContent,
    /Reset link sent/
  );
  assert.ok(document.querySelector<HTMLElement>('a[href="/auth.login.form"]')!);
  assert.equal(document.querySelector<HTMLInputElement>('input[type="email"]')!.required, true);
});

test('reset sends the original token with the new password and confirmation', t => {
  const post = t.mock.method(router, 'post', () => {});
  mount(t, ResetPassword, { token: 'reset-token' });
  enter(document.querySelector<HTMLInputElement>('[type="email"]')!, email);
  for (const input of document.querySelectorAll('[type="password"]')) enter(input, 'new-password');
  act(() => document.querySelector<HTMLElement>('[type="submit"]')!.click());
  assert.deepEqual(post.mock.calls[0].arguments.slice(0, 2), [
    '/auth.newPassword.save',
    {
      token: 'reset-token',
      email,
      password: 'new-password',
      password_confirmation: 'new-password',
    },
  ]);
});

for (const [status, title, target] of [
  [401, 'Sign-in required', '/auth.login.form'],
  [403, 'Access denied', '/dashboard'],
  [404, 'Page not found', '/dashboard'],
  [503, 'Service unavailable', null],
  [599, 'Something went wrong', '/dashboard'],
] as const) {
  test('error ' + status + ' offers the permitted recovery action', t => {
    mount(t, ErrorPage, { status, canRetry: target === null });
    assert.equal(document.querySelector<HTMLElement>('h1')!.textContent, title);
    assert.ok(document.querySelector('[role="img"][aria-label="Error ' + status + '"]'));
    if (target)
      assert.equal(document.querySelector<HTMLElement>('main a')!.getAttribute('href'), target);
    else assert.match(document.querySelector<HTMLElement>('main')!.textContent, /Try again/);
  });
}
