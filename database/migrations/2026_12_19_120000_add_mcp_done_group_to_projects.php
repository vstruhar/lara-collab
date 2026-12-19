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
            $table->foreignId('mcp_done_group_id')->nullable()->constrained('task_groups')->nullOnDelete();
        });

        DB::table('projects')->update(['mcp_done_group_id' => DB::table('task_groups')
            ->selectRaw('CASE WHEN COUNT(*) = 1 THEN MIN(id) END')
            ->whereColumn('project_id', 'projects.id')
            ->whereNull('archived_at')->where('name', 'Done')]);
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropConstrainedForeignId('mcp_done_group_id');
        });
    }
};
