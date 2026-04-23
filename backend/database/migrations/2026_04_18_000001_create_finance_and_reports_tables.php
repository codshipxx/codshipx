<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ── Expenses ────────────────────────────────────────────
        if (!Schema::hasTable('expenses')) {
            Schema::create('expenses', function (Blueprint $table) {
                $table->id();
                $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
                $table->string('category', 200);
                $table->date('expense_date');
                $table->decimal('amount', 14, 2)->default(0);
                $table->text('description')->nullable();
                $table->timestamps();
                $table->index(['seller_id', 'expense_date']);
            });
        }

        // ── General Payments (payments to delivers/couriers) ────
        if (!Schema::hasTable('general_payments')) {
            Schema::create('general_payments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
                $table->string('deliver_name', 200)->nullable();
                $table->date('payment_date');
                $table->decimal('amount', 14, 2)->default(0);
                $table->text('description')->nullable();
                $table->timestamps();
                $table->index(['seller_id', 'payment_date']);
            });
        }

        // ── Marketing Expenses ───────────────────────────────────
        if (!Schema::hasTable('marketing_expenses')) {
            Schema::create('marketing_expenses', function (Blueprint $table) {
                $table->id();
                $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
                $table->foreignId('product_id')->nullable()->constrained('products')->onDelete('set null');
                $table->date('expense_date');
                $table->string('expenses_type', 100)->nullable(); // Facebook, Google, etc.
                $table->text('description')->nullable();
                $table->decimal('amount', 14, 2)->default(0);
                $table->timestamps();
                $table->index(['seller_id', 'expense_date']);
            });
        }

        // ── GRN number sequence (add grn_code to grns if not exists) ─
        if (Schema::hasTable('grns') && !Schema::hasColumn('grns', 'grn_code')) {
            Schema::table('grns', function (Blueprint $table) {
                $table->string('grn_code', 30)->nullable()->after('id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('marketing_expenses');
        Schema::dropIfExists('general_payments');
        Schema::dropIfExists('expenses');
    }
};
