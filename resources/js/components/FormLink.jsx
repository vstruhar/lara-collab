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

const OpenForm = createContext(null);
export const FormModal = createContext(null);
const forms = import.meta.glob('../pages/**/Form.jsx');

export const formLayouts = {
  'settings.labels': { name: 'label', size: 440, icon: IconTag },
  'settings.task-priorities': { name: 'priority', size: 440, icon: IconFlag },
  'settings.roles': { name: 'role', size: 700, icon: IconShield },
  users: { name: 'user', size: 600, icon: IconUser },
  'clients.users': { name: 'client', size: 600, icon: IconUserCircle },
  'clients.companies': { name: 'company', size: 640, icon: IconBuilding },
  projects: { name: 'project', size: 560, icon: IconFolder },
};

export default function FormLink({ formRoute, params, onClick, ...props }) {
  const open = useContext(OpenForm);
  const href = route(formRoute, params);
  const resource = formRoute.slice(0, formRoute.lastIndexOf('.'));
  if (!formLayouts[resource])
    return (
      <Link
        {...props}
        href={href}
        onClick={onClick}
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

export function FormProvider({ children }) {
  const [modal, setModal] = useState(null);
  const [opened, { open: show, close }] = useDisclosure();
  const [processing, setProcessing] = useState(false);
  const { name, size, icon: Icon } = formLayouts[modal?.resource] ?? {};
  const open = useCallback(
    next => {
      setModal(next);
      show();
    },
    [show]
  );

  const onSuccess = ({ flash }) => {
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

function FormLoader({ href, name, opened }) {
  const { version } = usePage();
  const [page, setPage] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    axios
      .get(href, {
        signal: controller.signal,
        headers: { 'X-Inertia': 'true', 'X-Inertia-Version': version },
      })
      .then(async ({ data }) => {
        const { default: Form } = await forms[`../pages/${data.component}.jsx`]();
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
