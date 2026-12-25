import type { InvoicePage, BillableProject } from './invoiceDraft';
import Card from '@/components/Card';
import FormSection from '@/components/FormSection';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { money } from '@/utils/currency';
import { date } from '@/utils/datetime';
import { Link, usePage } from '@inertiajs/react';
import {
  Button,
  Group,
  Input,
  MultiSelect,
  NumberInput,
  SegmentedControl,
  Select,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconCheck, IconFileInvoice, IconReceipt } from '@tabler/icons-react';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import BillableTasks from './BillableTasks';
import InvoiceDesign from './InvoiceDesign';
import { initialSelection, invoiceFormData, invoiceTotals } from './invoiceDraft';
import classes from './css/Create.module.css';

const billingOptions = [
  { label: 'By task', value: 'default' },
  { label: 'Fixed amount', value: 'fixed_amount' },
];

export function InvoiceForm() {
  const { props } = usePage<InvoicePage>();
  const { projects, clientCompanies, invoice, taxBasisPoints, dueDate } = props;
  const [projectTasks, setProjectTasks] = useState(props.projectTasks ?? []);
  const [status, setStatus] = useState(projectTasks.length ? 'ready' : 'idle');
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);

  const [form, submit, updateValue] = useForm(
    invoice ? 'put' : 'post',
    invoice ? route('invoices.update', invoice.id) : route('invoices.store'),
    invoiceFormData(props)
  );
  const { data, errors } = form;
  const client = clientCompanies.find(company => String(company.id) === data.client_company_id);
  const currency = client?.currency;
  const options = projects.filter(
    project => String(project.client_company_id) === data.client_company_id
  );
  const fixed = data.type === 'fixed_amount';
  const amountField = fixed ? 'fixed_amount' : 'hourly_rate';
  const selectedIds = new Set(data.tasks);
  const selected = projectTasks.flatMap(project =>
    project.tasks.filter(task => selectedIds.has(task.id))
  );
  const totals = invoiceTotals(data, selected, taxBasisPoints);
  const format = (amount: number | null | undefined) =>
    currency ? money(Number(amount), currency.code) : '—';

  function changeClient(value: string | null) {
    if (value === data.client_company_id) return;
    request.current?.abort();
    setProjectTasks([]);
    setStatus('idle');
    updateValue({
      ...data,
      client_company_id: value,
      projects: [],
      tasks: [],
      hourly_rate: '',
      fixed_amount: '',
    });
  }

  async function changeProjects(ids: string[]) {
    request.current?.abort();
    const first = options.find(project => String(project.id) === ids[0]);
    const rate = first?.rate || '';
    const retained = projectTasks.filter(project => ids.includes(String(project.id)));
    setProjectTasks(retained);
    updateValue({
      ...data,
      projects: ids,
      tasks: initialSelection(retained, projectTasks, data.tasks),
      hourly_rate: ids[0] === data.projects[0] ? data.hourly_rate : rate,
    });
    if (!ids.length) {
      setStatus('idle');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setStatus('loading');
    try {
      const response = await axios.get<{ projectTasks: BillableProject[] }>(
        route('invoices.tasks', { projectIds: ids, invoiceId: invoice?.id }),
        {
          signal: controller.signal,
        }
      );
      if (controller.signal.aborted) return;
      const loaded = response.data.projectTasks;
      const tasks = initialSelection(loaded, retained, data.tasks);
      setProjectTasks(loaded);
      updateValue('tasks', tasks);
      setStatus('ready');
    } catch {
      if (!controller.signal.aborted) setStatus('error');
    }
  }

  const ready = status === 'ready' && selected.length > 0 && !!currency && !form.processing;
  return (
    <form
      className={classes.page}
      onSubmit={event => (ready ? submit(event) : event.preventDefault())}
    >
      <Group
        justify='space-between'
        mb={20}
      >
        <Title>{invoice ? 'Edit invoice' : 'Create invoice'}</Title>
        <Button
          component={Link}
          href={route('invoices.index')}
          variant='default'
          className={classes.back}
          leftSection={
            <IconArrowLeft
              size={17}
              aria-hidden
            />
          }
        >
          Invoices
        </Button>
      </Group>
      <div className={classes.layout}>
        <div className={classes.editor}>
          <Card>
            <FormSection
              icon={IconFileInvoice}
              title='Invoice details'
            >
              <div className={classes.pair}>
                <Select
                  label='Client company'
                  placeholder='Select a client'
                  searchable
                  allowDeselect={false}
                  required
                  nothingFoundMessage='No matching clients with projects'
                  value={data.client_company_id}
                  onChange={changeClient}
                  data={clientCompanies.map(company => ({
                    value: String(company.id),
                    label: company.name,
                  }))}
                  error={
                    errors.client_company_id ||
                    (client && !currency
                      ? 'Set a currency for this client before invoicing.'
                      : null)
                  }
                />
                <TextInput
                  label='Invoice number'
                  required
                  value={data.number}
                  onChange={event => updateValue('number', event.currentTarget.value)}
                  error={errors.number}
                />
              </div>
              <MultiSelect
                label='Projects'
                searchable
                withAsterisk
                hidePickedOptions
                placeholder={
                  data.projects.length
                    ? undefined
                    : client
                      ? 'Select projects'
                      : 'Select a client first'
                }
                disabled={!options.length}
                nothingFoundMessage='No more projects'
                data={options.map(project => ({ value: String(project.id), label: project.name }))}
                value={data.projects}
                onChange={changeProjects}
                error={errors.projects}
              />
              <div className={classes.pair}>
                <Input.Wrapper
                  label='Billing method'
                  error={errors.type}
                >
                  <SegmentedControl
                    aria-label='Billing method'
                    fullWidth
                    data={billingOptions}
                    value={data.type}
                    onChange={value => updateValue('type', value)}
                  />
                </Input.Wrapper>
                <NumberInput
                  key={amountField}
                  label={fixed ? 'Fixed amount' : 'Hourly rate'}
                  required
                  allowNegative={false}
                  decimalScale={2}
                  fixedDecimalScale
                  hideControls
                  placeholder='0.00'
                  prefix={currency?.symbol}
                  value={data[amountField] === '' ? '' : data[amountField] / 100}
                  onChange={value =>
                    updateValue(amountField, value === '' ? '' : Math.round(Number(value) * 100))
                  }
                  error={errors[amountField]}
                />
              </div>
            </FormSection>
          </Card>
          <BillableTasks
            key={data.projects.join(',')}
            projects={projectTasks}
            status={status}
            retry={() => changeProjects(data.projects)}
            selected={selectedIds}
            onChange={ids => updateValue('tasks', ids)}
            error={errors.tasks}
            rate={data.hourly_rate}
            fixed={fixed}
            format={format}
          />
        </div>
        <div className={classes.summary}>
          <Card>
            <FormSection
              icon={IconReceipt}
              title='Invoice summary'
            >
              <dl className={classes.breakdown}>
                <div>
                  <dt>Payment due</dt>
                  <dd>{dueDate ? date(dueDate) : '—'}</dd>
                </div>
                <div>
                  <dt>Selected tasks</dt>
                  <dd>{selected.length}</dd>
                </div>
                {!fixed && (
                  <div>
                    <dt>Hourly work</dt>
                    <dd>
                      {Math.floor(totals.minutes / 60)}h {totals.minutes % 60}m
                    </dd>
                  </div>
                )}
              </dl>
              <dl
                className={classes.breakdown}
                aria-live='polite'
              >
                {totals.adjustment !== 0 && (
                  <div>
                    <dt>Hourly rounding adjustment</dt>
                    <dd>{format(totals.adjustment)}</dd>
                  </div>
                )}
                <div>
                  <dt>Subtotal</dt>
                  <dd>{format(totals.subtotal)}</dd>
                </div>
                <div>
                  <dt>Tax ({taxBasisPoints / 100}%)</dt>
                  <dd>{format(totals.tax)}</dd>
                </div>
                <div className={classes.total}>
                  <dt>Total {currency && <span>({currency.code})</span>}</dt>
                  <dd>{format(totals.total)}</dd>
                </div>
              </dl>
              <Textarea
                label='Invoice note'
                placeholder='Add an optional note for the client'
                autosize
                minRows={3}
                maxRows={6}
                value={data.note}
                onChange={event => updateValue('note', event.currentTarget.value)}
                error={errors.note}
              />
              <InvoiceDesign
                data={data}
                sample={!ready || !data.number.trim() || !data[amountField]}
                errors={errors}
                onApply={design => updateValue({ ...data, ...design })}
              />
              {status === 'ready' && !selected.length && (
                <Text
                  size='sm'
                  c='dimmed'
                  role='status'
                >
                  Select at least one billable task to save the invoice.
                </Text>
              )}
              <Button
                type='submit'
                size='md'
                fullWidth
                loading={form.processing}
                disabled={!ready}
                leftSection={
                  <IconCheck
                    size={18}
                    aria-hidden
                  />
                }
              >
                {invoice ? 'Update invoice' : 'Create invoice'}
              </Button>
            </FormSection>
          </Card>
        </div>
      </div>
    </form>
  );
}
InvoiceForm.layout = (page: React.ReactNode) => <Layout title='Create invoice'>{page}</Layout>;
export default InvoiceForm;
