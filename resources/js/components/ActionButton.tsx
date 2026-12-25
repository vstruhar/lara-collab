import type { ButtonProps } from '@mantine/core';
import { Button } from '@mantine/core';

export default function ActionButton({
  children,
  ...props
}: ButtonProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      size='md'
      type='submit'
      {...props}
    >
      {children}
    </Button>
  );
}
