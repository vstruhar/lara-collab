<?php

namespace App\Http\Controllers;

use App\Actions\Invoice\SaveInvoice;
use App\Http\Requests\Invoice\StoreInvoiceRequest;
use App\Http\Requests\Invoice\UpdateInvoiceRequest;
use App\Http\Resources\Invoice\InvoiceResource;
use App\Models\ClientCompany;
use App\Models\Invoice;
use App\Models\OwnerCompany;
use App\Models\Project;
use App\Services\InvoiceService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InvoiceController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(Invoice::class, 'invoice');
    }

    public function index(Request $request): Response
    {
        $invoices = Invoice::searchByQueryString()
            ->with([
                'clientCompany' => fn ($query) => $query->withArchived()
                    ->select('id', 'name', 'currency_id', 'archived_at')
                    ->with('currency:id,code'),
                'createdByUser:id,name',
            ])
            ->when($request->filled('status'), fn ($query) => $query->where('status', $request->query('status')));

        if ($request->has('sort.name')) {
            $invoices->orderBy(
                ClientCompany::withArchived()->select('name')->whereColumn('client_companies.id', 'invoices.client_company_id'),
                $request->input('sort.name') === 'desc' ? 'desc' : 'asc'
            );
        } else {
            $invoices->sortByQueryString();
        }

        return Inertia::render('Invoices/Index', $this->directory($request, $invoices, InvoiceResource::class));
    }

    public function create()
    {
        return Inertia::render('Invoices/Create', [
            'nextNumber' => Invoice::getNextNumber(),
            'dueDate' => today()->addWeeks(2)->toDateString(),
            ...$this->formOptions(),
        ]);
    }

    public function store(StoreInvoiceRequest $request)
    {
        $data = $request->validated();
        $this->authorizeProjects($data);
        (new SaveInvoice)->save(new Invoice($request->user()->defaultInvoiceDesign()), $data);

        return redirect()->route('invoices.index')->success('Invoice created', 'A new invoice was successfully created.');
    }

    public function preview(StoreInvoiceRequest $request, ?Invoice $invoice = null)
    {
        if ($invoice) {
            $this->authorizeExistingProjects($invoice);
        } else {
            $invoice = new Invoice($request->user()->defaultInvoiceDesign());
        }

        $data = $request->validated();
        if ($request->boolean('sample')) {
            $pdf = InvoiceService::sample($data + $invoice->design());
        } else {
            $this->authorizeProjects($data);
            [$owner, $tasks] = (new SaveInvoice)->prepare($invoice, $data);
            $pdf = InvoiceService::build($invoice, $owner, $tasks);
        }

        return response()->json(['html' => $pdf->calculate()->toHtml()->with('preview', true)->render()])
            ->header('Cache-Control', 'private, no-store');
    }

    public function edit(Invoice $invoice)
    {
        $this->authorizeExistingProjects($invoice);
        $invoice->load('tasks:id,invoice_id,project_id');
        $selectedProjects = $invoice->tasks->pluck('project_id')->unique()->values();

        return Inertia::render('Invoices/Edit', [
            'invoice' => $invoice,
            'selectedProjects' => $selectedProjects,
            'projectTasks' => Project::whereKey($selectedProjects->all())
                ->withInvoiceTasksFor(auth()->user(), $invoice->id)->get(),
            'dueDate' => $invoice->due_date ?? $invoice->created_at->copy()->addWeeks(2)->toDateString(),
            ...$this->formOptions(),
        ]);
    }

    private function formOptions(): array
    {
        $projects = Project::visibleTo(auth()->user())->orderBy('name')->get(['id', 'name', 'client_company_id', 'rate']);

        return [
            'templates' => Invoice::TEMPLATES,
            'defaultDesign' => auth()->user()->defaultInvoiceDesign(),
            'taxBasisPoints' => (int) OwnerCompany::value('tax'),
            'projects' => $projects,
            'clientCompanies' => ClientCompany::whereKey($projects->pluck('client_company_id')->unique()->all())
                ->with(['currency'])
                ->orderBy('name')
                ->get(['id', 'name', 'currency_id']),
        ];
    }

    public function update(Invoice $invoice, UpdateInvoiceRequest $request)
    {
        $data = $request->validated();
        $this->authorizeProjects($data);
        $this->authorizeExistingProjects($invoice);
        (new SaveInvoice)->save($invoice, $data);

        return redirect()->route('invoices.index')->success('Invoice updated', 'The invoice was successfully updated.');
    }

    private function authorizeExistingProjects(Invoice $invoice): void
    {
        // Updating an invoice also detaches its previous tasks.
        $existingProjectIds = $invoice->tasks()->withoutGlobalScope('ordered')->distinct()->pluck('project_id');
        foreach (Project::withArchived()->whereKey($existingProjectIds->all())->get() as $project) {
            $this->authorize('view', $project);
        }
    }

    private function authorizeProjects(array $data): void
    {
        $projects = Project::whereKey($data['projects'])->get();

        if ($projects->count() !== count($data['projects'])) {
            throw ValidationException::withMessages(['projects' => 'Select valid invoice projects.']);
        }

        foreach ($projects as $project) {
            $this->authorize('view', $project);
        }

        if ($projects->contains(fn (Project $project) => $project->client_company_id !== (int) $data['client_company_id'])) {
            throw ValidationException::withMessages(['projects' => 'Select projects belonging to the invoice client.']);
        }
    }

    public function destroy(Invoice $invoice)
    {
        $invoice->archive();

        return redirect()->back()->success('Invoice archived', 'The invoice was successfully archived.');
    }

    public function restore(int $invoiceId)
    {
        $invoice = Invoice::withArchived()->findOrFail($invoiceId);

        $this->authorize('restore', $invoice);

        $invoice->unArchive();

        return redirect()->back()->success('Invoice restored', 'The restoring of the invoice was completed successfully.');
    }

    public function setStatus(Request $request, Invoice $invoice)
    {
        $this->authorize('changeStatus', $invoice);

        $request->validate(['status' => ['required', 'in:new,sent,paid']]);

        $invoice->update(['status' => $request->status]);

        return redirect()->back();
    }

    public function download(Invoice $invoice): StreamedResponse
    {
        $this->authorize('download', $invoice);

        $headers = [
            'Content-Description' => 'File Transfer',
            'Content-Type' => 'application/pdf',
        ];

        return Storage::drive('invoices')->download($invoice->filename, null, $headers);
    }

    public function pdf(Invoice $invoice): BinaryFileResponse
    {
        $this->authorize('print', $invoice);

        $filepath = Storage::drive('invoices')->path($invoice->filename);

        if (! File::exists($filepath)) {
            abort(404);
        }

        return response()->file($filepath, ['Cache-Control' => 'no-cache, must-revalidate']);
    }
}
