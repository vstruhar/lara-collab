import { PricingType } from '../../utils/enums.js';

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

export function hours(minutes) {
  return Math.round((minutes / 60) * 100) / 100;
}

export function invoiceTotals(data, selected, taxBasisPoints) {
  let minutes = 0;
  let fixed = 0;
  for (const task of selected) {
    if (task.pricing_type === PricingType.HOURLY) minutes += Number(task.total_minutes);
    else fixed += Number(task.price);
  }
  // CreateInvoice rounds the combined hours before applying the rate and storing whole cents.
  const subtotal =
    data.type === 'fixed_amount'
      ? Number(data.fixed_amount)
      : Math.trunc(hours(minutes) * (data.hourly_rate / 100) * 100 + fixed);
  const tax = Math.round((subtotal * taxBasisPoints) / 10000);
  return { minutes, subtotal, tax, total: subtotal + tax };
}
