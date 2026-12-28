import type { Named, Option, Project, ProjectIdentity } from '@/types';
import ProjectIconInput from './ProjectIconInput';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import {
  MultiSelect,
  NumberInput,
  Select,
  TextInput,
  Textarea,
  SimpleGrid,
  Text,
} from '@mantine/core';
import { PricingType } from '@/utils/enums';

const workflowFields = {
  mcp_work_group_id: 'Work in progress',
  mcp_review_group_id: 'Ready for review',
  mcp_done_group_id: 'Done',
};

type Workflow = keyof typeof workflowFields;
type ProjectProps = {
  item?: Project &
    ProjectIdentity &
    Record<Workflow, number | null> & {
      description: string | null;
      client_company_id: number;
      rate: number | null;
      budget_hours: string | null;
      budget_amount: number | null;
      users: Named[];
    };
  workflowDefaults: Record<Workflow, string | null>;
  dropdowns: {
    companies: Option[];
    users: Option[];
    currencies: { symbol: string; client_companies: { id: number }[] }[];
    groups: { name: string; id?: number }[];
  };
};
const ProjectForm = ({
  item,
  workflowDefaults,
  dropdowns: { companies, users, currencies, groups },
}: ProjectProps) => {
  const columns = groups.map(group => ({
    value: String(group.id ?? group.name),
    label: group.name,
  }));
  const mappedColumn = (id: number | null) =>
    columns.find(column => column.value === String(id))?.value ?? null;
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('projects.update', item.id) : route('projects.store'),
    {
      ...(item
        ? {
            _method: 'put',
            mcp_work_group_id: mappedColumn(item.mcp_work_group_id),
            mcp_review_group_id: mappedColumn(item.mcp_review_group_id),
            mcp_done_group_id: mappedColumn(item.mcp_done_group_id),
          }
        : workflowDefaults),
      name: item?.name ?? '',
      icon: null as File | string | null,
      description: item?.description || '',
      default_pricing_type: (item?.default_pricing_type || PricingType.HOURLY) as string | null,
      client_company_id: (item?.client_company_id || '') as string | number | null,
      budget_hours: (item?.budget_hours || '') as number | string,
      budget_amount: (item?.budget_amount ? item.budget_amount / 100 : '') as number | string,
      rate: ((item?.rate ?? 0) / 100) as number | string,
      users: item?.users.map(i => i.id.toString()) ?? [],
    }
  );

  // Multipart requests omit empty arrays, so send an explicit clear when removing all users.
  form.transform(data => ({ ...data, users: data.users.length ? data.users : null }));

  const currencySymbol = currencies.find(currency =>
    currency.client_companies.some(
      company => String(company.id) === String(form.data.client_company_id)
    )
  )?.symbol;

  const pricingTypes = [
    { value: PricingType.HOURLY, label: 'Hourly' },
    { value: PricingType.FIXED, label: 'Fixed' },
  ];

  return (
    <RecordForm
      resource='projects'
      item={item}
      form={form}
      submit={submit}
    >
      <TextInput
        label='Name'
        placeholder='Project name'
        required
        value={form.data.name}
        onChange={e => updateValue('name', e.target.value)}
        error={form.errors.name}
      />

      <ProjectIconInput
        project={item}
        value={form.data.icon}
        onChange={icon => updateValue('icon', icon)}
        error={form.errors.icon}
      />

      <Textarea
        label='Description'
        placeholder='Project description'
        mt='md'
        autosize
        minRows={4}
        maxRows={8}
        error={form.errors.description}
        value={form.data.description}
        onChange={e => updateValue('description', e.target.value)}
      />

      <Select
        label='Company requesting work'
        placeholder='Select company'
        required
        mt='md'
        value={form.data.client_company_id?.toString()}
        onChange={value => updateValue('client_company_id', value)}
        data={companies}
        error={form.errors.client_company_id}
      />

      <MultiSelect
        label='Grant access to users'
        placeholder='Select users'
        mt='md'
        searchable
        value={form.data.users}
        onChange={values => updateValue('users', values)}
        data={users}
        error={form.errors.users}
      />

      <SimpleGrid
        cols={{ base: 1, xs: 2 }}
        spacing='md'
        mt='md'
      >
        <Select
          label='Default pricing type'
          placeholder='Select pricing type'
          required

          value={form.data.default_pricing_type}
          onChange={value => updateValue('default_pricing_type', value)}
          data={pricingTypes}
          error={form.errors.default_pricing_type}
        />

        <NumberInput
          label='Hourly rate'

          allowNegative={false}
          clampBehavior='strict'
          decimalScale={2}
          fixedDecimalScale={true}
          prefix={currencySymbol}
          value={form.data.rate}
          onChange={value => updateValue('rate', value)}
          error={form.errors.rate}
        />
      </SimpleGrid>
      <Text
        mt='lg'
        fw={600}
      >
        Project budget
      </Text>
      <Text
        size='sm'
        c='dimmed'
      >
        Hours include all logged time. Charges include billable hours at the project rate and
        billable fixed prices, including archived work.
      </Text>
      <SimpleGrid
        cols={{ base: 1, xs: 2 }}
        mt='sm'
      >
        <NumberInput
          label='Hours budget'
          placeholder='No limit'
          suffix=' h'
          decimalScale={2}
          allowNegative={false}
          value={form.data.budget_hours}
          onChange={value => updateValue('budget_hours', value)}
          error={form.errors.budget_hours}
        />
        <NumberInput
          label='Billing budget'
          placeholder='No limit'
          prefix={currencySymbol}
          decimalScale={2}
          fixedDecimalScale
          allowNegative={false}
          value={form.data.budget_amount}
          onChange={value => updateValue('budget_amount', value)}
          error={form.errors.budget_amount}
        />
      </SimpleGrid>
      <Text
        mt='lg'
        fw={600}
      >
        MCP workflow
      </Text>
      <Text
        size='sm'
        c='dimmed'
      >
        Moving a task to the Done column doesn’t mark it complete.
      </Text>
      <SimpleGrid
        cols={{ base: 1, xs: 3 }}
        spacing='xs'
        mt='sm'
      >
        {(Object.entries(workflowFields) as [Workflow, string][]).map(([field, label]) => (
          <Select
            key={field}
            label={label}
            data={columns}
            clearable
            value={form.data[field]}
            onChange={value => updateValue(field, value)}
            placeholder={field === 'mcp_done_group_id' ? 'Not set' : 'Skip move'}
            error={form.errors[field]}
          />
        ))}
      </SimpleGrid>
      {(!form.data.mcp_work_group_id || !form.data.mcp_review_group_id) && (
        <Text
          mt='xs'
          size='sm'
          c='orange.8'
        >
          Agents skip moves for unavailable columns and continue posting updates.
        </Text>
      )}
    </RecordForm>
  );
};
ProjectForm.layout = (page: React.ReactNode) => (
  <Layout title={route().current('projects.edit') ? 'Edit project' : 'Create project'}>
    {page}
  </Layout>
);
export default ProjectForm;
