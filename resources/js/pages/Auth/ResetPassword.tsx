import GuestLayout from '@/layouts/GuestLayout';
import { Button, PasswordInput, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@inertiajs/react';
import { useEffect } from 'react';

const ResetPassword = ({ token }: { token: string }) => {
  const form = useForm('post', route('auth.newPassword.save'), {
    token,
    email: '',
    password: '',
    password_confirmation: '',
  });

  useEffect(() => {
    return () => {
      form.reset('password', 'password_confirmation');
    };
  }, []);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();
    form.submit({ preserveScroll: true });
  };

  return (
    <>
      <Title>Reset password</Title>
      <Text
        c='dimmed'
        mt={8}
      >
        Enter your email and new password
      </Text>

      <div style={{ marginTop: 30 }}>
        <form onSubmit={submit}>
          <TextInput
            label='Email'
            type='email'
            autoComplete='email'
            placeholder='you@company.com'
            required
            onChange={e => form.setData('email', e.target.value)}
            error={form.errors.email}
          />
          <PasswordInput
            label='Password'
            placeholder='New password'
            required
            mt='md'
            value={form.data.password}
            onChange={e => form.setData('password', e.target.value)}
            error={form.errors.password}
          />
          <PasswordInput
            label='Confirm Password'
            placeholder='Repeat new password'
            required
            mt='md'
            value={form.data.password_confirmation}
            onChange={e => form.setData('password_confirmation', e.target.value)}
            error={form.errors.password_confirmation}
          />
          <Button
            type='submit'
            fullWidth
            mt='xl'
            loading={form.processing}
          >
            Reset password
          </Button>
        </form>
      </div>
    </>
  );
};

ResetPassword.layout = (page: React.ReactNode) => (
  <GuestLayout title='Reset password'>{page}</GuestLayout>
);

export default ResetPassword;
