<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        // Redireciona o link de redefinição de senha para o frontend React
        ResetPassword::createUrlUsing(function ($notifiable, string $token): string {
            $frontend = env('FRONTEND_URL', 'http://localhost:5173');
            return $frontend . '/reset-password?token=' . $token
                . '&email=' . urlencode($notifiable->getEmailForPasswordReset());
        });
    }
}
