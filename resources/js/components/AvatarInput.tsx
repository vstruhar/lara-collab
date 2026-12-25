import { getInitials } from '@/utils/user';
import { Anchor, Avatar, FileInput, Grid, Text } from '@mantine/core';
import { useEffect, useState } from 'react';

export default function AvatarInput({
  form,
  avatar,
  updateValue,
}: {
  form: { data: { name: string }; errors: { avatar?: string } };
  avatar?: string | null;
  updateValue: (key: 'avatar', file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const selectImage = (image: File | null) => {
    setPreview(image ? URL.createObjectURL(image) : null);
    updateValue('avatar', image);
  };

  return (
    <Grid
      justify='flex-start'
      align='center'
      gap='lg'
    >
      <Grid.Col span='content'>
        <Avatar
          src={preview ?? avatar}
          size={72}
          color='blue'
        >
          {getInitials(form.data.name)}
        </Avatar>
      </Grid.Col>
      <Grid.Col
        span='auto'
        miw={0}
      >
        <FileInput
          label='Profile image'
          placeholder='Choose image'
          accept='image/png,image/jpeg'
          onChange={selectImage}
          clearable
          error={form.errors.avatar}
        />
        <Text
          size='xs'
          c='dimmed'
          mt={6}
        >
          If left blank, we’ll look for an image on{' '}
          <Anchor
            href='https://unavatar.io'
            target='_blank'
          >
            unavatar.io
          </Anchor>
          .
        </Text>
      </Grid.Col>
    </Grid>
  );
}
