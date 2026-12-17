<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Client profile fields carried over from the previous booking system's
 * customer export (see App\Services\CustomerImportService).
 *
 * legacy_no_show_count is that system's "No Shows/Cancel" total: it is frozen
 * at import time. No-shows marked from now on are counted from appointments,
 * and the two are added together wherever a client's no-shows are shown.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->date('birthdate')->nullable()->after('phone');
            $table->string('gender', 20)->nullable()->after('birthdate');
            $table->string('address', 500)->nullable()->after('gender');
            // Masked summary only, e.g. "Visa ending in 1234" — never a card number.
            $table->string('card_on_file', 60)->nullable()->after('address');
            $table->unsignedInteger('legacy_no_show_count')->default(0)->after('card_on_file');
            $table->timestamp('imported_at')->nullable()->after('legacy_no_show_count');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['birthdate', 'gender', 'address', 'card_on_file', 'legacy_no_show_count', 'imported_at']);
        });
    }
};
