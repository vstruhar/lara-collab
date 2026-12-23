import { PricingType } from '../../utils/enums.js';

export function invoiceFormData({ invoice, selectedProjects = [], nextNumber, defaultDesign }) {
  return {
    template: invoice?.template ?? defaultDesign?.template,
    primary_color: invoice?.primary_color ?? defaultDesign?.primary_color,
    secondary_color: invoice?.secondary_color ?? defaultDesign?.secondary_color,
    number: invoice?.number ?? nextNumber,
    client_company_id: invoice ? String(invoice.client_company_id) : '',
    projects: selectedProjects.map(String),
    tasks: invoice?.tasks.map(task => task.id) ?? [],
    type: invoice?.type ?? 'default',
    hourly_rate: invoice?.hourly_rate ?? '',
    fixed_amount: invoice?.type === 'fixed_amount' ? invoice.amount : '',
    note: invoice?.note ?? '',
  };
}

export function initialSelection(projects, previousProjects, selected) {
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

export function hourlyAmount(minutes, rate) {
  const hundredths = Math.round((minutes * 100) / 60);
  return Math.round((hundredths * rate) / 100);
}

export function invoiceTotals(data, selected, taxBasisPoints) {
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
