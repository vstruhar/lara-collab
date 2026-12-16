<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->foreignId('mcp_work_group_id')->nullable()->constrained('task_groups')->nullOnDelete();
            $table->foreignId('mcp_review_group_id')->nullable()->constrained('task_groups')->nullOnDelete();
        });

        foreach (['mcp_work_group_id' => 'In progress', 'mcp_review_group_id' => 'QA'] as $column => $name) {
            DB::table('projects')->update([$column => DB::table('task_groups')
                ->selectRaw('CASE WHEN COUNT(*) = 1 THEN MIN(id) END')
                ->whereColumn('project_id', 'projects.id')
                ->whereNull('archived_at')->where('name', $name)]);
        }
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropConstrainedForeignId('mcp_work_group_id');
            $table->dropConstrainedForeignId('mcp_review_group_id');
        });
    }
};
