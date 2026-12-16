<?php

namespace App\Http\Controllers;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Foundation\Validation\ValidatesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller as BaseController;

class Controller extends BaseController
{
    use AuthorizesRequests, ValidatesRequests;

    protected function directory(Request $request, Builder $query, string $resource): array
    {
        $counts = [
            'active' => (clone $query)->count(),
            'archived' => (clone $query)->onlyArchived()->count(),
        ];
        $archived = $request->has('archived');
        $total = $counts[$archived ? 'archived' : 'active'];
        $perPage = 12;
        // Archiving the last row on a page may remove that page.
        $page = min($request->integer('page', 1), (int) ceil($total / $perPage));

        return [
            'counts' => $counts,
            'items' => $resource::collection(
                $query->when($archived, fn ($query) => $query->onlyArchived())
                    ->orderBy('id')
                    ->paginate($perPage, page: max(1, $page), total: $total)
            ),
        ];
    }

    protected function afterForm(string $index): RedirectResponse
    {
        if (request()->header('X-Modal-Form') && str_starts_with(request()->header('referer', ''), url('/').'/')) {
            return redirect()->back();
        }

        return redirect()->route($index);
    }
}
