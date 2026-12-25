import type { Design, Draft, InvoicePage } from './invoiceDraft';
import FormColorInput from '@/components/FormColorInput';
import { usePage } from '@inertiajs/react';
import {
  ActionIcon,
  Button,
  ColorSwatch,
  Group,
  Loader,
  Modal,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { IconCheck, IconEye, IconZoomIn, IconZoomOut } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useState } from 'react';
import classes from './css/InvoiceDesign.module.css';

const validColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

function Thumbnail({ template }: { template: string }) {
  return (
    <svg
      viewBox='0 0 90 104'
      aria-hidden
    >
      <rect
        width='90'
        height='104'
        fill='white'
      />
      {template === 'classic' && (
        <path
          fill='var(--primary)'
          d='M7 8h76v2H7zM7 15h24v5H7zM68 16h15v3H68z'
        />
      )}
      {template === 'modern' && (
        <>
          <path
            fill='var(--primary)'
            d='M7 7h76v16H7z'
          />
          <path
            fill='white'
            d='M11 13h24v4H11zM65 14h14v2H65z'
          />
        </>
      )}
      {template === 'studio' && (
        <path
          fill='var(--primary)'
          d='M27 10h36v5H27zM39 18h12v2H39z'
        />
      )}
      {template === 'ledger' && (
        <>
          <path
            fill='var(--primary)'
            d='M7 8h3v15H7zM14 10h23v5H14zM14 18h12v2H14z'
          />
          <path
            fill='var(--secondary)'
            d='M54 8h29v15H54z'
          />
          <path
            stroke='#cbd5e1'
            d='M46 57v20m17-20v20'
          />
        </>
      )}
      {template === 'studio' && (
        <path
          stroke='var(--secondary)'
          d='M41 38v10M41 81v11'
        />
      )}
      {template !== 'ledger' && (
        <path
          fill='var(--secondary)'
          d={template === 'studio' ? 'M36 23h18v2H36z' : 'M7 23h76v2H7z'}
        />
      )}
      <path
        stroke='#94a3b8'
        strokeWidth='2'
        d='M7 31h16m14 0h16m20 0h10M7 39h22m16 0h21'
      />
      <path
        stroke='#d2dae4'
        strokeWidth='2'
        d='M7 43h30m8 0h33M7 47h20m18 0h19M7 62h76M7 69h76M7 76h76M7 86h26M7 90h21'
      />
      <path
        stroke='var(--primary)'
        strokeWidth={['modern', 'ledger'].includes(template) ? 5 : 2}
        d='M7 55h76'
      />
      <path
        fill={template === 'modern' ? 'var(--secondary)' : 'var(--primary)'}
        d={
          ['modern', 'studio'].includes(template)
            ? 'M49 83h34v7H49z'
            : 'M49 83h34v2H49zM49 90h34v1H49z'
        }
      />
    </svg>
  );
}

function Preview({
  data,
  design,
  sample,
  invoiceId,
  valid,
  zoomed,
}: {
  data: Draft;
  design: Design;
  sample: boolean;
  invoiceId?: number;
  valid: boolean;
  zoomed: boolean;
}) {
  const { ref, width } = useElementSize();
  const [result, setResult] = useState<{ design: Design; html?: string; error?: string } | null>(
    null
  );

  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await axios.post<{ html: string }>(
          route('invoices.preview', { invoice: invoiceId }),
          sample ? { sample: true, ...design } : { ...data, ...design },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (!response.data.html) throw new Error();
        setResult({ html: response.data.html, design });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({
            error:
              (axios.isAxiosError(error) && error.response?.data?.message) ||
              'Could not load the preview. Try again.',
            design,
          });
        }
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [data, design, invoiceId, sample, valid]);

  const loading = valid && result?.design !== design;

  return (
    <div
      className={classes.preview}
      ref={ref}
      aria-busy={loading}
      data-zoomed={zoomed || undefined}
    >
      {result?.html && (
        <iframe
          title='Invoice preview'
          sandbox=''
          srcDoc={result.html}
          style={{ zoom: zoomed ? 1 : width / 794 }}
        />
      )}
      {loading ? (
        <Loader
          className={classes.loader}
          size='sm'
          aria-label='Loading preview'
        />
      ) : result?.error ? (
        <Text
          role='alert'
          size='sm'
          p='md'
        >
          {result.error}
        </Text>
      ) : null}
    </div>
  );
}

export default function InvoiceDesign({
  data,
  sample,
  onApply,
  errors,
}: {
  data: Draft;
  sample: boolean;
  onApply: (design: Design) => void;
  errors: Partial<Record<keyof Design, string>>;
}) {
  const { templates, invoice } = usePage<InvoicePage>().props;
  const [design, setDesign] = useState<Design | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const close = () => {
    setDesign(null);
    setZoomed(false);
  };
  const valid = !!design && validColor(design.primary_color) && validColor(design.secondary_color);
  const error = errors.template || errors.primary_color || errors.secondary_color;
  return (
    <div>
      <Text
        size='sm'
        fw={500}
        mb={5}
      >
        Invoice design
      </Text>
      <UnstyledButton
        type='button'
        className={classes.trigger}
        onClick={() =>
          setDesign({
            template: data.template,
            primary_color: data.primary_color,
            secondary_color: data.secondary_color,
          })
        }
      >
        <Group gap={6}>
          <ColorSwatch
            color={data.primary_color}
            size={16}
          />
          <ColorSwatch
            color={data.secondary_color}
            size={16}
          />
          <span className={classes.name}>{data.template}</span>
        </Group>
        <Group
          gap={5}
          c='var(--accent)'
        >
          <IconEye
            size={16}
            aria-hidden
          />
          Preview & edit
        </Group>
      </UnstyledButton>
      {error && (
        <Text
          c='red'
          size='sm'
          role='alert'
        >
          {error}
        </Text>
      )}
      <Modal
        opened={!!design}
        onClose={close}
        title='Invoice design'
        size={970}
        centered
      >
        {design && (
          <div className={classes.layout}>
            <div className={classes.controls}>
              <fieldset
                className={classes.templates}
                style={{
                  '--primary': validColor(design.primary_color)
                    ? design.primary_color
                    : data.primary_color,
                  '--secondary': validColor(design.secondary_color)
                    ? design.secondary_color
                    : data.secondary_color,
                }}
              >
                <legend>Template</legend>
                {templates.map(template => (
                  <label
                    key={template}
                    className={classes.option}
                  >
                    <input
                      type='radio'
                      name='template'
                      value={template}
                      checked={template === design.template}
                      onChange={() => setDesign({ ...design, template })}
                    />
                    <Thumbnail template={template} />
                    <span className={classes.name}>{template}</span>
                    {template === design.template && (
                      <IconCheck
                        size={17}
                        aria-hidden
                      />
                    )}
                  </label>
                ))}
              </fieldset>
              <div className={classes.colors}>
                {['primary', 'secondary'].map(color => {
                  const field = (color + '_color') as keyof Design;
                  return (
                    <FormColorInput
                      key={color}
                      mt={0}
                      label={color === 'primary' ? 'Primary color' : 'Secondary color'}
                      required={false}
                      fixOnBlur={false}
                      withEyeDropper={false}
                      closeOnColorSwatchClick
                      value={design[field]}
                      onChange={value => setDesign({ ...design, [field]: value })}
                      error={!validColor(design[field]) && 'Use six hex digits, e.g. #193451'}
                    />
                  );
                })}
              </div>
              <Text
                size='sm'
                c='dimmed'
              >
                Save the invoice to use your design changes on future invoices.
              </Text>
              {sample && (
                <Text
                  size='sm'
                  c='dimmed'
                >
                  Showing sample data until you add invoice details and billable tasks.
                </Text>
              )}
            </div>
            <Preview
              data={data}
              sample={sample}
              design={design}
              invoiceId={invoice?.id}
              valid={valid}
              zoomed={zoomed}
            />
            <Group
              className={classes.actions}
              justify='flex-end'
            >
              <ActionIcon
                type='button'
                variant='default'
                size='lg'
                me='auto'
                aria-label={zoomed ? 'Fit invoice to width' : 'Zoom in on invoice'}
                title={zoomed ? 'Fit invoice to width' : 'Zoom in on invoice'}
                onClick={() => setZoomed(!zoomed)}
              >
                {zoomed ? <IconZoomOut size={18} /> : <IconZoomIn size={18} />}
              </ActionIcon>
              <Button
                type='button'
                variant='default'
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                type='button'
                disabled={!valid}
                onClick={() => {
                  onApply(design);
                  close();
                }}
              >
                Use design
              </Button>
            </Group>
          </div>
        )}
      </Modal>
    </div>
  );
}
