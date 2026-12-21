<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class PruneNotifications extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'user:prune-notifications';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'This command will remove outdated notifications for every user.';

    /**
     * Execute the console command.
     */
    public function handle(): void
    {
        $keep = 50;

        User::all()
            ->each(function (User $user) use ($keep): void {
                $count = $user->notifications()->count();

                if ($count > $keep) {
                    $user->notifications()
                        ->reorder('created_at')
                        ->orderBy('id')
                        ->take($count - $keep)
                        ->delete();
                }
            });
    }
}
