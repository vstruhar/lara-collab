<?php

use App\Http\Controllers\Account\McpConnectionController;
use App\Http\Controllers\Account\NotificationController;
use App\Http\Controllers\Account\ProfileController;
use App\Http\Controllers\Client\ClientCompanyController;
use App\Http\Controllers\Client\ClientUserController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DropdownValuesController;
use App\Http\Controllers\Invoice\InvoiceTasksController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\MyWork\ActivityController;
use App\Http\Controllers\MyWork\MyWorkTaskController;
use App\Http\Controllers\Note\NoteController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\Settings\LabelController;
use App\Http\Controllers\Settings\OwnerCompanyController;
use App\Http\Controllers\Settings\RoleController;
use App\Http\Controllers\Settings\TaskPriorityController;
use App\Http\Controllers\Task\AttachmentController;
use App\Http\Controllers\Task\BulkTaskController;
use App\Http\Controllers\Task\CommentController;
use App\Http\Controllers\Task\DependencyController;
use App\Http\Controllers\Task\GroupController;
use App\Http\Controllers\Task\HistoryController;
use App\Http\Controllers\Task\SubtaskController;
use App\Http\Controllers\Task\TimeLogController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', 'dashboard');

Route::group(['middleware' => ['auth:sanctum']], function () {
    // Dashboard
    Route::get('search', SearchController::class)->name('search');
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Projects
    Route::resource('projects', ProjectController::class)->except(['show']);

    Route::group(['prefix' => 'projects', 'as' => 'projects.'], function () {
        // PROJECT
        Route::post('{projectId}/restore', [ProjectController::class, 'restore'])->name('restore');
        Route::put('{project}/favorite/toggle', [ProjectController::class, 'favoriteToggle'])->name('favorite.toggle');
        Route::post('{project}/user-access', [ProjectController::class, 'userAccess'])->name('user_access');

        // TASK GROUPS
        Route::post('{project}/task-groups', [GroupController::class, 'store'])->name('task-groups.store');
        Route::put('{project}/task-groups/{taskGroup}', [GroupController::class, 'update'])->name('task-groups.update')->scopeBindings();
        Route::delete('{project}/task-groups/{taskGroup}', [GroupController::class, 'destroy'])->name('task-groups.destroy')->scopeBindings();
        Route::post('{project}/task-groups/{taskGroupId}/restore', [GroupController::class, 'restore'])->name('task-groups.restore')->scopeBindings();
        Route::post('{project}/task-groups/reorder', [GroupController::class, 'reorder'])->name('task-groups.reorder');

        // TASKS
        Route::get('{project}/tasks/options', [TaskController::class, 'options'])->name('tasks.options');
        Route::get('{project}/tasks/{task}/template', [TaskController::class, 'template'])->name('tasks.template')->middleware('task.visible')->scopeBindings();
        Route::get('{project}/tasks', [TaskController::class, 'index'])->name('tasks');
        Route::post('{project}/task-groups/{taskGroupId}/tasks/more', [TaskController::class, 'more'])->name('tasks.more');
        Route::post('{project}/tasks', [TaskController::class, 'store'])->name('tasks.store');
        Route::put('{project}/tasks/{task}', [TaskController::class, 'update'])->name('tasks.update')->middleware('task.visible')->scopeBindings();
        Route::get('{project}/tasks/{task}/open', [TaskController::class, 'index'])->name('tasks.open')->middleware('task.visible')->scopeBindings();
        Route::delete('{project}/tasks/{task}', [TaskController::class, 'destroy'])->name('tasks.destroy')->middleware('task.visible')->scopeBindings();
        Route::post('{project}/tasks/{task}/restore', [TaskController::class, 'restore'])->name('tasks.restore')->middleware('task.visible')->scopeBindings();

        Route::post('{project}/tasks/{task}/complete', [TaskController::class, 'complete'])->name('tasks.complete')->middleware('task.visible')->scopeBindings();
        Route::post('{project}/tasks/reorder', [TaskController::class, 'reorder'])->name('tasks.reorder');
        Route::post('{project}/tasks/bulk', BulkTaskController::class)->name('tasks.bulk');
        Route::post('{project}/tasks/move', [TaskController::class, 'move'])->name('tasks.move');

        Route::prefix('{project}/tasks/{task}/subtasks')->name('tasks.subtasks.')
            ->middleware('task.visible')->scopeBindings()->controller(SubtaskController::class)->group(function () {
                Route::post('/', 'store')->name('store');
                Route::post('reorder', 'reorder')->name('reorder');
                Route::patch('{subtask}', 'update')->name('update');
                Route::delete('{subtask}', 'destroy')->name('destroy');
            });

        // NOTES
        Route::get('{project}/notes', [NoteController::class, 'index'])->name('notes');
        Route::post('{project}/notes', [NoteController::class, 'store'])->name('notes.store');
        Route::put('{project}/notes/{note}', [NoteController::class, 'update'])->name('notes.update')->middleware('throttle:note-passcode')->scopeBindings();
        Route::delete('{project}/notes/{note}', [NoteController::class, 'destroy'])->name('notes.destroy')->scopeBindings();
        Route::post('{project}/notes/{note}/lock', [NoteController::class, 'lock'])->name('notes.lock')->scopeBindings();
        Route::post('{project}/notes/{note}/unlock', [NoteController::class, 'unlock'])->name('notes.unlock')->middleware('throttle:note-passcode')->scopeBindings();
        Route::post('{project}/notes/{note}/remove-lock', [NoteController::class, 'removeLock'])->name('notes.remove-lock')->middleware('throttle:note-passcode')->scopeBindings();

        Route::prefix('{project}/tasks/{task}')->name('tasks.')->middleware('task.visible')->scopeBindings()->group(function () {
            Route::put('recurrence', [TaskController::class, 'recurrence'])->name('recurrence');
            Route::get('dependencies', [DependencyController::class, 'index'])->name('dependencies');
            Route::put('dependencies', [DependencyController::class, 'update'])->name('dependencies.update');

            // ATTACHMENTS
            Route::post('attachments/upload', [AttachmentController::class, 'store'])->name('attachments.upload');
            Route::delete('attachments/{attachment}', [AttachmentController::class, 'destroy'])->name('attachments.destroy');

            // TIME LOGS
            Route::post('time-log', [TimeLogController::class, 'store'])->name('time-logs.store');
            Route::patch('time-log/{timeLog}', [TimeLogController::class, 'update'])->name('time-logs.update');
            Route::delete('time-log/{timeLog}', [TimeLogController::class, 'destroy'])->name('time-logs.destroy');
            Route::post('time-log/timer/start', [TimeLogController::class, 'startTimer'])->name('time-logs.timer.start');
            Route::post('time-log/{timeLog}/timer/stop', [TimeLogController::class, 'stopTimer'])->name('time-logs.timer.stop');

            // COMMENTS
            Route::get('comment', [CommentController::class, 'index'])->name('comments');
            Route::post('comment', [CommentController::class, 'store'])->name('comments.store');
            Route::get('history', [HistoryController::class, 'index'])->name('history');
        });
    });

    Route::get('task-attachments/{attachment}/download', [AttachmentController::class, 'download'])->name('task-attachments.download');
    Route::get('task-attachments/{attachment}/thumb', [AttachmentController::class, 'thumb'])->name('task-attachments.thumb');

    // My Work
    Route::group(['prefix' => 'my-work', 'as' => 'my-work.'], function () {
        Route::get('tasks', [MyWorkTaskController::class, 'index'])->name('tasks.index');
        Route::get('activity', [ActivityController::class, 'index'])->name('activity.index');
    });

    // Clients
    Route::group(['prefix' => 'clients', 'as' => 'clients.'], function () {
        Route::resource('users', ClientUserController::class)->except(['show']);
        Route::post('users/{userId}/restore', [ClientUserController::class, 'restore'])->name('users.restore');

        Route::resource('companies', ClientCompanyController::class)->except(['show']);
        Route::post('companies/{companyId}/restore', [ClientCompanyController::class, 'restore'])->name('companies.restore');
    });

    // Users
    Route::resource('users', UserController::class)->except(['show']);
    Route::post('users/{userId}/restore', [UserController::class, 'restore'])->name('users.restore');

    // Invoices
    Route::resource('invoices', InvoiceController::class)->except(['show']);
    Route::group(['prefix' => 'invoices', 'as' => 'invoices.'], function () {
        Route::post('preview/{invoice?}', [InvoiceController::class, 'preview'])->name('preview');
        Route::get('tasks', [InvoiceTasksController::class, 'index'])->name('tasks');
        Route::put('{invoice}/status', [InvoiceController::class, 'setStatus'])->name('status');
        Route::post('{invoice}/restore', [InvoiceController::class, 'restore'])->name('restore');
        Route::get('{invoice}/download', [InvoiceController::class, 'download'])->name('download');
        Route::get('{invoice}/pdf', [InvoiceController::class, 'pdf'])->name('pdf');
    });

    // Reports
    Route::group(['prefix' => 'reports', 'as' => 'reports.'], function () {
        Route::get('logged-time/sum', [ReportController::class, 'loggedTimeSum'])->name('logged-time.sum');
        Route::get('logged-time/daily', [ReportController::class, 'dailyLoggedTime'])->name('logged-time.daily');
        Route::get('unbilled', [ReportController::class, 'unbilled'])->name('unbilled');
        Route::get('fixed-price/sum', [ReportController::class, 'fixedPriceSum'])->name('fixed-price.sum');
    });

    // Settings
    Route::group(['prefix' => 'settings', 'as' => 'settings.'], function () {
        Route::get('company', [OwnerCompanyController::class, 'edit'])->name('company.edit');
        Route::put('company', [OwnerCompanyController::class, 'update'])->name('company.update');

        Route::resource('roles', RoleController::class)->except(['show']);
        Route::post('roles/{roleId}/restore', [RoleController::class, 'restore'])->name('roles.restore');

        Route::resource('labels', LabelController::class)->except(['show']);
        Route::post('labels/{labelId}/restore', [LabelController::class, 'restore'])->name('labels.restore');

        Route::resource('task-priorities', TaskPriorityController::class)->except(['show']);
        Route::post('task-priorities/{priorityId}/restore', [TaskPriorityController::class, 'restore'])->name('task-priorities.restore');
    });

    // Account
    Route::group(['prefix' => 'account', 'as' => 'account.'], function () {
        Route::middleware('auth:web')->group(function () {
            Route::get('mcp', [McpConnectionController::class, 'index'])->name('mcp.index');
            Route::get('mcp/adapter', [McpConnectionController::class, 'adapter'])->name('mcp.adapter');
            Route::post('mcp', [McpConnectionController::class, 'store'])->middleware('throttle:10,1')->name('mcp.store');
            Route::delete('mcp/{connection}', [McpConnectionController::class, 'destroy'])->whereNumber('connection')->name('mcp.destroy');
        });
        Route::get('profile', [ProfileController::class, 'edit'])->name('profile.edit');
        Route::put('profile', [ProfileController::class, 'update'])->name('profile.update');
    });

    // Notifications
    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications');
    Route::put('notifications/{notification}/read', [NotificationController::class, 'read'])->name('notifications.read');
    Route::put('notifications/read/all', [NotificationController::class, 'readAll'])->name('notifications.read.all');

    Route::get('dropdown/values', DropdownValuesController::class)->name('dropdown.values');
});
