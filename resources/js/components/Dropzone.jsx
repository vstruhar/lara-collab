import { ACCEPTED_ATTACHMENT_TYPES, ATTACHMENT_MAX_BYTES, isImage } from '@/utils/file';
import { Group, SimpleGrid, Text } from '@mantine/core';
import { Dropzone as MantineDropzone } from '@mantine/dropzone';
import { IconPaperclip, IconUpload, IconX } from '@tabler/icons-react';
import JsFileDownloader from 'js-file-downloader';
import { useState } from 'react';
import { openConfirmModal } from './ConfirmModal';
import FileThumbnail from './FileThumbnail';
import ImageModal from './ImageModal';

export default function Dropzone({ selected, onChange, remove, ...props }) {
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);

  const confirmDeleteAttachment = index => {
    openConfirmModal({
      type: 'danger',
      title: 'Delete attachment',
      content: `Are you sure you want to delete this attachment?`,
      confirmLabel: 'Delete',
      confirmProps: { color: 'red' },
      onConfirm: () => remove(index),
    });
  };

  const openFile = file => {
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
        p='sm'
        radius='md'
        {...props}
        accept={ACCEPTED_ATTACHMENT_TYPES}
        maxSize={ATTACHMENT_MAX_BYTES}
      >
        <Group
          justify='center'
          gap={8}
          style={{ pointerEvents: 'none' }}
        >
          <MantineDropzone.Accept>
            <IconUpload size={18} />
          </MantineDropzone.Accept>
          <MantineDropzone.Reject>
            <IconX size={18} />
          </MantineDropzone.Reject>
          <MantineDropzone.Idle>
            <IconPaperclip size={18} />
          </MantineDropzone.Idle>
          <Text
            size='sm'
            fw={600}
            c='var(--accent)'
          >
            Attach files
          </Text>
          <Text
            size='sm'
            c='dimmed'
          >
            or drop here · 20 MB max
          </Text>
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
