import type { User, Named } from '@/types';
import { Contact, Email, Memberships } from '@/components/DirectoryCells';
import { IconBuilding } from '@tabler/icons-react';

export default function TableRow({ item }: { item: User & { companies: Named[] } }) {
  return (
    <>
      <Contact item={item} />
      <Email email={item.email} />
      <Memberships
        items={item.companies}
        icon={IconBuilding}
        editRoute={can('edit client company') && 'clients.companies.edit'}
        empty='No company'
      />
    </>
  );
}
