<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mcp_write_receipts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('token_id')->constrained('personal_access_tokens')->cascadeOnDelete();
            $table->string('tool', 40);
            $table->uuid('request_id');
            $table->string('input_hash', 64);
            $table->json('result');
            $table->timestamp('expires_at')->index();
            $table->unique(['token_id', 'tool', 'request_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mcp_write_receipts');
    }
};
