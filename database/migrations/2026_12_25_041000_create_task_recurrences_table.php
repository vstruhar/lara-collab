<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('task_recurrences', function (Blueprint $table) {
            $table->foreignId('task_id')->primary()->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('frequency', 8);
            $table->date('next_on')->index();
            $table->unsignedTinyInteger('anchor_day');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('task_recurrences');
    }
};
