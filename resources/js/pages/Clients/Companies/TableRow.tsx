import type { Company, Named } from '@/types';
import { Contact, Email, Memberships } from '@/components/DirectoryCells';
import { IconBuilding, IconUser } from '@tabler/icons-react';

export default function TableRow({ item }: { item: Company & { clients: Named[] } }) {
  return (
    <>
      <Contact
        item={item}
        icon={IconBuilding}
      />
      <Email email={item.email} />
      <Memberships
        items={item.clients}
        icon={IconUser}
        editRoute={can('edit client user') && 'clients.users.edit'}
        empty='No clients'
      />
    </>
  );
}
