import type { ColorInputProps } from '@mantine/core';
import { ColorInput } from '@mantine/core';

export default function FormColorInput(props: ColorInputProps) {
  return (
    <ColorInput
      label='Color'
      placeholder='Pick a color or enter hex'
      required
      mt='md'
      swatches={[
        '#343A40',
        '#E03231',
        '#C2255C',
        '#9C36B5',
        '#6741D9',
        '#3B5BDB',
        '#2771C2',
        '#2A8599',
        '#2B9267',
        '#309E44',
        '#66A810',
        '#F08C00',
        '#E7590D',
      ]}
      swatchesPerRow={7}
      data-mantine-stop-propagation='true'
      onKeyDown={event => {
        if (event.key === 'Escape') event.currentTarget.blur();
      }}
      {...props}
    />
  );
}
