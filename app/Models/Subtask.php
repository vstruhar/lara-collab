<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Subtask extends Model
{
    public $timestamps = false;

    protected $fillable = ['name', 'assigned_to_user_id', 'completed_at', 'order_column'];

    protected $casts = ['completed_at' => 'datetime', 'assigned_to_user_id' => 'integer'];

    public function historyValues(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'assignee' => $this->assigned_to_user_id,
            'completed' => $this->completed_at !== null,
        ];
    }

    public function assignedToUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_user_id');
    }
}
