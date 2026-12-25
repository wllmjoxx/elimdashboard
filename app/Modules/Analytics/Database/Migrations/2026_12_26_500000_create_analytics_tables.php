<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('analytics_visits', function (Blueprint $table) {
            $table->id();
            // One-way code of address and device that changes every month.
            $table->char('visitor', 32);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // web or app
            $table->string('channel', 5)->default('web');
            $table->string('app_version', 20)->nullable();
            $table->timestamp('started_at')->index();
            $table->timestamp('last_seen_at')->index();
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('seconds')->default(0);
            $table->string('page', 200);
            $table->string('page_title', 200)->nullable();
            $table->string('source', 80)->default('Langsung');
            $table->string('device', 10);
            $table->string('model', 80)->nullable();
            $table->string('os', 40);
            $table->string('browser', 40);
            $table->string('screen', 20)->nullable();
            $table->string('language', 20)->nullable();
            $table->string('timezone', 60)->nullable();
            $table->string('network', 20)->nullable();
            $table->char('country', 2)->nullable();
            $table->string('region', 80)->nullable();
            $table->string('city', 80)->nullable();
            $table->index(['visitor', 'last_seen_at']);
        });

        Schema::create('analytics_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('visit_id')->constrained('analytics_visits')->cascadeOnDelete();
            $table->string('page', 200);
            $table->string('page_title', 200)->nullable();
            $table->unsignedInteger('seconds')->default(0);
            $table->timestamp('viewed_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('analytics_views');
        Schema::dropIfExists('analytics_visits');
    }
};
