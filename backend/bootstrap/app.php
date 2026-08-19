<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(\Illuminate\Http\Middleware\HandleCors::class);

        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);

        $middleware->statefulApi();

        // App é API-only: não existe rota "login" web para redirecionar convidados.
        // Sem isto, o Laravel tenta montar route('login') e quebra com 500 em vez
        // de devolver um 401 limpo quando a requisição não sinaliza "espera JSON"
        // (ex: navegação direta do navegador, não uma chamada via axios).
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*'),
        );
    })->create();
