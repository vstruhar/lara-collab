<?php

use App\Services\TaskAttachmentService;

it('normalizes legacy attachment paths and rejects ambiguous segments', function (?string $path, ?string $expected) {
    expect((new TaskAttachmentService)->relativePath($path))->toBe($expected);
})->with([
    [null, null],
    ['   ', null],
    ['/storage/', null],
    ["tasks/1/zero\0.txt", null],
    ['tasks//file', null],
    ['tasks/./file', null],
    ['tasks/1/../file', null],
    ['tasks\\1\\..\\file', null],
    [' /storage/tasks/1/file.txt ', 'tasks/1/file.txt'],
    ['tasks\\1\\file.txt', 'tasks/1/file.txt'],
]);

it('only treats images in a task thumbnail directory as previews', function () {
    $service = new TaskAttachmentService;
    expect($service->isThumbPath('/storage/tasks/42/thumbs/photo.JPG'))->toBeTrue()
        ->and($service->isThumbPath('tasks/42/photo.jpg'))->toBeFalse()
        ->and($service->isThumbPath('tasks/42/thumbs/manual.pdf'))->toBeFalse()
        ->and($service->isThumbPath('tasks/user/thumbs/photo.jpg'))->toBeFalse();
});

it('uses the stored extension and a bounded safe download name', function () {
    $service = new TaskAttachmentService;
    expect($service->downloadName("re/po\\rt\r\n\".php", 'tasks/7/file.PDF'))->toBe('report.pdf')
        ->and($service->downloadName('.hidden', 'file.txt'))->toBe('attachment.txt')
        ->and($service->downloadName('notes.txt', 'file'))->toBe('notes')
        ->and($service->downloadName(str_repeat('ä', 200).'.txt', 'file.txt'))->toBe(str_repeat('ä', 180).'.txt');
});
