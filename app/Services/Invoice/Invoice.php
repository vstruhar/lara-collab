<?php

namespace App\Services\Invoice;

use App\Enums\Invoice as InvoiceEnum;
use Barryvdh\DomPDF\Facade\Pdf;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Exceptions\ImageException;
use Intervention\Image\ImageManager;
use LaravelDaily\Invoices\Invoice as InvoiceBase;

class Invoice extends InvoiceBase
{
    protected string $type;

    public function __construct($name = '')
    {
        parent::__construct($name);
        $this->currencyThousandsSeparator(',');
    }

    public function footerLines(): array
    {
        $issuer = $this->seller->name;
        $number = $this->getSerialNumber();

        // Allow for wide glyphs and the due date on the first line of an A4 footer.
        if (mb_strlen($issuer.$number) <= 30) {
            return ["$issuer    ·    $number"];
        }

        return [(string) str($issuer)->limit(29, '…'), ...mb_str_split($number, 54)];
    }

    public function getLogo(): string
    {
        // Center the artwork when an uploaded logo has uneven white margins.
        try {
            $image = ImageManager::usingDriver(Driver::class)->decodePath($this->logo);
            if (! $image->isAnimated() && imagecolorat($image->core()->native(), 0, 0) === 0xFFFFFF) {
                $image->scaleDown(width: 800)->trim();
                if ($image->width() > 1 && $image->height() > 1) {
                    return (string) $image->encodeUsingFileExtension('png')->toDataUri();
                }
            }
        } catch (ImageException $e) {
            report($e);
        }

        return parent::getLogo();
    }

    public function render(): self
    {
        if ($this->pdf) {
            return $this;
        }

        $this->beforeRender();
        $pdf = Pdf::setOptions(['enable_php' => false] + $this->options)
            ->setPaper($this->paperOptions['size'], $this->paperOptions['orientation'])
            ->loadHTML($this->toHtml()->render());
        InvoiceCanvas::install($pdf->getDomPDF(), $this);
        $this->output = $pdf->output();
        $this->pdf = $pdf;

        return $this;
    }

    public static function inkOn(string $color): string
    {
        // WCAG relative luminance where black overtakes white for contrast.
        [$r, $g, $b] = array_map(function ($channel) {
            $value = hexdec($channel) / 255;

            return $value <= 0.04045 ? $value / 12.92 : (($value + 0.055) / 1.055) ** 2.4;
        }, str_split(substr($color, 1), 2));

        return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b > 0.179 ? '#000000' : '#ffffff';
    }

    public function type(string $type): self
    {
        $this->type = $type;

        return $this;
    }

    public function isFixedAmount(): bool
    {
        return $this->type === InvoiceEnum::TYPE_FIXED_AMOUNT->value;
    }
}
