import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialSelection,
  invoiceFormData,
  invoiceTotals,
} from '../../resources/js/pages/Invoices/invoiceDraft.ts';

const hourly = { id: 1, pricing_type: 'hourly', total_minutes: '20' };
const fixed = { id: 2, pricing_type: 'fixed', price: 15000 };
const unlogged = { id: 3, pricing_type: 'hourly', total_minutes: null };

test('invoice tasks default to priced work and preserve manual choices across project changes', () => {
  const first = { tasks: [hourly, fixed, unlogged] };
  const second = { tasks: [{ ...hourly, id: 4 }] };
  assert.deepEqual(initialSelection([first], [], []), [1, 2]);
  assert.deepEqual(initialSelection([first, second], [first], [2, 3]), [2, 3, 4]);
  assert.deepEqual(initialSelection([second], [first, second], [2, 3, 4]), [4]);
  assert.deepEqual(initialSelection([], [first], [1]), []);
});

test('by-task pricing rounds combined hours and uses fractional company tax', () => {
  const data = { type: 'default', hourly_rate: 9500 };
  assert.deepEqual(invoiceTotals(data, [hourly, hourly, fixed, unlogged], 825), {
    minutes: 40,
    adjustment: 95,
    subtotal: 21365,
    tax: 1763,
    total: 23128,
  });
});

test('fixed invoices charge the amount once regardless of tasks', () => {
  const data = { type: 'fixed_amount', fixed_amount: 9999, hourly_rate: 9500 };
  assert.deepEqual(invoiceTotals(data, [hourly, fixed], 0), {
    minutes: 20,
    adjustment: 0,
    subtotal: 9999,
    tax: 0,
    total: 9999,
  });
});

test('editing retains the billed tasks and rate without selecting newly available work', () => {
  const original = { tasks: [hourly, fixed] };
  const data = invoiceFormData({
    invoice: { client_company_id: 3, type: 'default', tasks: [hourly], hourly_rate: 9500 },
    selectedProjects: [2],
  });
  assert.deepEqual(data.projects, ['2']);
  assert.equal(data.client_company_id, '3');
  assert.equal(data.hourly_rate, 9500);
  assert.deepEqual(initialSelection([original], [original], data.tasks), [hourly.id]);
});

test('a negative adjustment reconciles individual charges with combined time', () => {
  const minute = { ...hourly, total_minutes: 1 };
  const totals = invoiceTotals({ type: 'default', hourly_rate: 9500 }, [minute, minute], 0);
  assert.equal(totals.adjustment, -95);
  assert.equal(totals.subtotal, 285);
});

test('hourly work rounds to the nearest cent without losing whole cents', () => {
  for (const [minutes, rate, expected] of [
    [11, 9500, 1710],
    [30, 1001, 501],
    [1, 9999, 200],
  ]) {
    const totals = invoiceTotals(
      { type: 'default', hourly_rate: rate },
      [{ ...hourly, total_minutes: minutes }],
      0
    );
    assert.equal(totals.subtotal, expected);
  }
});

test('new invoices use the default design and edits retain the saved template and colors', () => {
  const defaultDesign = {
    template: 'classic',
    primary_color: '#193451',
    secondary_color: '#107568',
  };
  const saved = { template: 'ledger', primary_color: '#faac34', secondary_color: '#142536' };
  const draft = invoiceFormData({ defaultDesign });
  const edit = invoiceFormData({ defaultDesign, invoice: { tasks: [], ...saved } });
  for (const field of Object.keys(defaultDesign) as (keyof typeof defaultDesign)[]) {
    assert.equal(draft[field], defaultDesign[field]);
    assert.equal(edit[field], saved[field]);
  }
});

test('unbilled project shortcut preselects the client, rate and chargeable work', () => {
  const project = { id: 7, name: 'Website', rate: 4500, client_company_id: 5 };
  const data = invoiceFormData({
    selectedProjects: [7],
    projects: [project],
    projectTasks: [
      {
        ...project,
        tasks: [hourly, unlogged].map(item => ({
          ...item,
          name: 'Work',
          number: item.id,
          project_id: 7,
          labels: [],
          completed_at: '2026-01-02',
          archived_at: null,
        })),
      },
    ],
  });
  assert.equal(data.client_company_id, '5');
  assert.equal(data.hourly_rate, 4500);
  assert.deepEqual(data.tasks, [hourly.id]);
});
