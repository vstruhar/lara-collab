import type { UseFormSubmitOptions } from '@inertiajs/core';
import classes from './css/FormModal.module.css';
import { Button, Group, Title } from '@mantine/core';
import ContainerBox from '@/layouts/ContainerBox';
import ActionButton from './ActionButton';
import BackButton from './BackButton';
import { useContext } from 'react';
import { formLayouts, FormModal } from './FormLink';

export default function RecordForm({
  resource,
  item,
  form,
  submit,
  children,
  forceFormData,
}: {
  resource: string;
  item?: object | null;
  form: { processing: boolean };
  submit: (e: React.SyntheticEvent, options?: UseFormSubmitOptions) => void;
  children: React.ReactNode;
  forceFormData?: boolean;
}) {
  const modal = useContext(FormModal);
  const { name, size } = formLayouts[resource];
  const title = `${item ? 'Edit' : 'Create'} ${name}`;
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const element = event.currentTarget;
    submit(event, {
      forceFormData,
      preserveScroll: !!modal,
      headers: modal ? { 'X-Modal-Form': 'true' } : {},
      onError: () =>
        requestAnimationFrame(() => {
          element
            .querySelector('[data-error="true"], [role="alert"]')
            ?.scrollIntoView({ block: 'center' });
        }),
      onStart: () => modal?.setProcessing(true),
      onFinish: () => modal?.setProcessing(false),
      onSuccess: modal?.onSuccess,
    });
  };

  const content = (
    <form onSubmit={handleSubmit}>
      {children}
      <Group
        className={modal ? classes.footer : undefined}
        justify={modal ? 'flex-end' : 'space-between'}
        gap='sm'
        mt={modal ? undefined : 'xl'}
      >
        {modal ? (
          <Button
            variant='default'
            disabled={form.processing}
            onClick={modal.close}
          >
            Cancel
          </Button>
        ) : (
          <BackButton route={`${resource}.index`} />
        )}
        <ActionButton
          size={modal ? 'sm' : 'md'}
          loading={form.processing}
        >
          {item ? 'Save changes' : `Create ${name}`}
        </ActionButton>
      </Group>
    </form>
  );

  if (modal) return content;

  return (
    <ContainerBox maw={size}>
      <Title mb='lg'>{title}</Title>
      {content}
    </ContainerBox>
  );
}
