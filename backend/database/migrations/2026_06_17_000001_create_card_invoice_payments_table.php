<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('card_invoice_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('credit_card_id')->constrained()->cascadeOnDelete();
            $table->foreignId('account_id')->constrained()->cascadeOnDelete();
            $table->foreignId('transaction_id')->nullable()->constrained()->nullOnDelete();
            $table->string('invoice_month', 7); // YYYY-MM
            $table->decimal('amount', 15, 2);
            $table->date('paid_at');
            $table->timestamps();

            $table->unique(['user_id', 'credit_card_id', 'invoice_month']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('card_invoice_payments');
    }
};
