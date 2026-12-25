import type { Named, Label } from '@/types';
import { PricingType } from '../../utils/enums.ts';

export type Design = { template: string; primary_color: string; secondary_color: string };
export type Invoice = {
  id: number;
  number: string;
  status: 'new' | 'sent' | 'paid';
  amount: number;
  amount_with_tax: number | null;
  due_date: string | null;
  created_at: string;
  note: string | null;
  filename: string | null;
  client_company:
    (Named & { archived_at: string | null; currency: { code: string } | null }) | null;
};
type PricedTask = {
  id: number;
  pricing_type: string;
  total_minutes?: number | string | null;
  price?: number | null;
};
export type BillableTask = Named &
  PricedTask & {
    number: number;
    project_id: number;
    archived_at: string | null;
    completed_at: string;
    labels: Label[];
  };
export type BillableProject = Named & { tasks: BillableTask[] };
type Billing = { type: string; hourly_rate: number | ''; fixed_amount?: number | '' };
type InitialData = {
  invoice?: Partial<Design & Invoice & Billing> & {
    tasks: { id: number }[];
    client_company_id?: number;
  };
  selectedProjects?: number[];
  projectTasks?: BillableProject[];
  projects?: (Named & { client_company_id: number; rate: number | null })[];
  nextNumber?: string;
  defaultDesign?: Design;
};
export type InvoicePage = InitialData & {
  defaultDesign: Design;
  templates: string[];
  taxBasisPoints: number;
  dueDate: string | null;
  projects: (Named & { client_company_id: number; rate: number | null })[];
  clientCompanies: (Named & { currency: { code: string; symbol: string } | null })[];
};
export type Draft = Design &
  Billing & {
    number: string;
    client_company_id: string | null;
    projects: string[];
    tasks: number[];
    fixed_amount: number | '';
    note: string;
  };

export function invoiceFormData({
  invoice,
  selectedProjects = [],
  projectTasks = [],
  projects = [],
  nextNumber,
  defaultDesign,
}: InitialData): Draft {
  const project = projects.find(item => item.id === selectedProjects[0]);
  return {
    template: invoice?.template ?? defaultDesign?.template ?? '',
    primary_color: invoice?.primary_color ?? defaultDesign?.primary_color ?? '',
    secondary_color: invoice?.secondary_color ?? defaultDesign?.secondary_color ?? '',
    number: invoice?.number ?? nextNumber ?? '',
    client_company_id: invoice
      ? String(invoice.client_company_id)
      : project
        ? String(project.client_company_id)
        : '',
    projects: selectedProjects.map(String),
    tasks: invoice?.tasks.map(task => task.id) ?? initialSelection(projectTasks, [], []),
    type: invoice?.type ?? 'default',
    hourly_rate: invoice ? (invoice.hourly_rate ?? '') : project?.rate || '',
    fixed_amount: invoice?.type === 'fixed_amount' ? (invoice.amount ?? '') : '',
    note: invoice?.note ?? '',
  };
}

export function initialSelection(
  projects: { tasks: PricedTask[] }[],
  previousProjects: { tasks: PricedTask[] }[],
  selected: number[]
) {
  const previousIds = new Set(
    previousProjects.flatMap(project => project.tasks.map(task => task.id))
  );
  const selectedIds = new Set(selected);
  return projects.flatMap(project =>
    project.tasks
      .filter(task => {
        if (previousIds.has(task.id)) return selectedIds.has(task.id);
        return task.pricing_type === PricingType.HOURLY
          ? Number(task.total_minutes) > 0
          : task.price != null && task.price >= 0;
      })
      .map(task => task.id)
  );
}

export function hourlyAmount(minutes: number | string | null | undefined, rate: number | '') {
  const hundredths = Math.round((Number(minutes) * 100) / 60);
  return Math.round((hundredths * Number(rate)) / 100);
}

export function invoiceTotals(data: Billing, selected: PricedTask[], taxBasisPoints: number) {
  let minutes = 0;
  let fixed = 0;
  let hourlyLines = 0;
  for (const task of selected) {
    if (task.pricing_type === PricingType.HOURLY) {
      minutes += Number(task.total_minutes);
      hourlyLines += hourlyAmount(task.total_minutes, data.hourly_rate);
    } else fixed += Number(task.price);
  }
  const fixedInvoice = data.type === 'fixed_amount';
  const hourly = hourlyAmount(minutes, data.hourly_rate);
  const subtotal = fixedInvoice ? Number(data.fixed_amount) : hourly + fixed;
  const adjustment = fixedInvoice ? 0 : hourly - hourlyLines;
  const tax = Math.round((subtotal * taxBasisPoints) / 10000);
  return { minutes, adjustment, subtotal, tax, total: subtotal + tax };
}
