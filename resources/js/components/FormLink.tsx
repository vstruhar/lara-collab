import type { Page } from '@inertiajs/core';
import classes from './css/FormModal.module.css';
import {
  IconTag,
  IconFlag,
  IconShield,
  IconUser,
  IconUserCircle,
  IconBuilding,
  IconFolder,
} from '@tabler/icons-react';
import { Link, usePage } from '@inertiajs/react';
import { Alert, Modal } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import axios from 'axios';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import FormSkeleton from './FormSkeleton';

type ModalState = { href: string; resource: string; editing?: boolean };
type LoadedForm = { Form: React.ComponentType; props: Record<string, unknown> };
type ModalActions = {
  close: () => void;
  onSuccess: (page: Page) => void;
  setProcessing: (value: boolean) => void;
};
const OpenForm = createContext<((next: ModalState) => void) | null>(null);
export const FormModal = createContext<ModalActions | null>(null);
const forms = import.meta.glob<{ default: React.ComponentType }>('../pages/**/Form.tsx');

export const formLayouts: Record<string, { name: string; size: number; icon: typeof IconTag }> = {
  'settings.labels': { name: 'label', size: 440, icon: IconTag },
  'settings.task-priorities': { name: 'priority', size: 440, icon: IconFlag },
  'settings.roles': { name: 'role', size: 700, icon: IconShield },
  users: { name: 'user', size: 600, icon: IconUser },
  'clients.users': { name: 'client', size: 600, icon: IconUserCircle },
  'clients.companies': { name: 'company', size: 640, icon: IconBuilding },
  projects: { name: 'project', size: 560, icon: IconFolder },
};

export default function FormLink({
  formRoute,
  params,
  onClick,
  ...props
}: Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'onProgress' | 'onError' | 'onStart'> & {
  formRoute: string;
  params?: string | number | object;
}) {
  const open = useContext(OpenForm);
  const href = route(formRoute, params);
  const resource = formRoute.slice(0, formRoute.lastIndexOf('.'));
  if (!open || !formLayouts[resource])
    return (
      <Link
        {...props}
        href={href}
        onClick={onClick as React.MouseEventHandler<Element>}
      />
    );

  return (
    <a
      {...props}
      href={href}
      onClick={event => {
        onClick?.(event);
        if (
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return;
        event.preventDefault();
        open({ href, resource, editing: formRoute.endsWith('.edit') });
      }}
    />
  );
}

export function FormProvider({ children }: { children: React.ReactNode }) {
  const [modal, setModal] = useState<ModalState | null>(null);
  const [opened, { open: show, close }] = useDisclosure();
  const [processing, setProcessing] = useState(false);
  const { name, size, icon: Icon } = formLayouts[modal?.resource ?? ''] ?? {};
  const open = useCallback(
    (next: ModalState) => {
      setModal(next);
      show();
    },
    [show]
  );

  const onSuccess: ModalActions['onSuccess'] = ({ flash }) => {
    if (flash?.newClientId) {
      open({
        href: route('clients.companies.create', { client_id: flash.newClientId }),
        resource: 'clients.companies',
      });
    } else {
      close();
    }
  };

  return (
    <OpenForm.Provider value={open}>
      {children}
      <Modal
        opened={opened}
        onExitTransitionEnd={() => setModal(null)}
        size={size}
        centered
        xOffset={12}
        yOffset='min(4dvh, 32px)'
        radius='lg'
        classNames={classes}
        title={
          modal && (
            <>
              <Icon
                size={22}
                aria-hidden
              />
              {modal.editing ? 'Edit' : 'Create'} {name}
            </>
          )
        }
        closeButtonProps={{ 'aria-label': 'Close dialog', size: 'lg', disabled: processing }}
        onClose={() => !processing && close()}
      >
        {modal && (
          <FormModal.Provider value={{ close, onSuccess, setProcessing }}>
            <FormLoader
              key={modal.href}
              href={modal.href}
              name={name}
              opened={opened}
            />
          </FormModal.Provider>
        )}
      </Modal>
    </OpenForm.Provider>
  );
}

function FormLoader({ href, name, opened }: { href: string; name: string; opened: boolean }) {
  const { version } = usePage();
  const [page, setPage] = useState<LoadedForm | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    axios
      .get<{ component: string; props: LoadedForm['props'] }>(href, {
        signal: controller.signal,
        headers: { 'X-Inertia': 'true', 'X-Inertia-Version': version },
      })
      .then(async ({ data }) => {
        const { default: Form } = await forms[`../pages/${data.component}.tsx`]();
        if (!controller.signal.aborted) setPage({ Form, props: data.props });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [href, version, opened]);

  if (failed)
    return (
      <Alert
        color='red'
        mb='lg'
      >
        Unable to open form. Check your access and try again.
      </Alert>
    );

  return page ? <page.Form {...page.props} /> : <FormSkeleton name={name} />;
}
