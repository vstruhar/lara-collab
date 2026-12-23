<?php

namespace App\Mcp\Tools;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tool;

abstract class ProjectTool extends Tool
{
    public function name(): string
    {
        return Str::snake(class_basename($this));
    }

    public function schema(JsonSchema $schema): array
    {
        return ['project_id' => $schema->integer()->required()];
    }

    protected function taskFields(JsonSchema $schema): array
    {
        return [
            'project_id' => $schema->integer()->required(),
            'task_id' => $schema->integer()->description('Database ID, not the displayed task number.')->required(),
        ];
    }

    protected function page($query, int $page, callable $map, int $size = 25): array
    {
        $rows = $query->simplePaginate($size, ['*'], 'page', $page);

        return ['items' => $rows->getCollection()->map($map), 'next_page' => $rows->hasMorePages() ? $page + 1 : null];
    }

    final public function handle(Request $request): Response|ResponseFactory
    {
        try {
            $schema = $this->toArray()['inputSchema'];
            if (array_diff(array_keys($request->all()), array_keys((array) $schema['properties']))) {
                return Response::error('Unsupported arguments. Use only the fields listed for this tool.');
            }

            $rules = [];
            foreach (['project_id', 'task_id', 'subtask_id', 'attachment_id', 'page'] as $key) {
                if (isset($schema['properties'][$key])) {
                    $rules[$key] = [in_array($key, $schema['required'] ?? []) ? 'required' : 'sometimes', 'integer', 'min:1', 'max:2147483647'];
                }
            }
            if (in_array('version', $schema['required'] ?? [])) {
                $rules['version'] = 'required|string|size:64';
            }
            $request->validate($rules);
            $result = $this->execute($request);

            if ($result instanceof Response) {
                return $result;
            }

            // Plain response lists trigger SSE, which the stdio adapter cannot read.
            return array_is_list($result) ? Response::make($result) : Response::structured($result);
        } catch (ModelNotFoundException|AuthorizationException) {
            Log::notice('MCP access denied', ['tool' => $this->name(), 'user_id' => $request->user()->id]);

            return Response::error('The requested item is unavailable or you no longer have access.');
        }
    }

    abstract protected function execute(Request $request): array|Response;
}
