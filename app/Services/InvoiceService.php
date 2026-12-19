<?php

namespace App\Services;

use App\Enums\PricingType;
use App\Models\Invoice;
use App\Models\OwnerCompany;
use App\Services\Invoice\Invoice as InvoiceGenerator;
use App\Services\Invoice\InvoiceItem;
use Illuminate\Support\Collection;
use LaravelDaily\Invoices\Classes\Party;

class InvoiceService
{
    public static function hourlyAmount(int $minutes, int $rate): int
    {
        // Bill combined hours to two decimals, then round the charge to whole cents.
        $hundredths = intdiv($minutes * 100 + 30, 60);

        return intdiv($hundredths * $rate + 50, 100);
    }

    public static function generate(Invoice $invoice, OwnerCompany $ownerCompany, Collection $tasks): void
    {
        $clientCompany = $invoice->clientCompany;

        $owner = new Party([
            'name' => $ownerCompany->name,
            'phone' => $ownerCompany->phone,
            'address' => "$ownerCompany->address, $ownerCompany->postal_code $ownerCompany->city, {$ownerCompany->country?->name}",
            'custom_fields' => [
                'business id' => $ownerCompany->business_id,
                'tax id' => $ownerCompany->tax_id,
                'vat' => $ownerCompany->tax > 0 ? $ownerCompany->vat : null,
            ],
        ]);

        $client = new Party([
            'name' => $clientCompany->name,
            'address' => "$clientCompany->address, $clientCompany->postal_code $clientCompany->city, {$clientCompany->country?->name}",
            'custom_fields' => [
                'business id' => $clientCompany->business_id,
                'tax id' => $clientCompany->tax_id,
                'vat' => $clientCompany->vat,
            ],
        ]);

        $items = [];

        if ($invoice->isFixedAmount()) {
            foreach ($tasks as $index => $task) {
                $items[] = InvoiceItem::make($task->name, $task->project->name)
                    ->pricePerUnit($index === 0 ? $invoice->amount / 100 : 0)
                    ->quantity(1);
            }
        } else {
            $lineTotal = 0;
            foreach ($tasks as $task) {
                $item = InvoiceItem::make($task->name, $task->project->name)
                    ->pricingType($task->pricing_type->value);
                if ($task->isFixedPrice()) {
                    $charge = (int) $task->fixed_price;
                    $item->pricePerUnit($charge / 100);
                } else {
                    $minutes = (int) $task->total_minutes;
                    $charge = self::hourlyAmount($minutes, $invoice->hourly_rate);
                    $item->pricePerUnit($invoice->hourly_rate / 100)
                        ->quantity(round($minutes / 60, 2))
                        ->units('hours');
                }
                $items[] = $item->subTotalPrice($charge / 100);
                $lineTotal += $charge;
            }
            if ($lineTotal !== $invoice->amount) {
                $items[] = InvoiceItem::make('Hourly rounding adjustment')
                    ->pricingType(PricingType::FIXED->value)
                    ->pricePerUnit(($invoice->amount - $lineTotal) / 100);
            }
        }

        $name = str_replace(['/', '\\'], '-', $invoice->number.' - '.trim($client->name));
        $filename = $invoice->created_at->year.'/'.$invoice->id.'/'.mb_strcut($name, 0, 220);

        $pdf = InvoiceGenerator::make('invoice');

        if ($ownerCompany->tax > 0) {
            $pdf->totalTaxes(($invoice->amount_with_tax - $invoice->amount) / 100);
        }
        if (! empty($ownerCompany->logo)) {
            $pdf->logo(public_path($ownerCompany->logo));
        }
        if (! empty($invoice->note)) {
            $pdf->notes($invoice->note);
        }

        $pdf->series($invoice->number)
            ->serialNumberFormat('{SERIES}')
            ->totalAmount($invoice->amount / 100)
            ->type($invoice->type)
            ->seller($owner)
            ->buyer($client)
            ->date($invoice->created_at)
            ->dateFormat('F j, Y')
            ->payUntilDays($invoice->due_date
                ? (int) $invoice->created_at->copy()->startOfDay()->diffInDays($invoice->due_date)
                : 14)
            ->currencySymbol($clientCompany->currency->symbol)
            ->currencyCode($clientCompany->currency->code)
            ->currencyDecimals(max(2, $clientCompany->currency->decimals))
            ->currencyFormat('{SYMBOL}{VALUE}')
            ->setCustomData([
                'show_project' => $tasks->pluck('project_id')->unique()->count() > 1,
                'iban' => $ownerCompany->iban,
                'swift' => $ownerCompany->swift,
                'tax_rate' => $ownerCompany->tax / 100,
            ])
            ->filename($filename)
            ->addItems($items)
            ->save('invoices');

        $invoice->update(['filename' => $filename.'.pdf']);
    }
}
