import { ActionIcon, Tooltip } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { csv, type ReportRows } from './csv';

export default function ExportCsv({
  title,
  rows,
  disabled,
}: {
  title: string;
  rows: ReportRows;
  disabled?: boolean;
}) {
  function download() {
    const blob = new Blob(['\uFEFF', csv(rows())], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.download = title.toLowerCase().replaceAll(' ', '-') + '.csv';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <Tooltip
      label='Export CSV'
      openDelay={350}
    >
      <ActionIcon
        size='lg'
        variant='default'
        aria-label='Export CSV'
        disabled={disabled}
        onClick={download}
      >
        <IconDownload
          size={17}
          stroke={1.75}
          aria-hidden
        />
      </ActionIcon>
    </Tooltip>
  );
}
