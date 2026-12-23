<?php

namespace App\Services\Invoice;

use Dompdf\Adapter\CPDF;
use Dompdf\Css\Color;
use Dompdf\Dompdf;
use Dompdf\FontMetrics;

final class InvoiceCanvas extends CPDF
{
    private array $footerLines;

    private string $dueDate;

    private array $design;

    public static function install(Dompdf $dompdf, Invoice $invoice): void
    {
        $paper = $dompdf->getPaperSize();
        $canvas = new self($paper, 'portrait', $dompdf);
        $canvas->dueDate = $invoice->getPayUntilDate();
        $canvas->footerLines = $invoice->footerLines();
        $canvas->design = $invoice->getCustomData();
        $options = $dompdf->getOptions();
        $pdf = new TaggedPdf($paper, $options->getFontCache(), $options->getTempDir());
        $canvas->_pdf = $pdf;
        $canvas->_pages = [$pdf->getFirstPageId()];

        $dompdf->setCanvas($canvas);
        $dompdf->getFontMetrics()->setCanvas($canvas);
        $dompdf->setCallbacks([
            ['event' => 'begin_page_render', 'f' => $pdf->beginPage(...)],
            ['event' => 'begin_frame', 'f' => $pdf->beginFrame(...)],
            ['event' => 'end_frame', 'f' => $pdf->endFrame(...)],
            ['event' => 'end_document', 'f' => $canvas->pageDetails(...)],
        ]);
    }

    private function pageDetails(int $page, int $count, CPDF $canvas, FontMetrics $fonts): void
    {
        if ($count > 1) {
            $font = $fonts->getFont('DejaVu Sans');
            $color = [0.23, 0.31, 0.39];
            $extra = 12 * (count($this->footerLines) - 1);
            $y = $page === 1 ? $canvas->get_height() - 35 - $extra : 26;
            $right = $canvas->get_width() - 36;
            $label = "Due $this->dueDate    ·    Page $page / $count";
            $x = $right - $fonts->getTextWidth($label, $font, 9);
            $issuerFont = $font;
            if ($page === 1) {
                $canvas->line(36, $y - 5, $right, $y - 5, [0.8, 0.84, 0.88], 0.6);
            } else {
                $template = $this->design['template'];
                $issuerFont = $template === 'classic' ? $fonts->getFont('DejaVu Serif') : $fonts->getFont('DejaVu Sans', 'bold');
                $rule = $y + 18 + $extra;
                $canvas->line(36, $rule, $right, $rule, Color::parse($this->design['primary_color']), 1);
                $start = $template === 'studio' ? ($canvas->get_width() - 58) / 2 : 36;
                $canvas->line($start, $rule, $start + 58, $rule, Color::parse($this->design['secondary_color']), 3);
            }
            foreach ($this->footerLines as $index => $text) {
                $canvas->text(36, $y + 12 * $index, $text, $index === 0 ? $issuerFont : $font, 9, $color);
            }
            $canvas->text($x, $y, $label, $font, 9, $color);
        }
        $this->_pdf->endPage();
    }
}
