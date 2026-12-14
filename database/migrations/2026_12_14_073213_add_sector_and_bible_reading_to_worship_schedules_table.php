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
        Schema::table('worship_schedules', function (Blueprint $table) {
            $table->string('sector')->nullable()->after('location');
            $table->string('bible_reading')->nullable()->after('preacher_name');
            $table->text('description')->nullable()->after('bible_reading');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('worship_schedules', function (Blueprint $table) {
            $table->dropColumn(['sector', 'bible_reading', 'description']);
        });
    }
};
