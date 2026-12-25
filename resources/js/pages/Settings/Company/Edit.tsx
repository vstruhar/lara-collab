import type { Company, Option } from '@/types';
import Card from '@/components/Card';
import FormSection from '@/components/FormSection';
import useForm from '@/hooks/useForm';
import Layout from '@/layouts/MainLayout';
import { usePage } from '@inertiajs/react';
import {
  Button,
  FileButton,
  Group,
  NumberInput,
  Select,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  IconBuilding,
  IconBuildingBank,
  IconCheck,
  IconFileInvoice,
  IconId,
  IconLock,
  IconMail,
  IconMapPin,
  IconPhoto,
  IconUpload,
} from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import classes from './Edit.module.css';

function CompanyLogo({
  src,
  file,
  onChange,
  error,
  disabled,
  processing,
}: {
  src: string | null;
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  disabled: boolean;
  processing: boolean;
}) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file || !image.current) return;
    const url = URL.createObjectURL(file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const logo = file || src;
  return (
    <div className={classes.logo}>
      <div className={classes.preview}>
        {logo ? (
          <img
            alt='Company logo'
            ref={image}
            src={file ? undefined : (src ?? undefined)}
          />
        ) : (
          <IconPhoto
            size={28}
            aria-label='No company logo'
          />
        )}
      </div>
      {!disabled && (
        <div>
          <Group gap={6}>
            <FileButton
              key={file?.name}
              disabled={processing}
              accept='image/png,image/jpeg'
              onChange={onChange}
            >
              {props => (
                <Button
                  {...props}
                  variant='default'
                  size='sm'
                  leftSection={
                    <IconUpload
                      size={16}
                      aria-hidden
                    />
                  }
                >
                  {logo ? 'Change logo' : 'Upload logo'}
                </Button>
              )}
            </FileButton>
            {file && (
              <Button
                variant='subtle'
                size='compact-sm'
                disabled={processing}
                onClick={() => onChange(null)}
              >
                Undo
              </Button>
            )}
          </Group>
          <Text
            size='xs'
            c='dimmed'
            mt={7}
          >
            PNG or JPG · 15:4 (240 × 64 px) · 12 MB max
          </Text>
          {error && (
            <Text
              size='sm'
              c='var(--danger)'
              role='alert'
            >
              {error}
            </Text>
          )}
        </div>
      )}
    </div>
  );
}

type OwnerCompany = Company & { logo: string | null; tax: number };
function companyData(item: OwnerCompany) {
  return {
    _method: 'put',
    logo: null as File | null,
    name: item.name || '',
    address: item.address || '',
    postal_code: item.postal_code || '',
    city: item.city || '',
    country_id: item.country_id?.toString() ?? null,
    currency_id: item.currency_id?.toString() ?? null,
    email: item.email || '',
    phone: item.phone || '',
    web: item.web || '',
    iban: item.iban || '',
    swift: item.swift || '',
    business_id: item.business_id || '',
    tax_id: item.tax_id || '',
    vat: item.vat || '',
    tax: (item.tax / 100 || 0) as string | number,
  };
}

const CompanyEdit = () => {
  const {
    item,
    dropdowns: { countries, currencies },
  } = usePage<{ item: OwnerCompany; dropdowns: { countries: Option[]; currencies: Option[] } }>()
    .props;
  const [form, submit, updateValue] = useForm(
    'post',
    route('settings.company.update'),
    companyData(item)
  );
  const editable = can('edit owner company');
  const field = <K extends keyof typeof form.data>(name: K) => ({
    disabled: !editable || form.processing,
    value: form.data[name],
    error: form.errors[name],
    onChange: (value: (typeof form.data)[K]) => updateValue(name, value),
  });
  const input = (
    name: Exclude<keyof typeof form.data, 'logo' | 'country_id' | 'currency_id' | 'tax'>
  ) => ({
    ...field(name),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => updateValue(name, e.currentTarget.value),
  });

  function save(event: React.FormEvent<HTMLFormElement>) {
    if (!editable || form.processing) return event.preventDefault();
    submit(event, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: ({ props }) => {
        const saved = companyData(props.item as OwnerCompany);
        form.setDefaults(saved);
        form.setData(saved);
      },
    });
  }

  return (
    <form
      className={classes.page}
      onSubmit={save}
    >
      <div className={classes.layout}>
        <Title>My company</Title>
        <Card>
          <FormSection
            icon={IconBuilding}
            title='Company profile'
          >
            <CompanyLogo
              src={item.logo}
              file={form.data.logo}
              onChange={value => updateValue('logo', value)}
              error={form.errors.logo}
              processing={form.processing}
              disabled={!editable}
            />
            <TextInput
              label='Company name'
              autoComplete='organization'
              required
              {...input('name')}
            />
          </FormSection>
          <FormSection
            icon={IconMapPin}
            title='Registered address'
          >
            <div className={classes.location}>
              <TextInput
                label='Street address'
                autoComplete='street-address'
                {...input('address')}
              />
              <TextInput
                label='City'
                autoComplete='address-level2'
                {...input('city')}
              />
            </div>
            <div className={classes.location}>
              <Select
                label='Country'
                placeholder='Select country'
                searchable
                nothingFoundMessage='No matching countries'
                data={countries}
                {...field('country_id')}
              />
              <TextInput
                label='Postal code'
                autoComplete='postal-code'
                {...input('postal_code')}
              />
            </div>
          </FormSection>
          <FormSection
            icon={IconMail}
            title='Contact details'
          >
            <div className={classes.pair}>
              <TextInput
                label='Email'
                inputMode='email'
                autoComplete='email'
                {...input('email')}
              />
              <TextInput
                label='Phone'
                type='tel'
                autoComplete='tel'
                {...input('phone')}
              />
            </div>
            <TextInput
              label='Website'
              inputMode='url'
              autoComplete='url'
              {...input('web')}
            />
          </FormSection>
        </Card>
        <Card>
          <FormSection
            icon={IconId}
            title='Business registration'
          >
            <TextInput
              label='Business ID'
              {...input('business_id')}
            />
            <div className={classes.pair}>
              <TextInput
                label='Tax ID'
                {...input('tax_id')}
              />
              <TextInput
                label='VAT number'
                {...input('vat')}
              />
            </div>
          </FormSection>
          <FormSection
            icon={IconBuildingBank}
            title='Bank details'
          >
            <TextInput
              label='IBAN'
              spellCheck={false}
              {...input('iban')}
            />
            <TextInput
              label='SWIFT / BIC'
              spellCheck={false}
              {...input('swift')}
            />
          </FormSection>
          <FormSection
            icon={IconFileInvoice}
            title='Invoice defaults'
          >
            <div className={classes.location}>
              <Select
                label='Default currency'
                placeholder='Select currency'
                required
                searchable
                nothingFoundMessage='No matching currencies'
                allowDeselect={false}
                data={currencies}
                {...field('currency_id')}
              />
              <NumberInput
                label='Tax rate'
                required
                allowNegative={false}
                clampBehavior='strict'
                decimalScale={2}
                fixedDecimalScale
                suffix='%'
                {...field('tax')}
              />
            </div>
            <Text
              size='sm'
              c='dimmed'
            >
              New invoices use this tax rate and the client’s currency.
            </Text>
          </FormSection>
        </Card>
        <div className={classes.actions}>
          {editable ? (
            <>
              {form.isDirty && (
                <Button
                  variant='default'
                  disabled={form.processing}
                  onClick={() => form.resetAndClearErrors()}
                >
                  Discard changes
                </Button>
              )}
              <Button
                type='submit'
                loading={form.processing}
                leftSection={
                  <IconCheck
                    size={17}
                    aria-hidden
                  />
                }
              >
                Save changes
              </Button>
            </>
          ) : (
            <Text
              size='sm'
              c='dimmed'
            >
              <IconLock
                size={16}
                aria-hidden
              />
              View only
            </Text>
          )}
        </div>
      </div>
    </form>
  );
};
CompanyEdit.layout = (page: React.ReactNode) => <Layout title='My company'>{page}</Layout>;
export default CompanyEdit;
