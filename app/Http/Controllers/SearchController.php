<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $this->authorize('view tasks');
        $term = $request->validate(['q' => 'required|string|max:120'])['q'];
        $pattern = '%'.addcslashes($term, '\\%_').'%';
        $user = $request->user();
        $visible = fn ($tasks) => $tasks->visibleTo($user)
            ->whereIn('project_id', Project::visibleTo($user)->select('id'));

        $tasks = $visible(Task::query())->withoutGlobalScope('ordered')
            ->where(function ($query) use ($term, $pattern) {
                $query->whereLike('name', $pattern);
                if (preg_match('/^#?(\d+)$/', $term, $number)) {
                    $query->orWhere('number', $number[1]);
                }
            })
            ->with('project:id,name')->latest('id')->limit(10)
            ->get(['id', 'project_id', 'number', 'name']);

        $comments = [];
        if ($user->can('view comments')) {
            $comments = Comment::visibleTo($user)->whereHas('task', $visible)
                ->whereRaw("REGEXP_REPLACE(content, '<[^>]+>', '') LIKE ?", [$pattern])
                ->with(['task:id,number,name,project_id', 'task.project:id,name'])
                ->latest('id')->limit(10)->get()->map(fn (Comment $comment) => [
                    'id' => $comment->id,
                    'internal' => $comment->internal,
                    'excerpt' => Str::excerpt($comment->plainText(), $term, ['radius' => 45]) ?? Str::limit($comment->plainText(), 90),
                    'task' => $comment->task->only('id', 'number', 'name', 'project'),
                ]);
        }

        return response()->json([
            'tasks' => $tasks->map->only('id', 'number', 'name', 'project'),
            'comments' => $comments,
        ])->header('Cache-Control', 'private, no-store');
    }
}
