import type { Company, Named, Option } from '@/types';
import RecordForm from '@/components/RecordForm';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { Fieldset, Group, MultiSelect, Select, TextInput } from '@mantine/core';

const ClientCompanyForm = ({
  item,
  dropdowns: { clients, countries, currencies },
  clientId,
}: {
  item?: Company & { clients: Named[] };
  dropdowns: { clients: Option[]; countries: Option[]; currencies: Option[] };
  clientId?: string;
}) => {
  const [form, submit, updateValue] = useForm(
    'post',
    item ? route('clients.companies.update', item.id) : route('clients.companies.store'),
    {
      ...(item && { _method: 'put' }),
      name: item?.name ?? '',
      address: item?.address || '',
      postal_code: item?.postal_code || '',
      city: item?.city || '',
      country_id: (item?.country_id || '') as string | number | null,
      currency_id: (item?.currency_id || '') as string | number | null,
      email: item?.email || '',
      phone: item?.phone || '',
      web: item?.web || '',
      iban: item?.iban || '',
      swift: item?.swift || '',
      business_id: item?.business_id || '',
      tax_id: item?.tax_id || '',
      vat: item?.vat || '',
      clients: item?.clients.map(i => i.id.toString()) ?? (clientId ? [clientId] : []),
    }
  );

  return (
    <RecordForm
      resource='clients.companies'
      item={item}
      form={form}
      submit={submit}
    >
      <TextInput
        label='Name'
        placeholder='Company name'
        required
        value={form.data.name}
        onChange={e => updateValue('name', e.target.value)}
        error={form.errors.name}
      />

      <Select
        label='Default currency'
        placeholder='Select currency'
        required
        mt='md'
        searchable={true}
        value={form.data.currency_id?.toString()}
        onChange={value => updateValue('currency_id', value)}
        data={currencies}
        error={form.errors.currency_id}
      />

      <MultiSelect
        label='Clients'
        placeholder='Select clients'
        required
        mt='md'
        value={form.data.clients}
        onChange={values => updateValue('clients', values)}
        data={clients}
        error={form.errors.clients}
      />

      <Fieldset
        legend='Location'
        mt='xl'
      >
        <TextInput
          label='Address'
          placeholder='Address'
          value={form.data.address}
          onChange={e => updateValue('address', e.target.value)}
          error={form.errors.address}
        />

        <Group grow>
          <TextInput
            label='Postal code'
            placeholder='Postal code'
            mt='md'
            value={form.data.postal_code}
            onChange={e => updateValue('postal_code', e.target.value)}
            error={form.errors.postal_code}
          />

          <TextInput
            label='City'
            placeholder='City'
            mt='md'
            value={form.data.city}
            onChange={e => updateValue('city', e.target.value)}
            error={form.errors.city}
          />
        </Group>

        <Select
          label='Country'
          placeholder='Select country'
          mt='md'
          searchable={true}
          value={form.data.country_id?.toString()}
          onChange={value => updateValue('country_id', value)}
          data={countries}
          error={form.errors.country_id}
        />
      </Fieldset>

      <Fieldset
        legend='Details'
        mt='xl'
      >
        <TextInput
          label='Business ID'
          placeholder='Business ID'
          value={form.data.business_id}
          onChange={e => updateValue('business_id', e.target.value)}
          error={form.errors.business_id}
        />

        <TextInput
          label='Tax ID'
          placeholder='Tax ID'
          mt='md'
          value={form.data.tax_id}
          onChange={e => updateValue('tax_id', e.target.value)}
          error={form.errors.tax_id}
        />

        <TextInput
          label='VAT'
          placeholder='VAT'
          mt='md'
          value={form.data.vat}
          onChange={e => updateValue('vat', e.target.value)}
          error={form.errors.vat}
        />
      </Fieldset>

      <Fieldset
        legend='Finance'
        mt='xl'
      >
        <TextInput
          label='IBAN'
          placeholder='IBAN'
          value={form.data.iban}
          onChange={e => updateValue('iban', e.target.value)}
          error={form.errors.iban}
        />

        <TextInput
          label='SWIFT'
          placeholder='SWIFT'
          mt='md'
          value={form.data.swift}
          onChange={e => updateValue('swift', e.target.value)}
          error={form.errors.swift}
        />
      </Fieldset>

      <Fieldset
        legend='Contact'
        mt='xl'
      >
        <Group grow>
          <TextInput
            label='Email'
            placeholder='Email'
            value={form.data.email}
            onChange={e => updateValue('email', e.target.value)}
            error={form.errors.email}
          />

          <TextInput
            label='Phone'
            placeholder='Phone'
            value={form.data.phone}
            onChange={e => updateValue('phone', e.target.value)}
            error={form.errors.phone}
          />
        </Group>

        <TextInput
          label='Web'
          placeholder='Web'
          mt='md'
          value={form.data.web}
          onChange={e => updateValue('web', e.target.value)}
          error={form.errors.web}
        />
      </Fieldset>
    </RecordForm>
  );
};
ClientCompanyForm.layout = (page: React.ReactElement<{ item?: unknown }>) => (
  <Layout title={page.props.item ? 'Edit company' : 'Create company'}>{page}</Layout>
);
export default ClientCompanyForm;
