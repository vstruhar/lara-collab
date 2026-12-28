<?php

namespace App\Http\Resources\Project;

use App\Services\InvoiceService;
use App\Services\PermissionService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'icon_color' => $this->icon_color,
            'icon_path' => $this->icon_path,
            'description' => $this->description,
            'budget' => $this->when($this->resource->hasAttribute('logged_minutes') && ($this->budget_hours || $this->budget_amount), fn () => [
                'hours' => $this->budget_hours ? (float) $this->budget_hours : null,
                'minutes' => (int) $this->logged_minutes,
                'amount' => $this->budget_amount,
                'charges' => (int) $this->fixed_charges + InvoiceService::hourlyAmount((int) $this->billable_minutes, (int) $this->rate),
                'currency' => $this->clientCompany->currency?->code,
            ]),
            'favorite' => $this->favorite,
            'client_company' => $this->clientCompany->only(['id', 'name']),
            'users_with_access' => PermissionService::usersWithAccessToProject($this),
            'all_tasks_count' => $this->all_tasks_count,
            'completed_tasks_count' => $this->completed_tasks_count,
            'overdue_tasks_count' => $this->overdue_tasks_count,
        ];
    }
}
