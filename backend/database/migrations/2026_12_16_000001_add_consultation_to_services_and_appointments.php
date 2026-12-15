<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The consultation service (Pro Consult).
 *
 * - services.is_consultation marks the one service that is a consultation, so
 *   the booking rules never depend on its name or slug. Pro Consult is it.
 * - appointments.free_consultation_for_id links a free follow-up consultation
 *   to the service booking it came with: every upcoming service booking
 *   includes one free, short follow-up consultation, and this is how a used
 *   one is counted.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->boolean('is_consultation')->default(false)->after('price_by_consultation');
        });

        Schema::table('appointments', function (Blueprint $table) {
            $table->foreignId('free_consultation_for_id')
                ->nullable()
                ->after('package_id')
                ->constrained('appointments')
                ->nullOnDelete();
        });

        DB::table('services')->where('slug', 'pro-consult')->update(['is_consultation' => true]);
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('free_consultation_for_id');
        });

        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('is_consultation');
        });
    }
};
