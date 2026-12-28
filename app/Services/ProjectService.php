<?php

namespace App\Services;

use App\Models\Project;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Intervention\Image\Drivers\Gd\Driver as GdDriver;
use Intervention\Image\Exceptions\DecoderException;
use Intervention\Image\ImageManager;
use Throwable;

class ProjectService
{
    public function __construct(public Project $project) {}

    public function save(array $data): void
    {
        $icon = $data['icon'] ?? null;
        $previous = $this->project->icon_path;

        $this->project->fill(Arr::except($data, ['icon', 'users']));
        if ($icon !== null) {
            $this->project->icon_color = is_string($icon) ? $icon : null;
            $this->project->icon_path = $icon instanceof UploadedFile ? $this->storeIcon($icon) : null;
        }

        try {
            DB::transaction(function () use ($data) {
                $this->project->save();
                if (array_key_exists('users', $data)) {
                    $this->project->users()->sync($data['users'] ?? []);
                }
            });
        } catch (Throwable $exception) {
            if ($this->project->icon_path && $this->project->icon_path !== $previous) {
                Storage::disk('public')->delete($this->project->icon_path);
            }
            throw $exception;
        }

        if ($previous && $previous !== $this->project->icon_path) {
            Storage::disk('public')->delete($previous);
        }
    }

    private function storeIcon(UploadedFile $icon): string
    {
        try {
            $image = ImageManager::usingDriver(GdDriver::class, decodeAnimation: false)
                ->decodeBinary($icon->get())
                ->scaleDown(160, 160)
                ->encodeUsingFileExtension('png');
        } catch (DecoderException) {
            throw ValidationException::withMessages(['icon' => 'The image could not be read.']);
        }

        $path = 'project-icons/'.Str::uuid().'.png';
        if (! Storage::disk('public')->put($path, (string) $image)) {
            throw ValidationException::withMessages(['icon' => 'The icon could not be stored.']);
        }

        return $path;
    }

    public function updateUserAccess(array $userIds): bool
    {
        DB::table('project_user_access')
            ->where('project_id', $this->project->id)
            ->delete();

        return DB::table('project_user_access')
            ->insert(
                collect($userIds)
                    ->map(fn ($id) => ['user_id' => $id, 'project_id' => $this->project->id])
                    ->toArray()
            );
    }
}
