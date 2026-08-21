<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        // Redireciona o link de redefinição de senha para o frontend React.
        // OBS: ao contrário de VerifyEmail, o toMail() de ResetPassword só chama
        // resetUrl() (que usa este callback) quando NÃO há toMailUsing registrado —
        // com toMailUsing customizado (abaixo), ele recebe o token bruto, não a URL.
        // Por isso a mesma lógica de montagem de URL precisa ser repetida lá dentro.
        $buildResetUrl = function ($notifiable, string $token): string {
            $frontend = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/');
            return $frontend . '/reset-password?token=' . $token
                . '&email=' . urlencode($notifiable->getEmailForPasswordReset());
        };

        ResetPassword::createUrlUsing($buildResetUrl);

        ResetPassword::toMailUsing(function ($notifiable, string $token) use ($buildResetUrl) {
            $url = $buildResetUrl($notifiable, $token);

            return (new MailMessage)
                ->subject('Redefinição de senha — ' . config('app.name'))
                ->greeting('Olá!')
                ->line('Recebemos uma solicitação para redefinir a senha da sua conta no ' . config('app.name') . '.')
                ->action('Redefinir senha', $url)
                ->line('Este link expira em 60 minutos.')
                ->line('Se você não solicitou essa redefinição, pode ignorar este e-mail com segurança — sua senha continua a mesma.');
        });

        VerifyEmail::toMailUsing(function ($notifiable, string $url) {
            return (new MailMessage)
                ->subject('Confirme seu e-mail — ' . config('app.name'))
                ->greeting('Olá, ' . $notifiable->name . '!')
                ->line('Falta pouco para começar a usar o ' . config('app.name') . '. Confirme seu e-mail para garantir o acesso à sua conta.')
                ->action('Confirmar e-mail', $url)
                ->line('Se você não criou uma conta por aqui, pode ignorar este e-mail.');
        });
    }
}
