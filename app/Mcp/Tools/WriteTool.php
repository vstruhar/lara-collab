<?php

namespace App\Mcp\Tools;

use App\Mcp\Access;
use App\Mcp\TaskData;
use App\Models\Project;
use App\Models\Task;
use App\Services\RichTextSanitizer;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;
use Laravel\Sanctum\PersonalAccessToken;

abstract class WriteTool extends ProjectTool
{
    protected const bool WITH_ARCHIVED = false;

    public function shouldRegister(): bool
    {
        $token = auth()->user()?->currentAccessToken();

        return $token instanceof PersonalAccessToken && $token->can('mcp:write');
    }

    public function schema(JsonSchema $schema): array
    {
        return $this->taskFields($schema) + [
            'request_id' => $schema->string()->description('New UUID for each operation. Reuse unchanged on retry.')->required(),
            'version' => $schema->string()->description('Latest task version from get_task or a write result.')->required(),
        ];
    }

    final protected function execute(Request $request): array
    {
        Gate::allowIf($this->shouldRegister());
        $request->validate(['request_id' => 'required|uuid']);

        $outcome = DB::transaction(function () use ($request) {
            // Serialize retries on this connection before looking up or creating the receipt.
            $token = $request->user()->tokens()->lockForUpdate()->findOrFail($request->user()->currentAccessToken()->id);
            Gate::allowIf($token->can('mcp:write') && ! $token->expires_at?->isPast());
            $project = Access::project($request->get('project_id'));
            $task = $request->has('task_id') ? Access::task($project, $request->get('task_id'), true, static::WITH_ARCHIVED) : null;
            $this->authorizeWrite($project, $task, $request);

            $key = ['token_id' => $token->id, 'tool' => $this->name(), 'request_id' => $request->get('request_id')];
            $input = $request->all();
            ksort($input);
            $hash = hash('sha256', json_encode($input, JSON_THROW_ON_ERROR));
            $receipt = DB::table('mcp_write_receipts')->where($key)->first();
            if ($receipt) {
                if ($receipt->input_hash !== $hash) {
                    throw ValidationException::withMessages(['request_id' => 'Use a fresh UUID for a different operation.']);
                }
                $result = json_decode($receipt->result, true, flags: JSON_THROW_ON_ERROR);
            } else {
                if ($task && $request->has('version')) {
                    // Board edits can change a checklist row without updating the parent.
                    $task->load(['subtasks' => fn ($query) => $query->lockForUpdate()]);
                    if (TaskData::version($task) !== $request->get('version')) {
                        throw ValidationException::withMessages(['version' => 'Task changed. Read it again before deciding whether to proceed.']);
                    }
                }
                if (! Task::isAuditingEnabled() || Task::isAuditingDisabled()) {
                    throw ValidationException::withMessages(['history' => 'Task history must be enabled for MCP writes.']);
                }
                $result = $this->write($request, $project, $task);
                DB::table('mcp_write_receipts')->insert($key + [
                    'input_hash' => $hash, 'result' => json_encode($result, JSON_THROW_ON_ERROR),
                    'expires_at' => now()->addDay(),
                ]);
            }

            $current = Access::task($project, $result['task_id'], withArchived: static::WITH_ARCHIVED)->load(TaskData::RELATIONS);

            return $result + ['replayed' => (bool) $receipt, 'task' => TaskData::details($current)];
        });
        if ($outcome['replayed'] || ($outcome['move'] ?? '') === 'skipped') {
            Log::info('MCP write outcome', [
                'tool' => $this->name(), 'user_id' => $request->user()->id,
                'task_id' => $outcome['task_id'], 'replayed' => $outcome['replayed'], 'move' => $outcome['move'] ?? null,
            ]);
        }

        return $outcome;
    }

    protected function clean(string $value, string $field): string
    {
        $text = RichTextSanitizer::cleanStored($value);
        if (trim(strip_tags($text)) === '') {
            throw ValidationException::withMessages([$field => 'Provide non-empty content within the allowed length.']);
        }

        return $text;
    }

    abstract protected function authorizeWrite(Project $project, ?Task $task, Request $request): void;

    abstract protected function write(Request $request, Project $project, ?Task $task): array;
}
