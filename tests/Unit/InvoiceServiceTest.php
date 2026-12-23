<?php

use App\Services\Invoice\Invoice;
use App\Services\InvoiceService;

it('rounds minutes to hundredths of an hour before rounding the charge to cents', function (int $minutes, int $rate, int $amount) {
    expect(InvoiceService::hourlyAmount($minutes, $rate))->toBe($amount);
})->with([
    'no work' => [0, 5000, 0],
    'one minute' => [1, 10000, 200],
    'half cent rounds up' => [30, 101, 51],
    'one hour plus a minute' => [61, 5000, 5100],
    'maximum rate' => [60, 4294967295, 4294967295],
]);

it('keeps text legible against light and dark invoice colors', function () {
    expect(Invoice::inkOn('#ffff00'))->toBe('#000000')
        ->and(Invoice::inkOn('#0000ff'))->toBe('#ffffff');
});
