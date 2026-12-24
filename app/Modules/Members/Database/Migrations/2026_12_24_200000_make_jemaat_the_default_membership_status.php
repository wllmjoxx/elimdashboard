<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * New members start as Jemaat instead of Simpatisan, and everyone who was
 * Simpatisan becomes Jemaat. Admin can still pick Simpatisan by hand.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('member_profiles')->where('membership_status', 'sympathizer')->update(['membership_status' => 'member']);

        Schema::table('member_profiles', function (Blueprint $table) {
            $table->string('membership_status', 20)->default('member')->change();
        });
    }

    public function down(): void
    {
        Schema::table('member_profiles', function (Blueprint $table) {
            $table->string('membership_status', 20)->default('sympathizer')->change();
        });
    }
};
