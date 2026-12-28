import ProjectFolder, { colorFor } from '@/components/ProjectFolder';
import type { ProjectIdentity } from '@/types';
import {
  ActionIcon,
  Button,
  FileButton,
  Group,
  Input,
  SimpleGrid,
  useMantineTheme,
} from '@mantine/core';
import { IconUpload } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

const colors = ['blue', 'indigo', 'violet', 'grape', 'red', 'orange', 'teal', 'cyan'];

export default function ProjectIconInput({
  project,
  value,
  onChange,
  error,
}: {
  project?: ProjectIdentity;
  value: File | string | null;
  onChange: (icon: File | string) => void;
  error?: string;
}) {
  const theme = useMantineTheme();
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const image = preview ?? (!value && project?.icon_path ? '/storage/' + project.icon_path : null);
  const selected =
    value ?? project?.icon_color ?? (project && theme.colors[colorFor(project.id)][6]);

  return (
    <Input.Wrapper
      label='Project icon'
      labelElement='div'
      mt='md'
      error={error}
    >
      <Group
        gap={6}
        mt={5}
        role='group'
        aria-label='Project icon'
      >
        <SimpleGrid
          cols={colors.length}
          w={346}
          maw='100%'
          spacing={4}
        >
          {colors.map(name => {
            const color = theme.colors[name][6];
            const active = !image && selected === color;
            return (
              <ActionIcon
                key={name}
                size={38}
                miw={0}
                w='100%'
                color={name}
                variant={active ? 'outline' : 'subtle'}
                aria-label={name + ' folder'}
                aria-pressed={active}
                onClick={() => {
                  setPreview(null);
                  onChange(color);
                }}
              >
                <ProjectFolder
                  color={color}
                  size={27}
                />
              </ActionIcon>
            );
          })}
        </SimpleGrid>
        <FileButton
          key={preview}
          accept='image/png,image/jpeg,image/webp'
          onChange={file => {
            if (!file) return;
            setPreview(URL.createObjectURL(file));
            onChange(file);
          }}
        >
          {props => (
            <Button
              {...props}
              variant={image ? 'outline' : 'default'}
              size='sm'
              h={38}
              px='xs'
              leftSection={
                image ? (
                  <img
                    src={image}
                    width={28}
                    height={28}
                    alt=''
                    style={{ objectFit: 'contain' }}
                  />
                ) : (
                  <IconUpload size={16} />
                )
              }
            >
              {image ? 'Replace' : 'Upload'}
            </Button>
          )}
        </FileButton>
      </Group>
      {!error && <Input.Description mt={5}>PNG, JPG or WebP up to 2 MB.</Input.Description>}
    </Input.Wrapper>
  );
}
