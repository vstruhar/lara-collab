<?php

namespace App\Models;

use App\Services\RichTextSanitizer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Str;

class Comment extends Model
{
    protected $fillable = [
        'user_id',
        'task_id',
        'content',
        'internal',
    ];

    protected $casts = ['internal' => 'boolean'];

    public static function canViewInternal(User $user): bool
    {
        return ! $user->hasRole('client') && $user->can('view comments');
    }

    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if (! self::canViewInternal($user)) {
            $query->where('internal', false);
        }
    }

    public function isHiddenFrom(User $user): bool
    {
        if (! $this->task || $this->task->isHiddenFrom($user)) {
            return true;
        }

        return $this->internal && (! self::canViewInternal($user)
            || ! Project::visibleTo($user)->whereKey($this->task->project_id)->exists());
    }

    public function plainText(): string
    {
        $spaced = str_replace(['</p>', '<br>', '<br />', '</li>'], ' ', $this->content);

        return Str::squish(html_entity_decode(strip_tags($spaced)));
    }

    protected function content(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value): ?string => RichTextSanitizer::cleanStored($value),
            set: fn (?string $value): ?string => RichTextSanitizer::cleanStored($value),
        );
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function activities(): MorphMany
    {
        return $this->morphMany(Activity::class, 'activity_capable');
    }
}
