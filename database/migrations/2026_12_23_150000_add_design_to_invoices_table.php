<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->string('template', 24)->default('classic');
            $table->string('primary_color', 7)->default('#193451');
            $table->string('secondary_color', 7)->default('#107568');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['template', 'primary_color', 'secondary_color']);
        });
    }
};
