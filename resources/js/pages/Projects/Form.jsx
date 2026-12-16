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

const ProjectForm = ({ item, dropdowns: { companies, users, currencies, groups = [] } }) => {
  const columns = groups.map(group => ({ value: String(group.id), label: group.name }));
  const mappedColumn = id => columns.find(column => column.value === String(id))?.value ?? null;
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('projects.update', item.id) : route('projects.store'),
    {
      ...(item && {
        _method: 'put',
        mcp_work_group_id: mappedColumn(item.mcp_work_group_id),
        mcp_review_group_id: mappedColumn(item.mcp_review_group_id),
      }),
      name: item?.name ?? '',
      description: item?.description || '',
      default_pricing_type: item?.default_pricing_type || PricingType.HOURLY,
      client_company_id: item?.client_company_id || '',
      rate: (item?.rate ?? 0) / 100,
      users: item?.users.map(i => i.id.toString()) ?? [],
    }
  );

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
      {item && (
        <>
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
            Choose where agents move tasks. A person still marks work complete.
          </Text>
          <SimpleGrid
            cols={{ base: 1, xs: 2 }}
            mt='sm'
          >
            {['mcp_work_group_id', 'mcp_review_group_id'].map((field, index) => (
              <Select
                key={field}
                label={index === 0 ? 'Work in progress' : 'Ready for review'}
                data={columns}
                clearable
                value={form.data[field]}
                onChange={value => updateValue(field, value)}
                placeholder='Skip move'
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
        </>
      )}
    </RecordForm>
  );
};
ProjectForm.layout = page => (
  <Layout title={route().current('projects.edit') ? 'Edit project' : 'Create project'}>{page}</Layout>
);
export default ProjectForm;
