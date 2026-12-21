<?php

namespace Tests\Feature;

use App\Models\ClientCompany;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class PruneActivitiesTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_keeps_the_latest_100_activities_per_project(): void
    {
        $this->freezeTime();
        $user = User::factory()->create();
        $company = ClientCompany::create(['name' => 'Agency']);
        foreach ([101, 100] as $count) {
            $project = Project::withoutEvents(fn (): Project => Project::create(['name' => "Project $count", 'client_company_id' => $company->id]));
            foreach (range($count, 1) as $minute) {
                $project->activities()->create([
                    'project_id' => $project->id,
                    'user_id' => $user->id,
                    'title' => "$count-$minute",
                    'subtitle' => 'Updated',
                    'created_at' => today()->addMinutes($minute),
                ]);
            }
        }

        $this->artisan('project:prune-activities')->assertSuccessful();

        $this->assertDatabaseCount('activities', 200);
        $this->assertDatabaseMissing('activities', ['title' => '101-1']);
        $this->assertDatabaseHas('activities', ['title' => '100-1']);
    }
}
