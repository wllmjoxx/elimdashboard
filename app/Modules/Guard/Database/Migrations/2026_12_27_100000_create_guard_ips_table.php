<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('guard_ips', function (Blueprint $table) {
            $table->id();
            // One address, or for IPv6 the network of one connection (/64).
            $table->string('ip', 50)->unique();
            $table->string('state', 10); // verify, blocked, safe
            $table->string('scope', 10)->default('all'); // all, login
            $table->string('label', 100)->nullable();
            $table->unsignedInteger('hits')->default(0);
            $table->unsignedTinyInteger('strikes')->default(0);
            $table->timestamp('until')->nullable()->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('guard_ips');
    }
};
