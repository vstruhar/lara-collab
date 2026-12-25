import type { User } from '@/types';
import type { InertiaForm } from '@inertiajs/react';
import Card from '@/components/Card';
import FormSection from '@/components/FormSection';
import RoleBadge from '@/components/RoleBadge';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { getInitials } from '@/utils/user';
import { usePage } from '@inertiajs/react';
import {
  Anchor,
  Avatar,
  Button,
  FileButton,
  Group,
  PasswordInput,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  IconCamera,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconLock,
  IconUser,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import classes from './Edit.module.css';

function VisibilityIcon({ reveal }: { reveal: boolean }) {
  const Icon = reveal ? IconEyeOff : IconEye;
  return (
    <Icon
      size={18}
      aria-hidden
    />
  );
}

function profileData(user: User) {
  return {
    _method: 'put',
    avatar: null as File | null,
    name: user.name,
    job_title: user.job_title ?? '',
    phone: user.phone ?? '',
    email: user.email,
    password: '',
    password_confirmation: '',
  };
}

function ProfileCard({
  user,
  roles,
  form,
  onPhotoChange,
}: {
  user: User;
  roles: string[];
  form: InertiaForm<ReturnType<typeof profileData>>;
  onPhotoChange: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  function selectPhoto(file: File | null) {
    setPreview(file ? URL.createObjectURL(file) : null);
    onPhotoChange(file);
  }

  const name = form.data.name.trim() || user.name;
  const photo = preview ?? user.avatar;
  return (
    <Card aria-label='Profile preview'>
      <div className={classes.identity}>
        <Avatar
          src={photo}
          className={classes.avatar}
          color='blue'
          radius='50%'
          alt='Profile photo'
        >
          {getInitials(name)}
        </Avatar>
        <div className={classes.caption}>
          <Title order={2}>{name}</Title>
          {form.data.job_title && (
            <Text
              size='sm'
              c='dimmed'
              mt={4}
            >
              {form.data.job_title}
            </Text>
          )}
          {roles.length > 0 && (
            <Group
              gap={6}
              justify='center'
              mt={12}
            >
              {roles.map(role => (
                <RoleBadge
                  key={role}
                  role={role}
                />
              ))}
            </Group>
          )}
        </div>
      </div>
      <div className={classes.photoControls}>
        <Group
          gap={8}
          justify='center'
        >
          <FileButton
            key={form.data.avatar?.name}
            disabled={form.processing}
            accept='image/png,image/jpeg'
            onChange={selectPhoto}
          >
            {props => (
              <Button
                {...props}
                name='avatar'
                variant='default'
                leftSection={
                  <IconCamera
                    size={17}
                    aria-hidden
                  />
                }
              >
                {photo ? 'Change photo' : 'Upload photo'}
              </Button>
            )}
          </FileButton>
          {preview && (
            <Button
              size='compact-sm'
              variant='subtle'
              disabled={form.processing}
              onClick={() => selectPhoto(null)}
            >
              Undo
            </Button>
          )}
        </Group>
        {form.errors.avatar && (
          <Text
            role='alert'
            size='sm'
            c='var(--danger)'
          >
            {form.errors.avatar}
          </Text>
        )}
        <Text
          size='xs'
          c='dimmed'
        >
          {preview ? form.data.avatar?.name : 'JPG or PNG'}
        </Text>
        {!photo && (
          <Text
            size='xs'
            c='dimmed'
          >
            Without a photo, we’ll look for one on{' '}
            <Anchor
              href='https://unavatar.io'
              target='_blank'
              rel='noreferrer'
              inherit
            >
              unavatar.io
            </Anchor>
            .
          </Text>
        )}
      </div>
    </Card>
  );
}

export default function ProfileEdit() {
  const { user, auth } = usePage<{ user: User }>().props;
  const [form, submit, updateValue] = useForm(
    'post',
    route('account.profile.update'),
    profileData(user)
  );
  const [revision, setRevision] = useState(0);
  const changingPassword = Boolean(form.data.password || form.data.password_confirmation);
  const field = (name: Exclude<keyof typeof form.data, 'avatar'>) => ({
    name,
    value: form.data[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      updateValue(name, event.currentTarget.value);
      if (name === 'password_confirmation') form.clearErrors('password');
    },
    error: form.errors[name],
    disabled: form.processing,
  });

  function save(event: React.FormEvent<HTMLFormElement>) {
    if (form.processing) return event.preventDefault();
    const fields = event.currentTarget.elements;
    submit(event, {
      forceFormData: true,
      preserveScroll: true,
      onError: errors => {
        const first = Array.from(fields).find(
          (field): field is HTMLInputElement =>
            field instanceof HTMLInputElement && !!errors[field.name]
        );
        requestAnimationFrame(() => first?.focus());
      },
      onSuccess: ({ props }) => {
        const saved = profileData(props.user as User);
        form.setDefaults(saved);
        form.setData(saved);
        setRevision(value => value + 1);
      },
    });
  }

  function discard() {
    form.resetAndClearErrors();
    setRevision(value => value + 1);
  }

  return (
    <form
      className={classes.page}
      onSubmit={save}
    >
      <div className={classes.layout}>
        <Title>My profile</Title>
        <ProfileCard
          key={revision}
          user={user}
          roles={auth.user!.roles}
          form={form}
          onPhotoChange={file => updateValue('avatar', file)}
        />
        <Card>
          <FormSection
            title='Personal details'
            icon={IconUser}
          >
            <div className={classes.fields}>
              <TextInput
                label='Full name'
                autoComplete='name'
                required
                {...field('name')}
              />
              <TextInput
                label='Job title'
                autoComplete='organization-title'
                required
                {...field('job_title')}
              />
              <TextInput
                label='Sign-in email'
                type='email'
                autoComplete='username'
                required
                onBlur={() => {
                  if (form.data.email !== user.email) form.validate('email');
                }}
                {...field('email')}
              />
              <TextInput
                label='Phone'
                placeholder='Phone number'
                type='tel'
                autoComplete='tel'
                {...field('phone')}
              />
            </div>
          </FormSection>
          <FormSection
            title='Password'
            icon={IconLock}
          >
            <div
              className={classes.fields}
              key={revision}
            >
              <PasswordInput
                label='New password'
                autoComplete='new-password'
                placeholder='At least 8 characters'
                visibilityToggleIcon={VisibilityIcon}
                visibilityToggleFocusable
                visibilityToggleButtonProps={{ 'aria-label': 'Show new password' }}
                required={changingPassword}
                minLength={8}
                {...field('password')}
              />
              <PasswordInput
                label='Confirm password'
                autoComplete='new-password'
                placeholder='Repeat new password'
                visibilityToggleIcon={VisibilityIcon}
                visibilityToggleFocusable
                visibilityToggleButtonProps={{ 'aria-label': 'Show password confirmation' }}
                required={changingPassword}
                {...field('password_confirmation')}
              />
            </div>
            <Text
              size='sm'
              c='dimmed'
            >
              Leave both fields blank to keep your current password.
            </Text>
          </FormSection>
        </Card>
        <Group
          className={classes.actions}
          justify='flex-end'
          gap={10}
        >
          {form.isDirty && (
            <Button
              variant='default'
              disabled={form.processing}
              onClick={discard}
            >
              Discard changes
            </Button>
          )}
          <Button
            type='submit'
            loading={form.processing}
            leftSection={
              <IconCheck
                size={17}
                aria-hidden
              />
            }
          >
            Save changes
          </Button>
        </Group>
      </div>
    </form>
  );
}

ProfileEdit.layout = (page: React.ReactNode) => <Layout title='Profile'>{page}</Layout>;
