<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class AccountDeletionScheduled extends Notification
{
    use Queueable;

    public function __construct(private readonly \Carbon\CarbonInterface $scheduledFor) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Exclusão de conta agendada')
            ->line('Recebemos sua solicitação para excluir sua conta no ' . config('app.name') . '.')
            ->line('Todos os seus dados serão apagados permanentemente em ' . $this->scheduledFor->format('d/m/Y') . '.')
            ->line('Se mudar de ideia, basta fazer login e cancelar a exclusão antes dessa data. Depois disso, não será possível recuperar os dados.')
            ->line('Se você não fez essa solicitação, entre em contato imediatamente e altere sua senha.');
    }
}
