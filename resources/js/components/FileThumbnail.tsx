import type { Upload } from '@/types';
import { isImage } from '@/utils/file';
import { CloseButton, Group, Image, Text, UnstyledButton, rem } from '@mantine/core';
import {
  IconFile,
  IconFileTypeCss,
  IconFileTypeCsv,
  IconFileTypeDoc,
  IconFileTypeDocx,
  IconFileTypeHtml,
  IconFileTypeJs,
  IconFileTypeJsx,
  IconFileTypePdf,
  IconFileTypePhp,
  IconFileTypeSql,
  IconFileTypeSvg,
  IconFileTypeTs,
  IconFileTypeTxt,
  IconFileTypeVue,
  IconFileTypeXls,
  IconFileTypeXml,
  IconFileTypeZip,
} from '@tabler/icons-react';
import classes from './css/FileThumbnail.module.css';

export default function FileThumbnail({
  file,
  remove,
  open,
  ...props
}: {
  file: Upload;
  open: () => void;
  remove: () => void;
}) {
  const iconProps = { width: rem(45), height: rem(45) };
  let icon = <IconFile style={iconProps} />;

  const alreadyUploaded = file.id !== undefined;

  if (isImage(file)) {
    const imageUrl = alreadyUploaded ? file.thumb_url || file.url : URL.createObjectURL(file);
    icon = (
      <Image
        radius={6}
        alt=''
        w={45}
        h={45}
        src={imageUrl}
        onLoad={() => !alreadyUploaded && URL.revokeObjectURL(imageUrl)}
      />
    );
  } else if (file.type.includes('pdf')) {
    icon = <IconFileTypePdf style={iconProps} />;
  } else if (file.type.includes('css')) {
    icon = <IconFileTypeCss style={iconProps} />;
  } else if (file.type.includes('csv')) {
    icon = <IconFileTypeCsv style={iconProps} />;
  } else if (file.type.includes('docx')) {
    icon = <IconFileTypeDocx style={iconProps} />;
  } else if (file.type.includes('doc')) {
    icon = <IconFileTypeDoc style={iconProps} />;
  } else if (file.type.includes('html')) {
    icon = <IconFileTypeHtml style={iconProps} />;
  } else if (file.name.includes('.jsx')) {
    icon = <IconFileTypeJsx style={iconProps} />;
  } else if (file.type.includes('javascript')) {
    icon = <IconFileTypeJs style={iconProps} />;
  } else if (file.type.includes('php')) {
    icon = <IconFileTypePhp style={iconProps} />;
  } else if (file.name.includes('.sql')) {
    icon = <IconFileTypeSql style={iconProps} />;
  } else if (file.type.includes('image/svg')) {
    icon = <IconFileTypeSvg style={iconProps} />;
  } else if (file.type.includes('application/zip')) {
    icon = <IconFileTypeZip style={iconProps} />;
  } else if (file.type === 'text/plain') {
    icon = <IconFileTypeTxt style={iconProps} />;
  } else if (file.name.includes('.vue')) {
    icon = <IconFileTypeVue style={iconProps} />;
  } else if (file.type.includes('xls')) {
    icon = <IconFileTypeXls style={iconProps} />;
  } else if (file.type.includes('xml')) {
    icon = <IconFileTypeXml style={iconProps} />;
  } else if (file.name.includes('.ts')) {
    icon = <IconFileTypeTs style={iconProps} />;
  }

  const size =
    file.size >= 1024 * 1024
      ? (file.size / (1024 * 1024)).toFixed(2) + ' MB'
      : Math.ceil(file.size / 1024) + ' KB';

  return (
    <Group
      gap={6}
      wrap='nowrap'
      className={classes.file}
      {...props}
    >
      <UnstyledButton
        component={alreadyUploaded ? 'button' : 'div'}
        onClick={alreadyUploaded ? open : undefined}
        className={classes.preview}
        title={file.name}
      >
        {icon}
        <span style={{ minWidth: 0 }}>
          <Text
            component='span'
            display='block'
            size='sm'
            fw={500}
            truncate
          >
            {file.name}
          </Text>
          <Text
            component='span'
            display='block'
            size='xs'
            c='dimmed'
          >
            {size}
          </Text>
        </span>
      </UnstyledButton>
      <CloseButton
        aria-label={`Remove ${file.name}`}
        onClick={remove}
      />
    </Group>
  );
}
