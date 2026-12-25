import GuestLayout from '@/layouts/GuestLayout';
import { Link } from '@inertiajs/react';
import {
  Alert,
  Anchor,
  Box,
  Button,
  Center,
  Group,
  Text,
  TextInput,
  Title,
  rem,
} from '@mantine/core';
import { IconArrowLeft, IconInfoCircle } from '@tabler/icons-react';
import { useForm } from '@inertiajs/react';
import classes from './css/ForgotPassword.module.css';

const ForgotPassword = ({ status }: { status?: string }) => {
  const form = useForm('post', route('auth.forgotPassword.sendLink'), {
    email: '',
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();

    form.submit({ preserveScroll: true });
  };

  return (
    <>
      <Title>Forgot your password?</Title>
      <Text
        c='dimmed'
        mt={8}
      >
        Enter your email to get a reset link
      </Text>

      <div style={{ marginTop: 30 }}>
        {status && (
          <Alert
            radius='md'
            title={status}
            icon={<IconInfoCircle />}
            mb={10}
          >
            Follow the instructions in the email to set a new password.
          </Alert>
        )}

        <form onSubmit={submit}>
          <TextInput
            label='Email'
            type='email'
            autoComplete='email'
            placeholder='you@company.com'
            required
            onChange={e => form.setData('email', e.target.value)}
            onBlur={() => form.validate('email')}
            error={form.errors.email}
          />
          <Group
            justify='space-between'
            mt='lg'
            className={classes.controls}
          >
            <Anchor
              c='dimmed'
              size='sm'
              className={classes.control}
              component={Link}
              href={route('auth.login.form')}
            >
              <Center inline>
                <IconArrowLeft
                  style={{ width: rem(12), height: rem(12) }}
                  stroke={1.5}
                />
                <Box ml={5}>Back to sign in</Box>
              </Center>
            </Anchor>
            <Button
              type='submit'
              className={classes.control}
              loading={form.processing}
            >
              Send reset link
            </Button>
          </Group>
        </form>
      </div>
    </>
  );
};

ForgotPassword.layout = (page: React.ReactNode) => (
  <GuestLayout title='Forgot Password'>{page}</GuestLayout>
);

export default ForgotPassword;
