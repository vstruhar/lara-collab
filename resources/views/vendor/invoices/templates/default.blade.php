@php
    $data = $invoice->getCustomData();
    $template = $data['template'];
    $primary = $data['primary_color'];
    $secondary = $data['secondary_color'];
    $onPrimary = $invoice::inkOn($primary);
    $onSecondary = $invoice::inkOn($secondary);
    $heading = $onPrimary === '#ffffff' ? $primary : '#172334';
    $hours = !$invoice->isFixedAmount() && $invoice->hasItemUnits;
    $total = $invoice->formatCurrency($invoice->total_amount);
    $number = $invoice->getSerialNumber();
    $ledger = $template === 'ledger';
    $wideReference = $ledger && mb_strlen($number) > 18;
    $bank = $data['iban'] || $data['swift'];
    $extraLines = count($invoice->footerLines()) - 1;
    $shortNote = mb_strlen($invoice->notes ?? '') <= 65 && !str_contains($invoice->notes ?? '', "\n");
    // Even Ledger fits at most 23 single-line rows on a continuation page.
    $keepTogether = $data['show_project']
        ? $invoice->items->countBy('projectName')->filter(fn ($rows) => $rows <= 23)
        : [];
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Invoice {{ $number }}</title>
    <meta name="author" content="{{ $invoice->seller->name }}">
    <style>
        @page { margin: {{ 62 + 12 * $extraLines }}pt 36pt 36pt; }
        @page :first { margin: 33pt 36pt {{ 50 + 12 * $extraLines }}pt; }
        body {
            margin: {{ isset($preview) ? '33pt 36pt 50pt' : '0' }};
            color: #172334;
            font: 10.5pt/1.25 "DejaVu Sans", sans-serif;
            overflow-wrap: break-word;
            word-wrap: break-word;
        }
        h1, h2 { margin: 0; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { text-align: left; padding: 0; vertical-align: top; }
        .right { text-align: right; }
        .muted { color: #4c5b6c; }
        .label, .items th {
            font-size: 9pt;
            font-weight: bold;
            letter-spacing: 0.55pt;
            text-transform: uppercase;
        }
        .mast td { vertical-align: middle; }
        h1 { font-size: 30pt; line-height: 1.1; color: {{ $heading }}; }
        .serial { font-size: 12pt; font-weight: bold; margin-top: 3pt; }
        .logo { max-width: 133pt; max-height: 42pt; vertical-align: middle; }
        .dates { margin-top: 16pt; }
        .dates td { padding: 9pt 0; }
        .dates .label { margin-bottom: 3pt; font-size: 9pt; color: #47596b; }
        .due, .reference strong { font-size: 13pt; font-weight: bold; color: {{ $heading }}; }
        .balance { font-size: {{ mb_strlen($total) > 13 ? 12 : (mb_strlen($total) > 11 ? 15 : 20) }}pt; font-weight: bold; }
        .parties { margin: 22pt 0; }
        .parties td { padding-right: 14pt; }
        .parties td + td { padding: 0 0 0 14pt; }
        h2.label { color: {{ $heading }}; margin-bottom: 5pt; }
        .company { font-size: 12pt; font-weight: bold; margin: 0 0 3pt; }
        .items th, .items td { padding: 8pt 5pt; }
        .items td { border-bottom: 0.65pt solid #d5dfe6; }
        .items th { color: {{ $heading }}; border-bottom: 1.5pt solid {{ $primary }}; }
        .items .hours { width: 12%; }
        .items .money { width: {{ mb_strlen($total) > 12 ? 20 : 18 }}%; }
        .items .project { width: 21%; }
        .items thead tr { page-break-after: avoid; }
        .items .same-project { page-break-before: avoid; }
        .summary { margin-top: 20pt; page-break-inside: avoid; }
        .payment { width: 50%; padding: 5pt 12pt 0 0; font-size: 11.5pt; }
        .payment .reference { margin: 7pt 0 0; }
        .payment .due { margin-top: 3pt; }
        .totals td { padding: 5pt 7pt; }
        .totals td:first-child { width: 40%; }
        .grand td {
            border-top: 2pt solid {{ $secondary }};
            color: {{ $heading }};
            padding: 9pt 7pt;
            font-weight: bold;
            vertical-align: middle;
        }
        .notes { margin-top: 20pt; padding-top: 11pt; border-top: 0.75pt solid #d5dfe6; }
        .notes h2 { page-break-after: avoid; }

        .classic .mast { border-top: 3pt solid {{ $primary }}; }
        .classic .mast td { padding: 13pt 0 3pt; }
        .classic h1 { font: 34pt/1.1 "DejaVu Serif", Georgia, serif; }
        .classic .dates { border-top: 1.5pt solid {{ $secondary }}; border-bottom: 0.75pt solid #b8c3cc; }
        .classic .items td:first-child, .classic .items th:first-child { padding-left: 0; }
        .classic .items .right:last-child, .classic .totals .right { padding-right: 0; }
        .classic .grand td { border-bottom: 1pt solid {{ $primary }}; }

        .modern .mast { border-bottom: 5pt solid {{ $secondary }}; }
        .modern .mast td { padding: 15pt; background: {{ $primary }}; color: {{ $onPrimary }}; }
        .modern .mast .brand { width: 35%; text-align: center; background: white; }
        .modern h1 { color: {{ $onPrimary }}; }
        .modern .parties td { border-left: 3pt solid {{ $secondary }}; padding-left: 12pt; }
        .modern .items th { background: {{ $primary }}; color: {{ $onPrimary }}; }
        .modern .grand td { background: {{ $secondary }}; color: {{ $onSecondary }}; }
        .modern .notes.panel { background: #f2f5f8; padding: 12pt; border: none; }

        .studio .mast { text-align: center; }
        .studio h1 { text-transform: uppercase; letter-spacing: 6pt; font-size: 23pt; margin: 8pt 0; }
        .studio .serial { letter-spacing: 1pt; }
        .studio .mark { margin: 12pt auto 0; width: 46pt; border-top: 4pt solid {{ $secondary }}; }
        .studio .dates { margin-top: 7pt; }
        .studio .dates td { text-align: center; }
        .studio .parties td + td, .studio .payment + td { border-left: 1.5pt solid {{ $secondary }}; padding-left: 17pt; }
        .studio .items th { border-top: 1pt solid {{ $primary }}; border-bottom-width: 1pt; letter-spacing: 1pt; }
        .studio .grand td { background: {{ $primary }}; color: {{ $onPrimary }}; border: none; }
        .studio .notes { border: none; text-align: center; padding: 0 28pt; }
        .studio .notes h2 { border-top: 2pt solid {{ $secondary }}; width: 58pt; margin: 0 auto 6pt; padding-top: 9pt; }

        .ledger .mast td { padding: 12pt; }
        .ledger .mast td:first-child { border-left: 5pt solid {{ $primary }}; }
        .ledger .brand { width: 30%; text-align: center; }
        .ledger .logo { max-width: 115pt; }
        .ledger .mast .amount { width: 36%; background: {{ $secondary }}; color: {{ $onSecondary }}; }
        .ledger h1 { font-size: 22pt; }
        .ledger .dates td, .ledger .items td, .ledger .items th, .ledger .totals td {
            border: 0.75pt solid #c7d1da;
            padding: 7pt 5pt;
        }
        .ledger .items th { background: {{ $primary }}; color: {{ $onPrimary }}; }
        .ledger .items tr.alternate td, .ledger .grand td { background: #f2f5f8; }
        .ledger .grand td { border-top: 2pt solid {{ $primary }}; }
    </style>
</head>
<body class="{{ $template }}">
    @if ($template === 'studio')
        <div class="mast">
            @if ($invoice->logo)
                <img class="logo" src="{{ $invoice->getLogo() }}" alt="">
            @endif
            <h1>Invoice</h1>
            <div class="serial">{{ $number }}</div>
            <div class="mark"></div>
        </div>
    @else
        <table class="mast" role="presentation">
            <tr>
                <td>
                    <h1>Invoice</h1>
                    @if (($invoice->logo || $ledger) && !$wideReference)
                        <div class="serial">{{ $number }}</div>
                    @endif
                </td>
                @if ($invoice->logo)
                    <td class="brand right">
                        <img class="logo" src="{{ $invoice->getLogo() }}" alt="">
                    </td>
                @endif
                @if ($ledger)
                    <td class="amount right">
                        <div class="label">Total ({{ $invoice->currency_code }})</div>
                        <div class="balance">{{ $total }}</div>
                    </td>
                @elseif (!$invoice->logo)
                    <td class="right">
                        <div class="label">Invoice number</div>
                        <div class="serial">{{ $number }}</div>
                    </td>
                @endif
            </tr>
        </table>
    @endif

    <table class="dates" role="presentation">
        <tr>
            <td><div class="label">Issued</div>{{ $invoice->getDate() }}</td>
            <td><div class="label">Payment due</div><div class="due">{{ $invoice->getPayUntilDate() }}</div></td>
            @if ($ledger && !$wideReference)
                <td class="right">
                    <div class="label">Payment reference</div>
                    <div class="due">{{ $number }}</div>
                </td>
            @elseif (!$ledger)
                <td class="right">
                    <div class="label">Total ({{ $invoice->currency_code }})</div>
                    <div class="balance">{{ $total }}</div>
                </td>
            @endif
        </tr>
        @if ($wideReference)
            <tr>
                <td colspan="2">
                    <div class="label">Payment reference</div>
                    <div class="due">{{ $number }}</div>
                </td>
            </tr>
        @endif
    </table>

    <table class="parties" role="presentation">
        <tr>
            @foreach (['From' => $invoice->seller, 'Bill to' => $invoice->buyer] as $label => $party)
                <td>
                    <h2 class="label">{{ $label }}</h2>
                    <p class="company">{{ $party->name }}</p>
                    @if ($party->address)
                        <div>{{ $party->address }}</div>
                    @endif
                    @if ($party->phone)
                        <div>Phone: {{ $party->phone }}</div>
                    @endif
                    @foreach ($party->custom_fields as $key => $value)
                        @if ($value)
                            <div>{{ $key === 'vat' ? 'VAT' : str($key)->replace('id', 'ID')->ucfirst() }}: {{ $value }}</div>
                        @endif
                    @endforeach
                </td>
            @endforeach
        </tr>
    </table>

    <table class="items" aria-label="Invoice items">
        <thead>
            <tr>
                <th scope="col">Description</th>
                @if ($data['show_project'])
                    <th scope="col" class="project">Project</th>
                @endif
                @if ($hours)
                    <th scope="col" class="hours right">Hours</th>
                    <th scope="col" class="money right">Rate</th>
                @endif
                @unless ($invoice->isFixedAmount())
                    <th scope="col" class="money right">Amount</th>
                @endunless
            </tr>
        </thead>
        <tbody>
            @foreach ($invoice->items as $item)
                <tr @class([
                    'alternate' => $loop->even,
                    'same-project' => isset($keepTogether[$item->projectName]) && !$loop->first
                        && $item->projectName === $invoice->items[$loop->index - 1]->projectName,
                ])>
                    <td>
                        {{ $item->title }}
                        @if ($item->description)
                            <div class="muted">{{ $item->description }}</div>
                        @endif
                    </td>
                    @if ($data['show_project'])
                        <td>{{ $item->projectName }}</td>
                    @endif
                    @if ($hours)
                        <td class="right">{{ $item->isFixedPrice() ? '—' : $item->quantity }}</td>
                        <td class="right">{{ $item->isFixedPrice() ? '—' : $invoice->formatCurrency($item->price_per_unit) }}</td>
                    @endif
                    @unless ($invoice->isFixedAmount())
                        <td class="right">{{ $invoice->formatCurrency($item->sub_total_price) }}</td>
                    @endunless
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="summary" role="presentation">
        <tr>
            <td class="payment">
                <h2 class="label">{{ $bank ? 'Bank transfer' : 'Payment details' }}</h2>
                @if ($data['iban'])
                    <div>IBAN: {{ $data['iban'] }}</div>
                @endif
                @if ($data['swift'])
                    <div>SWIFT: {{ $data['swift'] }}</div>
                @endif
                <p class="reference">Payment reference: <strong>{{ $number }}</strong></p>
                <div class="due">Due {{ $invoice->getPayUntilDate() }}</div>
            </td>
            <td>
                <table class="totals" role="presentation">
                    @if ($invoice->hasItemOrInvoiceTax())
                        <tr>
                            <td>Subtotal</td>
                            <td class="right">{{ $invoice->formatCurrency($invoice->taxable_amount) }}</td>
                        </tr>
                        <tr>
                            <td>Tax ({{ $data['tax_rate'] }}%)</td>
                            <td class="right">{{ $invoice->formatCurrency($invoice->total_taxes) }}</td>
                        </tr>
                    @endif
                    <tr class="grand">
                        <td>Total ({{ $invoice->currency_code }})</td>
                        <td class="right">{{ $total }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
    @if ($invoice->notes)
        <div @class(['notes', 'panel' => $template === 'modern' && !$shortNote])>
            <h2 class="label">Notes</h2>
            {!! nl2br(e($invoice->notes)) !!}
        </div>
    @endif
</body>
</html>
