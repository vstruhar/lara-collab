import { usePage } from '@inertiajs/react';
import { Alert, Box, Transition, rem } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconAlertCircle, IconCircleCheck, IconCircleX, IconInfoCircle } from '@tabler/icons-react';
import { useEffect } from 'react';
import classes from './css/FlashNotification.module.css';

const iconProps = { style: { width: rem(26), height: rem(26) }, stroke: 1.8 };

const types = {
  info: {
    color: 'blue',
    timeout: 8000,
    icon: <IconInfoCircle {...iconProps} />,
  },
  success: {
    color: 'green',
    timeout: 4000,
    icon: <IconCircleCheck {...iconProps} />,
  },
  warning: {
    color: 'yellow',
    timeout: 10000,
    icon: <IconAlertCircle {...iconProps} />,
  },
  error: {
    color: 'red',
    timeout: 10000,
    icon: <IconCircleX {...iconProps} />,
  },
};

export default function FlashNotification() {
  const [opened, { open, close }] = useDisclosure(false);
  const { flash } = usePage().props;

  useEffect(() => {
    if (!flash) {
      close();
      return;
    }
    open();

    const timeoutId = setTimeout(() => close(), types[flash.type].timeout);
    return () => clearTimeout(timeoutId);
  }, [flash, open, close]);

  const customSlideDown = {
    in: { opacity: 1, transform: 'translateY(0)' },
    out: { opacity: 0, transform: 'translateY(-12px)' },
    common: { transformOrigin: 'top' },
    transitionProperty: 'transform, opacity',
  };

  return (
    <Transition
      mounted={opened}
      transition={customSlideDown}
      duration={200}
      exitDuration={140}
      timingFunction='var(--ease-out)'
    >
      {styles => (
        <Box
          mb='lg'
          style={styles}
          className={classes.container}
        >
          {flash && (
            <Alert
              p='sm'
              variant='light'
              color={types[flash.type].color}
              title={flash.title}
              icon={types[flash.type].icon}
              classNames={{
                icon: classes.icon,
                title: classes.title,
                label: classes.label,
                message: classes.message,
                closeButton: classes.close,
              }}
              radius='md'
              closeButtonLabel='Dismiss notification'
              withCloseButton
              onClose={close}
            >
              {flash.message}
            </Alert>
          )}
        </Box>
      )}
    </Transition>
  );
}
