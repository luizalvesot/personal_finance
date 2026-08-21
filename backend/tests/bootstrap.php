<?php

// O vlucas/phpdotenv (usado pelo Laravel) resolve variáveis de ambiente checando
// $_SERVER antes de $_ENV/getenv(). O <env force="true"> do phpunit.xml só afeta
// $_ENV e putenv() — nunca $_SERVER — então quando o Docker Compose injeta
// DB_DATABASE=financas (o banco real) como variável de ambiente do container,
// ela sempre vence, mesmo com force="true", e a suíte de testes acaba rodando
// contra o banco de produção. Setar $_SERVER aqui, antes do autoload/boot do
// Laravel, garante que os valores de teste realmente prevalecem.
$overrides = [
    'APP_ENV' => 'testing',
    'DB_CONNECTION' => 'pgsql',
    'DB_HOST' => 'postgres',
    'DB_PORT' => '5432',
    'DB_DATABASE' => 'financas_test',
    'DB_USERNAME' => 'personal_finance',
    'SESSION_DRIVER' => 'array',
    'MAIL_MAILER' => 'array',
    'CACHE_STORE' => 'array',
    'QUEUE_CONNECTION' => 'sync',
];

foreach ($overrides as $key => $value) {
    putenv("{$key}={$value}");
    $_ENV[$key] = $value;
    $_SERVER[$key] = $value;
}

require __DIR__ . '/../vendor/autoload.php';
