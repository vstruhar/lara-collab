<?php

namespace App\Models;

use App\Enums\Invoice as InvoiceEnum;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Lacodix\LaravelModelFilter\Traits\IsSearchable;
use Lacodix\LaravelModelFilter\Traits\IsSortable;
use LaravelArchivable\Archivable;

class Invoice extends Model
{
    use Archivable, IsSearchable, IsSortable;

    public const MAX_AMOUNT = 4_294_967_295; // Unsigned integer cents.

    public const TEMPLATES = ['classic', 'modern', 'studio', 'ledger'];

    public const DEFAULT_DESIGN = [
        'template' => 'classic',
        'primary_color' => '#193451',
        'secondary_color' => '#107568',
    ];

    const UPDATED_AT = null;

    protected $attributes = self::DEFAULT_DESIGN;

    protected $fillable = [
        'client_company_id',
        'created_by_user_id',
        'number',
        'status',
        'type',
        'amount',
        'amount_with_tax',
        'hourly_rate',
        'due_date',
        'note',
        'filename',
        'template',
        'primary_color',
        'secondary_color',
    ];

    protected $searchable = [
        'number',
        'status',
    ];

    protected $sortable = [
        'client_company_id',
        'number',
        'status',
        'amount',
        'amount_with_tax',
        'due_date',
        'note',
        'created_at' => 'desc',
    ];

    protected $dates = ['due_date'];

    public function clientCompany(): BelongsTo
    {
        return $this->belongsTo(ClientCompany::class);
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class)->withArchived();
    }

    public function design(): array
    {
        return $this->only(array_keys(self::DEFAULT_DESIGN));
    }

    public function isFixedAmount(): bool
    {
        return $this->type === InvoiceEnum::TYPE_FIXED_AMOUNT->value;
    }

    public static function getNextNumber(): string
    {
        $year = today()->year;
        $last = self::withArchived()
            ->where('number', 'like', $year.'____%')
            ->pluck('number')
            ->filter(fn (string $number) => ctype_digit($number))
            ->max(fn (string $number) => (int) substr($number, 4));

        return $year.str_pad((string) ($last + 1), 4, '0', STR_PAD_LEFT);
    }
}
