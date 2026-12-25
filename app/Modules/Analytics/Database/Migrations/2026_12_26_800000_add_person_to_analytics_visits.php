<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Who a visit belongs to: one code per account, whatever device it is
     * on; guests keep the code of their device.
     */
    public function up(): void
    {
        Schema::table('analytics_visits', function (Blueprint $table) {
            $table->char('person', 32)->nullable()->after('visitor')->index();
        });

        DB::table('analytics_visits')->update(['person' => DB::raw('visitor')]);

        foreach (DB::table('analytics_visits')->whereNotNull('user_id')->distinct()->pluck('user_id') as $id) {
            // The same code as Tracker::account().
            $person = substr(hash_hmac('sha256', "account:{$id}", (string) config('app.key')), 0, 32);
            $devices = DB::table('analytics_visits')->where('user_id', $id)->distinct()->pluck('visitor');
            DB::table('analytics_visits')->where('user_id', $id)->update(['person' => $person]);
            DB::table('analytics_visits')->whereNull('user_id')->whereIn('visitor', $devices)->update(['person' => $person]);
        }
    }

    public function down(): void
    {
        Schema::table('analytics_visits', function (Blueprint $table) {
            $table->dropIndex(['person']);
            $table->dropColumn('person');
        });
    }
};
