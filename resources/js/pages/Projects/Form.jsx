import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { MultiSelect, NumberInput, Select, TextInput, Textarea, SimpleGrid } from '@mantine/core';
import { PricingType } from '@/utils/enums';

const ProjectForm = ({ item, dropdowns: { companies, users, currencies } }) => {
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('projects.update', item.id) : route('projects.store'),
    {
      ...(item && { _method: 'put' }),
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
    </RecordForm>
  );
};
ProjectForm.layout = page => (
  <Layout title={page.props.item ? 'Edit project' : 'Create project'}>{page}</Layout>
);
export default ProjectForm;
