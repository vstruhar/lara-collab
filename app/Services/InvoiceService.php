<?php

namespace App\Services;

use App\Enums\PricingType;
use App\Models\ClientCompany;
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
        $name = str_replace(['/', '\\'], '-', $invoice->number.' - '.trim($invoice->clientCompany->name));
        $filename = $invoice->created_at->year.'/'.$invoice->id.'/'.mb_strcut($name, 0, 220);

        self::build($invoice, $ownerCompany, $tasks)->filename($filename)->save('invoices');
        $invoice->update(['filename' => $filename.'.pdf']);
    }

    public static function build(Invoice $invoice, OwnerCompany $ownerCompany, Collection $tasks): InvoiceGenerator
    {
        $clientCompany = $invoice->clientCompany;

        $owner = new Party([
            'name' => $ownerCompany->name,
            'phone' => $ownerCompany->phone,
            'address' => self::address($ownerCompany),
            'custom_fields' => [
                'business id' => $ownerCompany->business_id,
                'tax id' => $ownerCompany->tax_id,
                'vat' => $ownerCompany->tax > 0 ? $ownerCompany->vat : null,
            ],
        ]);

        $client = new Party([
            'name' => $clientCompany->name,
            'address' => self::address($clientCompany),
            'custom_fields' => [
                'business id' => $clientCompany->business_id,
                'tax id' => $clientCompany->tax_id,
                'vat' => $clientCompany->vat,
            ],
        ]);

        $projects = $tasks->groupBy('project_id');
        $tasks = $projects->collapse();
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

        return $pdf->series($invoice->number)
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
                ...$invoice->only(array_keys(Invoice::DEFAULT_DESIGN)),
                'show_project' => $projects->count() > 1,
                'iban' => $ownerCompany->iban,
                'swift' => $ownerCompany->swift,
                'tax_rate' => $ownerCompany->tax / 100,
            ])
            ->addItems($items);
    }

    private static function address(OwnerCompany|ClientCompany $company): string
    {
        return implode(', ', array_filter([
            $company->address,
            trim("$company->postal_code $company->city"),
            $company->country?->name,
        ]));
    }

    public static function sample(array $design): InvoiceGenerator
    {
        $pdf = InvoiceGenerator::make('invoice')
            ->type('default')
            ->series('INV-0042')
            ->serialNumberFormat('{SERIES}')
            ->dateFormat('F j, Y')
            ->payUntilDays(14)
            ->currencySymbol('$')->currencyCode('USD')->currencyFormat('{SYMBOL}{VALUE}')
            ->seller(new Party(['name' => 'Northline Studio', 'address' => 'Pearl District, Portland, OR']))
            ->buyer(new Party(['name' => 'Alder & Co.', 'address' => 'Capitol Hill, Seattle, WA']))
            ->totalTaxes(152)
            ->notes('Thank you for your business.')
            ->setCustomData($design + [
                'show_project' => false,
                'iban' => 'XX00 0000 0000 0000 0000',
                'swift' => 'DEMOXXXX',
                'tax_rate' => 8,
            ]);

        foreach (['Discovery workshop' => 3, 'Interface design' => 12, 'Prototype review' => 4] as $title => $hours) {
            $pdf->addItem(InvoiceItem::make($title)->pricingType(PricingType::HOURLY->value)
                ->units('hours')->quantity($hours)->pricePerUnit(100));
        }

        return $pdf;
    }
}
