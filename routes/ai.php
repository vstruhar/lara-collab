<?php

use App\Http\Controllers\McpAttachmentController;
use App\Mcp\ProjectServer;
use Illuminate\Support\Facades\Route;
use Laravel\Mcp\Facades\Mcp;
use Laravel\Mcp\Server\Middleware\ValidateOrigin;

Mcp::web('/mcp', ProjectServer::class)
    ->middleware(['throttle:api', 'auth:mcp'])->name('mcp.server');

Route::get('/mcp/files/{project}/{task}/{attachment}', McpAttachmentController::class)
    ->whereNumber(['project', 'task', 'attachment'])
    ->middleware([ValidateOrigin::class, 'throttle:api', 'auth:mcp'])->name('mcp.download');
