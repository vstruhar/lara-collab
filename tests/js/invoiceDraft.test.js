import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialSelection, invoiceTotals } from '../../resources/js/pages/Invoices/invoiceDraft.js';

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
    subtotal: 21365,
    tax: 1763,
    total: 23128,
  });
});

test('fixed invoices charge the amount once regardless of tasks', () => {
  const data = { type: 'fixed_amount', fixed_amount: 9999, hourly_rate: 9500 };
  assert.deepEqual(invoiceTotals(data, [hourly, fixed], 0), {
    minutes: 20,
    subtotal: 9999,
    tax: 0,
    total: 9999,
  });
});
