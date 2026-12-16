<?php

namespace App\Mcp\Tools;

use App\Mcp\Access;
use App\Services\TaskAttachmentService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Storage;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class ReadAttachment extends ProjectTool
{
    protected string $description = 'Read an individual file. Use the authenticated download URL with the same bearer token for large files. Never include credentials in URLs or messages.';

    public function schema(JsonSchema $schema): array
    {
        return $this->taskFields($schema) + [
            'attachment_id' => $schema->integer()->required(),
            'offset' => $schema->integer()->description('Byte offset to retrieve a base64 chunk instead of a preview or link.'),
        ];
    }

    protected function execute(Request $request): array|Response
    {
        $request->validate(['offset' => 'sometimes|integer|min:0']);
        $ids = [$request->get('project_id'), $request->get('task_id'), $request->get('attachment_id')];
        $file = Access::attachment(...$ids);
        $location = app(TaskAttachmentService::class)->locate($file->path);
        if (! $location) {
            return Response::error('File unavailable.');
        }
        [$disk, $path] = $location;
        $storage = Storage::disk($disk);
        $size = $storage->size($path);
        $url = route('mcp.download', $ids);
        $metadata = ['name' => $file->name, 'size' => $size, 'type' => $file->type, 'download_url' => $url];
        if ($request->has('offset')) {
            $offset = (int) $request->get('offset');
            $stream = $storage->readStream($path);
            if (! is_resource($stream)) {
                return Response::error('File unavailable.');
            }
            try {
                if ($offset >= $size || fseek($stream, $offset) !== 0) {
                    return Response::error('Offset outside file.');
                }
                $bytes = fread($stream, 12288);
                if ($bytes === false || $bytes === '') {
                    return Response::error('Could not read file contents.');
                }
                $next = $offset + strlen($bytes);

                return $metadata + ['base64' => base64_encode($bytes), 'next_offset' => $next < $size ? $next : null];
            } finally {
                fclose($stream);
            }
        }
        $image = in_array($file->type, ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], true);
        if ($size > ($image ? 1048576 : 16384)) {
            return $metadata + ['hint' => 'Use the authenticated download or request offset 0 and follow next_offset.'];
        }
        $bytes = $storage->get($path);
        if ($image) {
            return [Response::json($metadata), Response::image($bytes, $file->type)];
        }
        if (str_starts_with((string) $file->type, 'text/') && mb_check_encoding($bytes, 'UTF-8')) {
            return $metadata + ['text' => $bytes];
        }

        return [Response::json($metadata), Response::blob($bytes)->asResource($url, $file->type)];
    }
}
