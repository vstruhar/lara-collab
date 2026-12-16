import Layout from '@/layouts/MainLayout';
import { InvoiceForm } from './Create';

function InvoiceEdit() {
  return <InvoiceForm />;
}

InvoiceEdit.layout = page => <Layout title='Edit invoice'>{page}</Layout>;
export default InvoiceEdit;
