<?php

namespace App\Http\Controllers;

use App\Mcp\Access;
use App\Services\TaskAttachmentService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class McpAttachmentController extends Controller
{
    public function __invoke(int $project, int $task, int $attachment, TaskAttachmentService $files): StreamedResponse
    {
        return $files->downloadResponse(Access::attachment($project, $task, $attachment));
    }
}
