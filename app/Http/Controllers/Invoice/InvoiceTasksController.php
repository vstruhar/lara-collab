<?php

namespace App\Http\Controllers\Invoice;

use App\Http\Controllers\Controller;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InvoiceTasksController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $projectIds = $request->get('projectIds', []);

        $projects = Project::whereIn('id', $projectIds)
            ->withInvoiceTasksFor($request->user(), $request->integer('invoiceId'))
            ->get();

        foreach ($projects as $project) {
            $this->authorize('view', $project);
        }

        return response()->json(['projectTasks' => $projects]);
    }
}
