<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Lacodix\LaravelModelFilter\Traits\IsSearchable;
use Lacodix\LaravelModelFilter\Traits\IsSortable;
use LaravelArchivable\Archivable;

class TaskPriority extends Model
{
    use Archivable, IsSearchable, IsSortable;

    protected $searchable = ['label'];

    protected $sortable = ['order' => 'asc', 'label'];

    protected $fillable = ['label', 'color', 'order'];
}
