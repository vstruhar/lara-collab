<?php

namespace App\Services\Invoice;

use Dompdf\Cpdf;
use Dompdf\Frame;

/**
 * Dompdf's CPDF backend has no structure tree. Add tags while the HTML frames
 * still identify each piece of text, before CPDF compresses the page streams.
 */
final class TaggedPdf extends Cpdf
{
    private int $root;

    private int $document;

    private array $parents = [];

    private array $frames = [];

    public function __construct(array $paper, string $fontCache, string $tempDir)
    {
        parent::__construct($paper, true, $fontCache, $tempDir);
        $this->root = ++$this->numObj;
        $this->objects[$this->root] = ['t' => 'structure', 'children' => []];
        $this->document = $this->element('Document', $this->root);
    }

    private function element(string $role, int $parent): int
    {
        $id = ++$this->numObj;
        $this->objects[$id] = [
            't' => 'structure', 'role' => $role, 'parent' => $parent,
            'page' => $this->currentPage, 'children' => [],
        ];
        $this->objects[$parent]['children'][] = "$id 0 R";

        return $id;
    }

    public function beginPage(): void
    {
        $this->frames = [];
        $this->parents[$this->currentPage] = [];
        // Borders, repeated page furniture and the redundant seller logo are decorative.
        $this->objects[$this->currentContents]['c'] .= "\n/Artifact BMC\n";
    }

    public function beginFrame(Frame $frame): void
    {
        $parent = $this->frames[$frame->get_parent()?->get_id()] ?? $this->document;
        $parentRole = $this->objects[$parent]['role'];
        $node = $frame->get_node();
        $role = match ($node->nodeName) {
            'h1', 'h2', 'p' => strtoupper($node->nodeName),
            'table' => $node->getAttribute('role') === 'presentation' ? null : 'Table',
            'tr' => $parentRole === 'Table' ? 'TR' : null,
            'td', 'th' => $parentRole === 'TR' ? strtoupper($node->nodeName) : null,
            default => null,
        };
        $this->frames[$frame->get_id()] = $role ? $this->element($role, $parent) : $parent;

        if (! $frame->is_text_node() || trim($node->nodeValue) === '') {
            return;
        }

        if ($parentRole === 'Document') {
            $parent = $this->element('P', $parent);
        }

        $index = count($this->parents[$this->currentPage]);
        $this->parents[$this->currentPage][] = "$parent 0 R";
        $this->objects[$parent]['children'][] = $index;
        $this->objects[$this->currentContents]['c'] .= "\nEMC\n/Span << /MCID $index >> BDC\n";
    }

    public function endFrame(Frame $frame): void
    {
        if ($frame->is_text_node() && trim($frame->get_node()->nodeValue) !== '') {
            $this->objects[$this->currentContents]['c'] .= "\nEMC\n/Artifact BMC\n";
        }
    }

    public function endPage(): void
    {
        $this->objects[$this->currentContents]['c'] .= "\nEMC\n";
    }

    protected function o_structure($id, $action): string
    {
        $node = $this->objects[$id];
        $children = implode(' ', $node['children']);
        if ($id === $this->root) {
            $nums = '';
            foreach ($this->parents as $page => $refs) {
                $nums .= $page.' ['.implode(' ', $refs).'] ';
            }
            $info = "/Type /StructTreeRoot /ParentTree << /Nums [$nums] >>";
        } else {
            $info = "/Type /StructElem /S /{$node['role']} /P {$node['parent']} 0 R /Pg {$node['page']} 0 R";
            if ($node['role'] === 'TH') {
                $info .= ' /A << /O /Table /Scope /Column >>';
            }
        }

        return "\n$id 0 obj\n<< $info /K [$children] >>\nendobj";
    }

    protected function o_catalog($id, $action, $options = '')
    {
        $output = parent::o_catalog($id, $action, $options);

        return $action === 'out' ? str_replace('/Type /Catalog',
            "/Type /Catalog /Lang (en) /MarkInfo << /Marked true >> /StructTreeRoot $this->root 0 R", $output) : $output;
    }

    protected function o_page($id, $action, $options = '')
    {
        $output = parent::o_page($id, $action, $options);

        return $action === 'out' ? str_replace('/Type /Page', "/Type /Page /StructParents $id", $output) : $output;
    }
}
