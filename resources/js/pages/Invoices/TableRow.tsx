import type { Invoice } from './invoiceDraft';
import FormLink from '@/components/FormLink';
import { money } from '@/utils/currency';
import { dateTime } from '@/utils/datetime';
import { download } from '@/utils/file';
import { Loader, Popover, Table, Tooltip, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconFileDownload, IconNotes, IconPrinter } from '@tabler/icons-react';
import axios from 'axios';
import dayjs from 'dayjs';
import printJS from 'print-js';
import { useState } from 'react';
import StatusDropdown from './StatusDropdown';
import classes from './css/Index.module.css';
import directory from '@/components/css/Directory.module.css';

export function PdfActions({ item }: { item: Invoice }) {
  const [busy, setBusy] = useState<string | null>(null);
  function failed() {
    setBusy(null);
    notifications.show({
      color: 'red',
      message: 'Could not open the invoice PDF. Please try again.',
    });
  }
  async function downloadPdf() {
    setBusy('download');
    try {
      const { data } = await axios.get<Blob>(route('invoices.download', item.id), {
        responseType: 'blob',
      });
      download(data, item.filename?.split('/').pop() || item.number + '.pdf', 'application/pdf');
      setBusy(null);
    } catch {
      failed();
    }
  }
  function printPdf() {
    setBusy('print');
    try {
      printJS({
        printable: route('invoices.pdf', item.id),
        type: 'pdf',
        onLoadingEnd: () => setBusy(null),
        onError: failed,
      });
    } catch {
      failed();
    }
  }
  return (
    <>
      {can('download invoice') && (
        <Tooltip
          label='Download PDF'
          openDelay={350}
        >
          <UnstyledButton
            className={directory.action}
            disabled={!!busy}
            aria-label={'Download invoice ' + item.number}
            onClick={downloadPdf}
          >
            {busy === 'download' ? (
              <Loader size={16} />
            ) : (
              <IconFileDownload
                size={17}
                aria-hidden
              />
            )}
          </UnstyledButton>
        </Tooltip>
      )}
      {can('print invoice') && (
        <Tooltip
          label='Print PDF'
          openDelay={350}
        >
          <UnstyledButton
            className={directory.action}
            disabled={!!busy}
            aria-label={'Print invoice ' + item.number}
            onClick={printPdf}
          >
            {busy === 'print' ? (
              <Loader size={16} />
            ) : (
              <IconPrinter
                size={17}
                aria-hidden
              />
            )}
          </UnstyledButton>
        </Tooltip>
      )}
    </>
  );
}

function Note({ item }: { item: Invoice }) {
  return (
    <Popover
      position='bottom-start'
      width='min(320px, 85vw)'
      shadow='md'
    >
      <Popover.Target>
        <UnstyledButton
          className={classes.note}
          aria-label={'Read note for invoice ' + item.number}
        >
          <IconNotes
            size={14}
            aria-hidden
          />
          <span>{item.note}</span>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown className={classes.noteText}>{item.note}</Popover.Dropdown>
    </Popover>
  );
}

export default function TableRow({ item, archived }: { item: Invoice; archived: boolean }) {
  const company = item.client_company;
  const currency = company?.currency?.code;
  const overdue =
    item.due_date && item.status !== 'paid' && dayjs(item.due_date).isBefore(dayjs(), 'day');
  return (
    <>
      <Table.Td className={classes.number}>
        <strong>#{item.number}</strong>
        <time
          dateTime={item.created_at}
          title={dateTime(item.created_at)}
        >
          {' '}
          {dayjs(item.created_at).format('MMM D, YYYY')}
        </time>
      </Table.Td>
      <Table.Td className={classes.company}>
        {company && !company.archived_at && can('edit client company') ? (
          <FormLink
            formRoute='clients.companies.edit'
            params={company.id}
          >
            {company.name}
          </FormLink>
        ) : (
          (company?.name ?? 'No company')
        )}
        {item.note && <Note item={item} />}
      </Table.Td>
      <Table.Td className={classes.state}>
        <StatusDropdown
          item={item}
          archived={archived}
        />
      </Table.Td>
      <Table.Td
        className={classes.due}
        data-overdue={!!overdue}
      >
        {item.due_date ? (
          <time dateTime={item.due_date}>{dayjs(item.due_date).format('MMM D, YYYY')}</time>
        ) : (
          'No due date'
        )}
        {overdue && <small>Overdue</small>}
      </Table.Td>
      <Table.Td className={classes.total}>
        <strong>{money(item.amount_with_tax ?? item.amount, currency)}</strong>
        <small>{money(item.amount, currency)} before tax</small>
      </Table.Td>
    </>
  );
}
