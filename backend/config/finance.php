<?php

return [
    // Dias entre a solicitação de exclusão de conta e a exclusão definitiva (LGPD, direito ao
    // arrependimento). O usuário pode cancelar a qualquer momento dentro desse prazo.
    'account_deletion_grace_days' => (int) env('ACCOUNT_DELETION_GRACE_DAYS', 7),
];
