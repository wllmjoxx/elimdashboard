<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** MAC addresses (BSSID) of the church's WiFi routers. */
    public function up(): void
    {
        Schema::table('attendance_sites', function (Blueprint $table) {
            $table->json('wifi_macs')->nullable()->after('wifi_ips');
        });
    }

    public function down(): void
    {
        Schema::table('attendance_sites', function (Blueprint $table) {
            $table->dropColumn('wifi_macs');
        });
    }
};
