<?php

use App\Services\RichTextSanitizer;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class);

it('preserves null and empty rich text and discards oversized stored content', function () {
    $oversize = str_repeat('a', RichTextSanitizer::MAX_LENGTH + 1);
    expect(RichTextSanitizer::cleanStored(null))->toBeNull()
        ->and(RichTextSanitizer::cleanStored(''))->toBe('')
        ->and(RichTextSanitizer::clean($oversize))->toBe($oversize)
        ->and(RichTextSanitizer::cleanStored($oversize))->toBe('');
});

it('preserves editor highlights and mentions with an empty purifier cache', function () {
    $this->app->useStoragePath(Storage::fake('sanitizer')->path(''));
    $html = '<mark>Review</mark> <span class="mention" data-type="mention" data-id="7" data-label="Ada" onclick="bad()">@Ada</span>';

    expect(RichTextSanitizer::cleanStored($html))
        ->toContain('<mark>Review</mark>', 'class="mention"', 'data-type="mention"', 'data-id="7"', 'data-label="Ada"', '@Ada')
        ->not->toContain('onclick');
});

it('preserves safe editor markup and strips unsafe links even at the length boundary', function () {
    $html = '<mark>Important</mark><a href="mailto:a@example.test">Email</a><a href="javascript:alert(1)">Bad</a>';
    $clean = RichTextSanitizer::cleanStored(str_pad($html, RichTextSanitizer::MAX_LENGTH, 'a'));
    expect($clean)->toContain('<mark>Important</mark>', 'mailto:a@example.test', 'Bad')
        ->not->toContain('javascript:')
        ->and(RichTextSanitizer::cleanStored($clean))->toBe($clean);
});
