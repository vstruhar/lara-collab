<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const INDEXES = [
        'tasks' => [
            ['project_id', 'archived_at', 'group_id'],
            ['assigned_to_user_id', 'archived_at', 'completed_at'],
        ],
        'task_groups' => [['project_id', 'archived_at', 'order_column']],
        'project_user_access' => [['project_id', 'user_id']],
        'subscribe_task' => [['task_id', 'user_id']],
        'label_task' => [['task_id', 'label_id']],
        'attachments' => [['task_id']],
        'comments' => [['task_id', 'created_at']],
        'time_logs' => [
            ['task_id'],
            ['user_id', 'minutes', 'timer_start'],
        ],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $table => $indexes) {
            Schema::table($table, function (Blueprint $table) use ($indexes) {
                foreach ($indexes as $columns) {
                    $table->index($columns);
                }
            });
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as $table => $indexes) {
            Schema::table($table, function (Blueprint $table) use ($indexes) {
                foreach ($indexes as $columns) {
                    $table->dropIndex($columns);
                }
            });
        }
    }
};
