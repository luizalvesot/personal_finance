<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BankController;
use App\Http\Controllers\Api\BudgetController;
use App\Http\Controllers\Api\CardInvoicePaymentController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\TransferController;
use App\Http\Controllers\Api\CreditCardController;
use App\Http\Controllers\Api\ExportController;
use App\Http\Controllers\Api\GoalController;
use App\Http\Controllers\Api\RecurringTransactionController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\TransactionReceiptController;
use App\Http\Controllers\Api\TwoFactorController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\UserPreferenceController;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Controllers\CsrfCookieController;

// Exposta sob /api para que o Traefik roteie corretamente pro backend
// (o path-based routing só encaminha /api/* pra cá, não /sanctum/*).
Route::get('sanctum/csrf-cookie', [CsrfCookieController::class, 'show'])->middleware('web');

Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:5,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:5,1');
    Route::post('2fa-challenge', [AuthController::class, 'twoFactorChallenge'])->middleware('throttle:5,1');
    Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
    });
});

// Sem auth:sanctum de propósito: o link chega por e-mail e é comum o usuário clicar
// sem estar com sessão ativa naquele navegador. A assinatura (middleware "signed")
// já garante que o link é legítimo e específico deste usuário — o controller usa
// findOrFail($id) direto, nunca o usuário autenticado.
Route::get('email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verification.verify');

Route::post('email/verification-notification', [AuthController::class, 'resendVerificationEmail'])
    ->middleware(['auth:sanctum', 'throttle:6,1']);

Route::middleware(['auth:sanctum', 'throttle:120,1'])->group(function () {
    Route::get('banks', [BankController::class, 'index']);

    Route::apiResource('accounts', AccountController::class);
    Route::apiResource('credit-cards', CreditCardController::class);
    Route::apiResource('categories', CategoryController::class);

    Route::get('transfers', [TransferController::class, 'index']);
    Route::post('transfers', [TransferController::class, 'store']);
    Route::delete('transfers/{id}', [TransferController::class, 'destroy']);

    Route::get('transactions/suggest-category', [TransactionController::class, 'suggestCategory']);
    Route::get('transactions/export', [ExportController::class, 'transactionsCsv']);
    Route::apiResource('transactions', TransactionController::class);
    Route::post('transactions/{transaction}/receipt', [TransactionReceiptController::class, 'store']);
    Route::get('transactions/{transaction}/receipt', [TransactionReceiptController::class, 'show']);
    Route::delete('transactions/{transaction}/receipt', [TransactionReceiptController::class, 'destroy']);

    Route::apiResource('budgets', BudgetController::class)->only(['index', 'destroy']);
    Route::put('budgets', [BudgetController::class, 'upsert']);

    Route::apiResource('goals', GoalController::class)->except(['show']);

    Route::get('card-invoice-payments', [CardInvoicePaymentController::class, 'index']);
    Route::post('card-invoice-payments', [CardInvoicePaymentController::class, 'store']);
    Route::delete('card-invoice-payments/{id}', [CardInvoicePaymentController::class, 'destroy']);

    Route::post('recurring-transactions/generate-all', [RecurringTransactionController::class, 'generateAll']);
    Route::post('recurring-transactions/{id}/generate', [RecurringTransactionController::class, 'generate']);
    Route::get('recurring-transactions', [RecurringTransactionController::class, 'index']);
    Route::post('recurring-transactions', [RecurringTransactionController::class, 'store']);
    Route::put('recurring-transactions/{id}', [RecurringTransactionController::class, 'update']);
    Route::delete('recurring-transactions/{id}', [RecurringTransactionController::class, 'destroy']);

    Route::prefix('user')->group(function () {
        Route::get('preferences', [UserPreferenceController::class, 'show']);
        Route::put('preferences', [UserPreferenceController::class, 'update']);
        Route::put('password', [UserController::class, 'changePassword']);
        Route::post('request-deletion', [UserController::class, 'requestDeletion']);
        Route::post('cancel-deletion', [UserController::class, 'cancelDeletion']);
        Route::get('data-export', [UserController::class, 'exportData']);
    });

    Route::prefix('2fa')->group(function () {
        Route::post('enable', [TwoFactorController::class, 'enable']);
        Route::post('confirm', [TwoFactorController::class, 'confirm']);
        Route::post('disable', [TwoFactorController::class, 'disable']);
    });

    Route::prefix('reports')->group(function () {
        Route::get('expenses-by-category', [ReportController::class, 'expensesByCategory']);
        Route::get('income-by-category',   [ReportController::class, 'incomeByCategory']);
        Route::get('balance-by-account',   [ReportController::class, 'balanceByAccount']);
        Route::get('balance-by-account-as-of', [ReportController::class, 'balanceByAccountAsOf']);
        Route::get('card-expenses-by-month', [ReportController::class, 'cardExpensesByMonth']);
        Route::get('card-invoice',         [ReportController::class, 'cardInvoice']);
        Route::get('income-vs-expenses',   [ReportController::class, 'incomeVsExpenses']);
        Route::get('patrimony-evolution',  [ReportController::class, 'patrimonyEvolution']);
        Route::get('category-comparison',  [ReportController::class, 'categoryComparison']);
        Route::get('upcoming-invoices',    [ReportController::class, 'upcomingInvoices']);
        Route::get('export',               [ExportController::class, 'reportPdf']);
    });
});
