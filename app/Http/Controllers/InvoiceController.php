<?php

namespace App\Http\Controllers;

use App\Actions\Invoice\CreateInvoice;
use App\Actions\Invoice\UpdateInvoice;
use App\Http\Requests\Invoice\StoreInvoiceRequest;
use App\Http\Requests\Invoice\UpdateInvoiceRequest;
use App\Http\Resources\Invoice\InvoiceResource;
use App\Models\ClientCompany;
use App\Models\Currency;
use App\Models\Invoice;
use App\Models\OwnerCompany;
use App\Models\Project;
use App\Models\Task;
use App\Services\InvoiceService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
            'taxBasisPoints' => (int) OwnerCompany::value('tax'),
            'dueDate' => today()->addWeeks(2)->toDateString(),
            'projects' => Project::orderBy('name')->get(['id', 'name', 'client_company_id', 'rate']),
            'clientCompanies' => ClientCompany::has('projects')
                ->with(['currency'])
                ->orderBy('name')
                ->get(['id', 'name', 'currency_id']),
            'dropdowns' => [
                'clientCompanies' => ClientCompany::dropdownValues(['hasProjects']),
                'currencies' => Currency::dropdownValues(),
            ],
        ]);
    }

    public function store(StoreInvoiceRequest $request)
    {
        $data = $request->validated();
        $this->authorizeTaskSelection($request, $data);

        $invoice = (new CreateInvoice)->create($data);

        InvoiceService::generate($invoice);

        return redirect()->route('invoices.index')->success('Invoice created', 'A new invoice was successfully created.');
    }

    public function edit(Invoice $invoice)
    {
        return Inertia::render('Invoices/Edit', [
            'invoice' => $invoice->load('tasks:id,invoice_id'),
            'projects' => Project::orderBy('name')->get(['id', 'name', 'client_company_id', 'rate']),
            'selectedProjects' => DB::table('tasks')
                ->where('invoice_id', $invoice->id)
                ->groupBy('project_id')
                ->get(['project_id'])
                ->pluck('project_id'),
            'clientCompanies' => ClientCompany::has('projects')
                ->with(['currency'])
                ->orderBy('name')
                ->get(['id', 'name', 'currency_id']),
            'dropdowns' => [
                'clientCompanies' => ClientCompany::dropdownValues(['hasProjects']),
                'currencies' => Currency::dropdownValues(),
            ],
        ]);
    }

    public function update(Invoice $invoice, UpdateInvoiceRequest $request)
    {
        $data = $request->validated();
        $this->authorizeTaskSelection($request, $data);

        // Updating an invoice also detaches its previous tasks.
        $existingProjectIds = $invoice->tasks()->withoutGlobalScope('ordered')->distinct()->pluck('project_id');
        foreach (Project::withArchived()->whereKey($existingProjectIds->all())->get() as $project) {
            $this->authorize('view', $project);
        }

        $invoice = (new UpdateInvoice)->update($invoice, $data);

        InvoiceService::generate($invoice);

        return redirect()->route('invoices.index')->success('Invoice updated', 'The invoice was successfully updated.');
    }

    private function authorizeTaskSelection(Request $request, array $data): void
    {
        $projects = Project::whereKey($data['projects'])->get();

        if ($projects->count() !== count($data['projects'])) {
            throw ValidationException::withMessages(['projects' => 'Select valid invoice projects.']);
        }

        foreach ($projects as $project) {
            $this->authorize('view', $project);
        }

        $taskCount = Task::query()
            ->visibleTo($request->user())
            ->whereIn('project_id', $projects->modelKeys())
            ->whereKey($data['tasks'])
            ->count();

        if ($taskCount !== count($data['tasks'])) {
            throw ValidationException::withMessages(['tasks' => 'Select tasks from the selected projects.']);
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
