<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('ALTER TABLE transactions DROP CONSTRAINT chk_account_or_card');
        DB::statement('ALTER TABLE transactions ADD CONSTRAINT chk_account_or_card CHECK ((account_id IS NOT NULL) != (credit_card_id IS NOT NULL))');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE transactions DROP CONSTRAINT chk_account_or_card');
        DB::statement('ALTER TABLE transactions ADD CONSTRAINT chk_account_or_card CHECK (account_id IS NOT NULL OR credit_card_id IS NOT NULL)');
    }
};
