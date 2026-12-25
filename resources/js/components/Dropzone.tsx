import type { Upload, Attachment } from '@/types';
import type { BoxProps } from '@mantine/core';
import { ACCEPTED_ATTACHMENT_TYPES, ATTACHMENT_MAX_BYTES, isImage } from '@/utils/file';
import { Group, SimpleGrid, Text } from '@mantine/core';
import { Dropzone as MantineDropzone } from '@mantine/dropzone';
import { IconFiles, IconUpload, IconX } from '@tabler/icons-react';
import JsFileDownloader from 'js-file-downloader';
import { useState } from 'react';
import { openConfirmModal } from './ConfirmModal';
import FileThumbnail from './FileThumbnail';
import ImageModal from './ImageModal';

export default function Dropzone({
  selected,
  onChange,
  remove,
  ...props
}: BoxProps & {
  selected: Upload[];
  onChange: (files: Upload[]) => void;
  remove: (i: number) => void;
}) {
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState<Attachment | null>(null);

  const confirmDeleteAttachment = (index: number) => {
    openConfirmModal({
      type: 'danger',
      title: 'Delete attachment',
      content: `Are you sure you want to delete this attachment?`,
      confirmLabel: 'Delete',
      confirmProps: { color: 'red' },
      onConfirm: () => remove(index),
    });
  };

  const openFile = (file: Upload) => {
    if (!file.url) {
      return;
    }

    if (isImage(file)) {
      setSelectedImage(file);
      return;
    }

    new JsFileDownloader({
      url: file.url,
      filename: file.name,
      contentType: file.type,
      nativeFallbackOnError: true,
    }).catch(error => console.error('Failed to download file', error));
  };

  return (
    <>
      <ImageModal
        image={selectedImage}
        opened={!!selectedImage}
        close={() => setSelectedImage(null)}
      />

      <MantineDropzone
        onDrop={files => {
          setError('');
          onChange([...selected, ...files]);
        }}
        onReject={() =>
          setError('Choose an image, document, ZIP, audio or video file up to 20 MB.')
        }
        p='md'
        {...props}
        accept={ACCEPTED_ATTACHMENT_TYPES}
        maxSize={ATTACHMENT_MAX_BYTES}
      >
        <Group
          justify='center'
          gap='md'
          wrap='nowrap'
          mih={50}
          c='dimmed'
          style={{ pointerEvents: 'none' }}
        >
          <MantineDropzone.Accept>
            <IconUpload
              size={36}
              stroke={1.5}
              style={{ flexShrink: 0 }}
            />
          </MantineDropzone.Accept>
          <MantineDropzone.Reject>
            <IconX
              size={36}
              stroke={1.5}
              style={{ flexShrink: 0 }}
            />
          </MantineDropzone.Reject>
          <MantineDropzone.Idle>
            <IconFiles
              size={36}
              stroke={1.5}
              style={{ flexShrink: 0 }}
            />
          </MantineDropzone.Idle>
          <div>
            <Text
              size='md'
              c='var(--mantine-color-text)'
              fw={500}
            >
              Drag files here or click to select
            </Text>
            <Text
              size='xs'
              mt={4}
            >
              Images, PDF, Office documents, text, ZIP, audio and video. 20 MB max.
            </Text>
          </div>
        </Group>
      </MantineDropzone>
      {error && (
        <Text
          size='sm'
          mt='xs'
          c='red'
          role='alert'
        >
          {error}
        </Text>
      )}

      {selected.length > 0 && (
        <SimpleGrid
          cols={{ base: 1, sm: 2 }}
          mt='sm'
        >
          {selected.map((file, index) => (
            <FileThumbnail
              key={index}
              file={file}
              remove={() => confirmDeleteAttachment(index)}
              open={() => openFile(file)}
            />
          ))}
        </SimpleGrid>
      )}
    </>
  );
}
