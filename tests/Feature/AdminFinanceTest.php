<?php

namespace Tests\Feature;

use App\Models\FinancialLedger;
use App\Models\FinancialReport;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminFinanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_and_non_admin_cannot_access_admin_finance_endpoints(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $ledger = FinancialLedger::create([
            'transaction_date' => '2026-11-10',
            'type' => 'income',
            'category' => 'Kolekte Ibadah',
            'amount' => 350000,
            'description' => 'Kolekte pemuda minggu lalu',
            'receipt_path' => 'finance/receipts/nota.jpg',
            'created_by' => $admin->id,
        ]);

        $this->get(route('admin.finance.index'))->assertRedirect(route('login'));
        $this->post(route('admin.finance.store'), [])->assertRedirect(route('login'));
        $this->put(route('admin.finance.update', $ledger), [])->assertRedirect(route('login'));
        $this->delete(route('admin.finance.destroy', $ledger))->assertRedirect(route('login'));
        $this->get(route('admin.finance.receipt', $ledger))->assertRedirect(route('login'));

        $this->actingAs($member)->get(route('admin.finance.index'))->assertForbidden();
        $this->actingAs($member)->post(route('admin.finance.store'), [])->assertForbidden();
        $this->actingAs($member)->put(route('admin.finance.update', $ledger), [])->assertForbidden();
        $this->actingAs($member)->delete(route('admin.finance.destroy', $ledger))->assertForbidden();
        $this->actingAs($member)->get(route('admin.finance.receipt', $ledger))->assertForbidden();
    }

    public function test_admin_can_create_update_view_receipt_and_delete_transactions_with_private_storage(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $receipt1 = UploadedFile::fake()->image('nota1.jpg', 900, 1200);
        $receipt2 = UploadedFile::fake()->image('nota2.png', 900, 1200);

        $storeResponse = $this->actingAs($admin)->post(route('admin.finance.store'), [
            'transaction_date' => '2026-11-12',
            'type' => 'expense',
            'category' => 'Konsumsi & Acara',
            'amount' => 175000,
            'description' => 'Konsumsi rapat pengurus',
            'receipt' => $receipt1,
        ]);

        $storeResponse->assertSessionHasNoErrors()->assertRedirect();

        $ledger = FinancialLedger::firstOrFail();
        $oldPath = $ledger->receipt_path;
        $this->assertNotNull($oldPath);
        $this->assertStringStartsWith('finance/receipts/', $oldPath);
        Storage::disk('local')->assertExists($oldPath);
        Storage::disk('public')->assertMissing($oldPath);

        $this->actingAs($admin)
            ->get(route('admin.finance.receipt', $ledger))
            ->assertOk();

        $updateResponse = $this->actingAs($admin)->put(route('admin.finance.update', $ledger), [
            'transaction_date' => '2026-11-13',
            'type' => 'expense',
            'category' => 'Perlengkapan & Sound',
            'amount' => 225000,
            'description' => 'Perbaikan kabel mic ibadah',
            'receipt' => $receipt2,
        ]);

        $updateResponse->assertSessionHasNoErrors()->assertRedirect();

        $ledger->refresh();
        $newPath = $ledger->receipt_path;
        $this->assertSame('Perlengkapan & Sound', $ledger->category);
        $this->assertSame('225000.00', $ledger->amount);
        $this->assertNotSame($oldPath, $newPath);
        Storage::disk('local')->assertMissing($oldPath);
        Storage::disk('local')->assertExists($newPath);

        $this->actingAs($admin)
            ->delete(route('admin.finance.destroy', $ledger))
            ->assertRedirect();

        $this->assertDatabaseMissing('financial_ledgers', ['id' => $ledger->id]);
        Storage::disk('local')->assertMissing($newPath);
    }

    public function test_admin_finance_calculates_overall_and_period_balances_and_filters(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        FinancialLedger::create([
            'transaction_date' => '2026-10-05',
            'type' => 'income',
            'category' => 'Kolekte Ibadah',
            'amount' => 1000000,
            'description' => 'Kolekte Oktober',
            'created_by' => $admin->id,
        ]);
        FinancialLedger::create([
            'transaction_date' => '2026-11-08',
            'type' => 'income',
            'category' => 'Donasi / Persembahan',
            'amount' => 500000,
            'description' => 'Donasi Natal pemuda',
            'created_by' => $admin->id,
        ]);
        FinancialLedger::create([
            'transaction_date' => '2026-11-15',
            'type' => 'expense',
            'category' => 'Diakonia & Pelayanan',
            'amount' => 300000,
            'description' => 'Diakonia anggota sakit',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->get(route('admin.finance.index', ['month' => '11', 'year' => '2026']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Finance')
                ->has('transactions', 2)
                ->where('summary.overall.total_income', 1500000)
                ->where('summary.overall.total_expense', 300000)
                ->where('summary.overall.ending_balance', 1200000)
                ->where('summary.period.total_income', 500000)
                ->where('summary.period.total_expense', 300000)
                ->where('summary.period.net_balance', 200000)
                ->where('summary.period.transaction_count', 2)
            );

        $this->actingAs($admin)
            ->get(route('admin.finance.index', [
                'start_date' => '2026-11-01',
                'end_date' => '2026-11-10',
                'category' => 'Donasi / Persembahan',
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Finance')
                ->has('transactions', 1)
                ->where('transactions.0.category', 'Donasi / Persembahan')
                ->where('summary.period.total_income', 500000)
                ->where('summary.period.total_expense', 0)
            );
    }

    public function test_member_can_view_cash_transparency_summary_without_exposing_raw_transactions(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        FinancialLedger::create([
            'transaction_date' => '2026-12-06',
            'type' => 'income',
            'category' => 'Kolekte Ibadah',
            'amount' => 750000,
            'description' => 'Catatan internal bendahara',
            'receipt_path' => 'finance/receipts/secret-nota.jpg',
            'created_by' => $admin->id,
        ]);
        FinancialLedger::create([
            'transaction_date' => '2026-12-10',
            'type' => 'expense',
            'category' => 'Konsumsi & Acara',
            'amount' => 250000,
            'description' => 'Nota internal konsumsi',
            'created_by' => $admin->id,
        ]);

        FinancialReport::create([
            'report_number' => 'LPJ-001/PPGT-BTK/2026',
            'title' => 'LPJ Triwulan III 2026',
            'period_start' => '2026-07-01',
            'period_end' => '2026-09-30',
            'total_income' => 2000000,
            'total_expense' => 800000,
            'ending_balance' => 1200000,
            'status' => 'verified_by_church',
            'created_by' => $admin->id,
        ]);
        FinancialReport::create([
            'report_number' => 'LPJ-002/PPGT-BTK/2026',
            'title' => 'LPJ Draft Internal',
            'period_start' => '2026-10-01',
            'period_end' => '2026-12-31',
            'total_income' => 750000,
            'total_expense' => 250000,
            'ending_balance' => 500000,
            'status' => 'draft',
            'created_by' => $admin->id,
        ]);

        $this->get(route('member.finance.index'))->assertRedirect(route('login'));

        $this->actingAs($member)
            ->get(route('member.finance.index', ['month' => '12', 'year' => '2026']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/FinanceTransparency')
                ->missing('transactions')
                ->where('summary.ending_balance', 500000)
                ->where('summary.period_income', 750000)
                ->where('summary.period_expense', 250000)
                ->where('summary.income_by_category.0.category', 'Kolekte Ibadah')
                ->where('summary.income_by_category.0.total', 750000)
                ->has('summary.verified_reports', 1)
                ->where('summary.verified_reports.0.report_number', 'LPJ-001/PPGT-BTK/2026')
            );
    }

    public function test_admin_can_filter_by_quarter_and_export_lpj_pdf_and_csv(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        FinancialLedger::create([
            'transaction_date' => '2026-01-10',
            'type' => 'income',
            'category' => 'Kolekte Ibadah',
            'amount' => 400000,
            'description' => 'Saldo sebelum Q2',
            'created_by' => $admin->id,
        ]);
        FinancialLedger::create([
            'transaction_date' => '2026-04-12',
            'type' => 'income',
            'category' => 'Kolekte Ibadah',
            'amount' => 600000,
            'description' => 'Kolekte Paskah Q2',
            'created_by' => $admin->id,
        ]);
        FinancialLedger::create([
            'transaction_date' => '2026-05-03',
            'type' => 'expense',
            'category' => 'Konsumsi & Acara',
            'amount' => 150000,
            'description' => 'Konsumsi latihan Q2',
            'created_by' => $admin->id,
        ]);

        // Non-admin blocked from exports
        $this->actingAs($member)->get(route('admin.finance.export.pdf'))->assertForbidden();
        $this->actingAs($member)->get(route('admin.finance.export.excel'))->assertForbidden();

        // Filter by Triwulan II (Apr-Jun 2026)
        $this->actingAs($admin)
            ->get(route('admin.finance.index', ['quarter' => '2', 'year' => '2026']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Finance')
                ->has('transactions', 2)
                ->where('filters.quarter', '2')
                ->where('summary.period.total_income', 600000)
                ->where('summary.period.total_expense', 150000)
                ->where('summary.period.net_balance', 450000)
            );

        // Export PDF for Triwulan II 2026 and archive report
        $pdfResponse = $this->actingAs($admin)->get(route('admin.finance.export.pdf', [
            'quarter' => '2',
            'year' => '2026',
            'report_number' => 'LPJ-Q2/PPGT-BTK/2026',
            'save_report' => 1,
        ]));

        $pdfResponse->assertOk();
        $this->assertStringContainsString(
            'application/pdf',
            (string) $pdfResponse->headers->get('content-type')
        );
        $this->assertStringStartsWith('%PDF-', (string) $pdfResponse->getContent());

        $this->assertDatabaseHas('financial_reports', [
            'report_number' => 'LPJ-Q2/PPGT-BTK/2026',
            'total_income' => '600000.00',
            'total_expense' => '150000.00',
            'ending_balance' => '850000.00',
            'status' => 'draft',
        ]);

        // Export Excel/CSV for Triwulan II 2026
        $csvResponse = $this->actingAs($admin)->get(route('admin.finance.export.excel', [
            'quarter' => '2',
            'year' => '2026',
        ]));

        $csvResponse->assertOk();
        $this->assertStringContainsString(
            'text/csv',
            (string) $csvResponse->headers->get('content-type')
        );
        $csvContent = $csvResponse->streamedContent();
        $this->assertStringContainsString('Kolekte Paskah Q2', $csvContent);
        $this->assertStringContainsString('Konsumsi latihan Q2', $csvContent);
        $this->assertStringNotContainsString('Saldo sebelum Q2', $csvContent);
    }
}
