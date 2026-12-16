<?php

namespace App\Http\Resources\Activity;

use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

class ActivityResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $subject = $this->activityCapable;
        $task = $subject instanceof Comment ? $subject->task : $subject;
        $comment = $subject instanceof Comment ? $subject->content : null;

        return [
            'id' => $this->id,
            'type' => match ($this->activity_capable_type) {
                Comment::class => 'comments',
                Project::class => 'projects',
                default => 'tasks',
            },
            'user' => $this->user,
            'project' => $this->project,
            'task' => $task instanceof Task && $task->project_id === $this->project_id
                ? $task->only($subject instanceof Comment ? ['id', 'number', 'name'] : ['id', 'number', 'name', 'description'])
                : null,
            'comment' => $comment !== null ? $this->commentText($comment) : null,
            'title' => $this->title,
            'subtitle' => $this->subtitle,
            'created_at' => $this->created_at,
        ];
    }

    private function commentText(string $html): string
    {
        $spaced = str_replace(['</p>', '<br>', '<br />', '</li>'], ' ', $html);

        return Str::squish(html_entity_decode(strip_tags($spaced)));
    }
}
