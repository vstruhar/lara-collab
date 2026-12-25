<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('comments', fn (Blueprint $table) => $table->boolean('internal')->default(false));
    }

    public function down(): void
    {
        if (DB::table('comments')->where('internal', true)->exists()) {
            throw new RuntimeException('Remove internal comments before rolling back their visibility protection.');
        }

        Schema::table('comments', fn (Blueprint $table) => $table->dropColumn('internal'));
    }
};
