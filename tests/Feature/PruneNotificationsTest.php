<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class PruneNotificationsTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_keeps_the_latest_50_notifications_per_user(): void
    {
        $this->freezeTime();
        foreach ([51, 50] as $count) {
            $user = User::factory()->create();
            foreach (range($count, 1) as $minute) {
                $user->notifications()->create([
                    'id' => Str::uuid(),
                    'type' => "$count-$minute",
                    'data' => [],
                    'created_at' => today()->addMinutes($minute),
                ]);
            }
        }

        $this->artisan('user:prune-notifications')->assertSuccessful();

        $this->assertDatabaseCount('notifications', 100);
        $this->assertDatabaseMissing('notifications', ['type' => '51-1']);
        $this->assertDatabaseHas('notifications', ['type' => '50-1']);
    }
}
