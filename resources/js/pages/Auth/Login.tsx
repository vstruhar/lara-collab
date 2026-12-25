import GoogleIcon from '@/icons/GoogleIcon';
import GuestLayout from '@/layouts/GuestLayout';
import { Link, useForm } from '@inertiajs/react';
import {
  Anchor,
  Button,
  Checkbox,
  Divider,
  Group,
  PasswordInput,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import LoginNotification from './LoginNotification';

const Login = ({ notify }: { notify?: string }) => {
  const [socialLoginPending, setSocialLoginPending] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const form = useForm('post', route('auth.login.attempt'), {
    email: route().params?.email || '',
    password: '',
    remember: false,
  });

  useEffect(() => {
    if (route().params?.email) passwordRef.current?.focus();
    const resetPending = () => setSocialLoginPending(false);
    window.addEventListener('pageshow', resetPending);
    return () => window.removeEventListener('pageshow', resetPending);
  }, []);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.submit({ preserveScroll: true });
  };

  return (
    <>
      <Title>Welcome back</Title>
      <Text
        c='dimmed'
        mt={8}
      >
        Sign in to your LaraCollab workspace.
      </Text>
      {notify && <LoginNotification notify={notify} />}
      <form onSubmit={submit}>
        <TextInput
          label='Email address'
          placeholder='you@company.com'
          type='email'
          autoComplete='email'
          required
          mt={32}
          value={form.data.email}
          onChange={e => form.setData('email', e.target.value)}
          onBlur={() => form.validate('email')}
          error={form.errors.email}
        />
        <PasswordInput
          ref={passwordRef}
          label='Password'
          placeholder='Enter your password'
          autoComplete='current-password'
          required
          mt='lg'
          value={form.data.password}
          onChange={e => form.setData('password', e.target.value)}
          error={form.errors.password}
        />
        <Group
          justify='space-between'
          gap='xs'
          mt='lg'
        >
          <Checkbox
            label='Remember me'
            checked={form.data.remember}
            onChange={e => form.setData('remember', e.currentTarget.checked)}
          />
          <Anchor
            component={Link}
            href={route('auth.forgotPassword.form')}
            size='sm'
            fw={600}
          >
            Forgot password?
          </Anchor>
        </Group>
        <Button
          type='submit'
          fullWidth
          mt={26}
          loading={form.processing}
          rightSection={<IconArrowRight size={17} />}
        >
          Sign in
        </Button>
      </form>
      <Divider
        label='or'
        my='xl'
      />
      <Button
        leftSection={<GoogleIcon style={{ width: 18, height: 18 }} />}
        variant='default'
        fullWidth
        component='a'
        href={route('auth.login.social.google')}
        loading={socialLoginPending}
        onClick={() => setSocialLoginPending(true)}
      >
        Continue with Google
      </Button>
    </>
  );
};

Login.layout = (page: React.ReactNode) => <GuestLayout title='Sign in'>{page}</GuestLayout>;
export default Login;
