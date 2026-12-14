<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('schedule_rosters', function (Blueprint $table) {
            $table->enum('confirmation_status', ['pending', 'confirmed', 'declined'])
                ->default('pending')
                ->after('custom_name');
            $table->text('notes')->nullable()->after('confirmation_status');
            $table->timestamp('confirmed_at')->nullable()->after('notes');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('schedule_rosters', function (Blueprint $table) {
            $table->dropColumn(['confirmation_status', 'notes', 'confirmed_at']);
        });
    }
};
