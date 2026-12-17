<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['appointments', 'orders'] as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->string('square_payment_id')->nullable()->index()->after('payment_status');
                $t->string('payment_receipt_url')->nullable()->after('square_payment_id');
                $t->timestamp('paid_at')->nullable()->after('payment_receipt_url');
            });
        }
    }

    public function down(): void
    {
        foreach (['appointments', 'orders'] as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->dropIndex(['square_payment_id']);
                $t->dropColumn(['square_payment_id', 'payment_receipt_url', 'paid_at']);
            });
        }
    }
};
