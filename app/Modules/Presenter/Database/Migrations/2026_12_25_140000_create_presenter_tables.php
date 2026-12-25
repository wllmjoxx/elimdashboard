<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Trials, subscriptions and free branch licenses of Elim Presenter.
     *
     * dateTime, not timestamp: older MariaDB (cPanel) silently updates the
     * first required timestamp column on every save.
     */
    public function up(): void
    {
        Schema::create('presenter_customers', function (Blueprint $table) {
            $table->id();
            // Part of the package page address; unguessable.
            $table->string('code', 20)->unique();
            $table->string('type', 20);
            $table->string('name', 120);
            $table->string('city', 80);
            $table->string('contact_name', 120);
            $table->string('email')->unique();
            $table->string('whatsapp', 30);
            // One trial per PC and per email.
            $table->string('hardware_id', 19)->unique();
            $table->string('pc_name', 80)->nullable();
            $table->string('app_version', 20)->nullable();
            $table->string('church_address')->nullable();
            $table->string('church_link')->nullable();
            $table->string('church_status', 20)->default('none')->index();
            $table->string('church_note', 500)->nullable();
            $table->foreignId('church_checked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('church_checked_at')->nullable();
            $table->dateTime('trial_ends_at')->index();
            $table->string('plan_key', 20)->nullable();
            $table->dateTime('paid_until')->nullable()->index();
            $table->text('license_key')->nullable();
            $table->dateTime('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('presenter_invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('presenter_customers')->restrictOnDelete();
            $table->string('number', 30)->unique();
            $table->string('plan_key', 20);
            $table->string('billing', 20);
            $table->unsignedInteger('amount');
            $table->unsignedTinyInteger('months');
            $table->string('status', 20)->index();
            $table->string('method', 40)->nullable();
            $table->string('gateway_ref', 100)->nullable()->unique();
            $table->dateTime('due_at');
            $table->dateTime('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::create('presenter_plans', function (Blueprint $table) {
            $table->id();
            $table->string('key', 20)->unique();
            // Empty until the team sets it; the package cannot be bought then.
            $table->unsignedInteger('monthly_price')->nullable();
            $table->unsignedTinyInteger('free_months');
            $table->string('summary', 160);
            $table->json('benefits');
            $table->boolean('bible');
            $table->timestamps();
        });

        Schema::create('presenter_settings', function (Blueprint $table) {
            $table->string('key', 40)->primary();
            $table->unsignedSmallInteger('value');
            $table->timestamps();
        });

        Schema::create('presenter_staff', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            // Where approval codes go. Copied when the server command sets the
            // level, so changing the account's email does not redirect them.
            $table->string('email');
            $table->string('level', 20);
            $table->timestamps();
        });

        Schema::create('presenter_level_changes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Empty: take the access away.
            $table->string('level', 20)->nullable();
            $table->string('status', 20)->index();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('decided_at')->nullable();
            $table->timestamps();
        });

        // Branches (churches) that may receive a free license.
        Schema::create('presenter_branches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('church_id')->unique()->constrained()->restrictOnDelete();
            // The name that was approved: a renamed branch is approved again.
            $table->string('approved_name', 120)->nullable();
            $table->string('status', 20)->index();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('decided_at')->nullable();
            $table->timestamps();
        });

        Schema::create('presenter_branch_licenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('church_id')->constrained()->restrictOnDelete();
            $table->string('hardware_id', 19)->index();
            $table->string('pc_name', 80)->nullable();
            $table->string('purpose', 160);
            $table->string('status', 20)->index();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            // Approves this license and renews it every year.
            $table->foreignId('pic_id')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('approved_at')->nullable();
            $table->dateTime('expires_at')->nullable();
            $table->dateTime('ended_at')->nullable();
            $table->string('end_reason', 300)->nullable();
            $table->dateTime('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('presenter_codes', function (Blueprint $table) {
            $table->id();
            $table->string('purpose', 80);
            $table->string('email');
            $table->string('code_hash', 64);
            // Data waiting for the confirmation (encrypted).
            $table->text('payload')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->dateTime('expires_at');
            $table->dateTime('created_at')->nullable();
            $table->unique(['purpose', 'email']);
        });
    }

    public function down(): void
    {
        foreach (['codes', 'branch_licenses', 'branches', 'level_changes', 'staff', 'settings', 'plans', 'invoices', 'customers'] as $table) {
            Schema::dropIfExists("presenter_{$table}");
        }
    }
};
