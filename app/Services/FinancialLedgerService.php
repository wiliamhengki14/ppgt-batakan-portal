<?php

namespace App\Services;

use App\Models\FinancialLedger;
use App\Models\FinancialReport;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class FinancialLedgerService
{
    /**
     * Daftar kategori standar kas masuk dan kas keluar PPGT.
     *
     * @return array{income: array<int, string>, expense: array<int, string>}
     */
    public function categories(): array
    {
        return [
            'income' => [
                'Kolekte Ibadah',
                'Iuran Anggota',
                'Donasi / Persembahan',
                'Usaha Dana',
                'Lainnya (Pemasukan)',
            ],
            'expense' => [
                'Konsumsi & Acara',
                'Diakonia & Pelayanan',
                'Perlengkapan & Sound',
                'Operasional & Sekretariat',
                'Lainnya (Pengeluaran)',
            ],
        ];
    }

    /**
     * Terapkan filter periode dan jenis transaksi pada query buku kas.
     *
     * @param  array{
     *     month?: int|null,
     *     quarter?: int|null,
     *     year?: int|null,
     *     start_date?: string|null,
     *     end_date?: string|null,
     *     type?: string|null,
     *     category?: string|null,
     *     search?: string|null
     * }  $filters
     */
    public function applyFilters(Builder $query, array $filters): Builder
    {
        if (! empty($filters['start_date'])) {
            $query->whereDate('transaction_date', '>=', $filters['start_date']);
        }

        if (! empty($filters['end_date'])) {
            $query->whereDate('transaction_date', '<=', $filters['end_date']);
        }

        if (empty($filters['start_date']) && empty($filters['end_date'])) {
            if (! empty($filters['year'])) {
                $query->whereYear('transaction_date', (int) $filters['year']);
            }

            if (! empty($filters['month'])) {
                $query->whereMonth('transaction_date', (int) $filters['month']);
            } elseif (! empty($filters['quarter']) && in_array((int) $filters['quarter'], [1, 2, 3, 4], true)) {
                $startMonth = (((int) $filters['quarter'] - 1) * 3) + 1;
                $months = [$startMonth, $startMonth + 1, $startMonth + 2];
                $query->where(function (Builder $quarterQuery) use ($months): void {
                    foreach ($months as $month) {
                        $quarterQuery->orWhereMonth('transaction_date', $month);
                    }
                });
            }
        }

        if (! empty($filters['type']) && in_array($filters['type'], ['income', 'expense'], true)) {
            $query->where('type', $filters['type']);
        }

        if (! empty($filters['category'])) {
            $query->where('category', $filters['category']);
        }

        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function (Builder $subQuery) use ($search): void {
                $subQuery->where('category', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        return $query;
    }

    /**
     * Hitung saldo keseluruhan dan ringkasan periode sesuai filter aktif.
     *
     * @param  array{
     *     month?: int|null,
     *     year?: int|null,
     *     start_date?: string|null,
     *     end_date?: string|null,
     *     type?: string|null,
     *     category?: string|null,
     *     search?: string|null
     * }  $filters
     * @return array{
     *     overall: array{total_income: float, total_expense: float, ending_balance: float},
     *     period: array{total_income: float, total_expense: float, net_balance: float, transaction_count: int}
     * }
     */
    public function getAdminSummary(array $filters): array
    {
        $overallIncome = (float) FinancialLedger::query()->where('type', 'income')->sum('amount');
        $overallExpense = (float) FinancialLedger::query()->where('type', 'expense')->sum('amount');

        $periodBaseQuery = $this->applyFilters(FinancialLedger::query(), $filters);
        $periodIncome = (float) (clone $periodBaseQuery)->where('type', 'income')->sum('amount');
        $periodExpense = (float) (clone $periodBaseQuery)->where('type', 'expense')->sum('amount');
        $periodCount = (clone $periodBaseQuery)->count();

        return [
            'overall' => [
                'total_income' => $overallIncome,
                'total_expense' => $overallExpense,
                'ending_balance' => $overallIncome - $overallExpense,
            ],
            'period' => [
                'total_income' => $periodIncome,
                'total_expense' => $periodExpense,
                'net_balance' => $periodIncome - $periodExpense,
                'transaction_count' => $periodCount,
            ],
        ];
    }

    /**
     * Tentukan rentang periode, label, dan saldo awal sebelum periode untuk cetak LPJ PDF.
     *
     * @param  array{
     *     month?: int|null,
     *     quarter?: int|null,
     *     year?: int|null,
     *     start_date?: string|null,
     *     end_date?: string|null
     * }  $filters
     * @return array{
     *     period_start: string|null,
     *     period_end: string|null,
     *     period_label: string,
     *     range_text: string,
     *     opening_balance: float
     * }
     */
    public function resolveReportPeriod(array $filters): array
    {
        $now = now('Asia/Makassar');
        $periodStart = null;
        $periodEnd = null;
        $periodLabel = 'Seluruh Periode';
        $rangeText = '';

        if (! empty($filters['start_date']) || ! empty($filters['end_date'])) {
            $periodStart = ! empty($filters['start_date']) ? $filters['start_date'] : null;
            $periodEnd = ! empty($filters['end_date']) ? $filters['end_date'] : null;
            $startFormatted = $periodStart ? Carbon::parse($periodStart)->format('d/m/Y') : 'Awal';
            $endFormatted = $periodEnd ? Carbon::parse($periodEnd)->format('d/m/Y') : 'Sekarang';
            $periodLabel = 'Rentang Tanggal Khusus';
            $rangeText = "{$startFormatted} s.d. {$endFormatted}";
        } elseif (! empty($filters['month'])) {
            $year = ! empty($filters['year']) ? (int) $filters['year'] : (int) $now->format('Y');
            $month = (int) $filters['month'];
            $startCarbon = Carbon::createFromDate($year, $month, 1)->startOfMonth();
            $endCarbon = $startCarbon->copy()->endOfMonth();
            $periodStart = $startCarbon->toDateString();
            $periodEnd = $endCarbon->toDateString();
            $periodLabel = $startCarbon->locale('id')->translatedFormat('F Y');
            $rangeText = $startCarbon->format('d/m/Y').' s.d. '.$endCarbon->format('d/m/Y');
        } elseif (! empty($filters['quarter']) && in_array((int) $filters['quarter'], [1, 2, 3, 4], true)) {
            $quarter = (int) $filters['quarter'];
            $year = ! empty($filters['year']) ? (int) $filters['year'] : (int) $now->format('Y');
            $roman = [1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV'][$quarter];
            $startMonth = (($quarter - 1) * 3) + 1;
            $startCarbon = Carbon::createFromDate($year, $startMonth, 1)->startOfMonth();
            $endCarbon = $startCarbon->copy()->addMonths(2)->endOfMonth();
            $periodStart = $startCarbon->toDateString();
            $periodEnd = $endCarbon->toDateString();
            $periodLabel = "Triwulan {$roman} Tahun {$year}";
            $rangeText = $startCarbon->format('d/m/Y').' s.d. '.$endCarbon->format('d/m/Y');
        } elseif (! empty($filters['year'])) {
            $year = (int) $filters['year'];
            $startCarbon = Carbon::createFromDate($year, 1, 1)->startOfYear();
            $endCarbon = $startCarbon->copy()->endOfYear();
            $periodStart = $startCarbon->toDateString();
            $periodEnd = $endCarbon->toDateString();
            $periodLabel = "Tahun {$year}";
            $rangeText = $startCarbon->format('d/m/Y').' s.d. '.$endCarbon->format('d/m/Y');
        }

        $openingBalance = 0.0;
        if ($periodStart !== null) {
            $prevIncome = (float) FinancialLedger::query()
                ->whereDate('transaction_date', '<', $periodStart)
                ->where('type', 'income')
                ->sum('amount');
            $prevExpense = (float) FinancialLedger::query()
                ->whereDate('transaction_date', '<', $periodStart)
                ->where('type', 'expense')
                ->sum('amount');
            $openingBalance = $prevIncome - $prevExpense;
        }

        return [
            'period_start' => $periodStart,
            'period_end' => $periodEnd,
            'period_label' => $periodLabel,
            'range_text' => $rangeText,
            'opening_balance' => $openingBalance,
        ];
    }

    /**
     * Ambil daftar tahun transaksi unik yang tersimpan (kompatibel SQLite & MySQL).
     *
     * @return Collection<int, string>
     */
    public function getAvailableYears(): Collection
    {
        return FinancialLedger::query()
            ->whereNotNull('transaction_date')
            ->orderByDesc('transaction_date')
            ->pluck('transaction_date')
            ->map(function ($date): string {
                return Carbon::parse($date)->format('Y');
            })
            ->unique()
            ->values();
    }

    /**
     * Ringkasan transparansi kas publik/anggota tanpa mengekspos detail nota atau catatan internal.
     *
     * @return array{
     *     ending_balance: float,
     *     total_income: float,
     *     total_expense: float,
     *     period_label: string,
     *     period_income: float,
     *     period_expense: float,
     *     period_net: float,
     *     latest_income_amount: float,
     *     latest_verified_report_status: string|null,
     *     income_by_category: array<int, array{category: string, total: float}>,
     *     expense_by_category: array<int, array{category: string, total: float}>,
     *     verified_reports: array<int, array{id: int, report_number: string, title: string, period_start: string, period_end: string, total_income: float, total_expense: float, ending_balance: float}>
     * }
     */
    public function getTransparencySummary(?int $month = null, ?int $year = null): array
    {
        $now = now('Asia/Makassar');
        $targetYear = $year ?? (int) $now->format('Y');

        $overallIncome = (float) FinancialLedger::query()->where('type', 'income')->sum('amount');
        $overallExpense = (float) FinancialLedger::query()->where('type', 'expense')->sum('amount');

        $periodQuery = FinancialLedger::query()->whereYear('transaction_date', $targetYear);
        if ($month !== null) {
            $periodQuery->whereMonth('transaction_date', $month);
            $periodLabel = Carbon::createFromDate($targetYear, $month, 1)->locale('id')->translatedFormat('F Y');
        } else {
            $periodLabel = "Tahun {$targetYear}";
        }

        $periodIncome = (float) (clone $periodQuery)->where('type', 'income')->sum('amount');
        $periodExpense = (float) (clone $periodQuery)->where('type', 'expense')->sum('amount');

        $incomeByCategory = (clone $periodQuery)
            ->where('type', 'income')
            ->selectRaw('category, SUM(amount) as total')
            ->groupBy('category')
            ->orderByDesc('total')
            ->get()
            ->map(function (FinancialLedger $row): array {
                return [
                    'category' => $row->category,
                    'total' => (float) $row->total,
                ];
            })
            ->values()
            ->all();

        $expenseByCategory = (clone $periodQuery)
            ->where('type', 'expense')
            ->selectRaw('category, SUM(amount) as total')
            ->groupBy('category')
            ->orderByDesc('total')
            ->get()
            ->map(function (FinancialLedger $row): array {
                return [
                    'category' => $row->category,
                    'total' => (float) $row->total,
                ];
            })
            ->values()
            ->all();

        $latestIncomeAmount = (float) (FinancialLedger::query()
            ->where('type', 'income')
            ->orderByDesc('transaction_date')
            ->latest('id')
            ->value('amount') ?? 0);

        $verifiedReports = FinancialReport::query()
            ->where('status', 'verified_by_church')
            ->orderByDesc('period_end')
            ->take(6)
            ->get()
            ->map(function (FinancialReport $report): array {
                return [
                    'id' => $report->id,
                    'report_number' => $report->report_number,
                    'title' => $report->title,
                    'period_start' => $report->period_start->format('Y-m-d'),
                    'period_end' => $report->period_end->format('Y-m-d'),
                    'total_income' => (float) $report->total_income,
                    'total_expense' => (float) $report->total_expense,
                    'ending_balance' => (float) $report->ending_balance,
                ];
            })
            ->values()
            ->all();

        $latestReportStatus = FinancialReport::query()
            ->latest('period_end')
            ->value('status');

        return [
            'ending_balance' => $overallIncome - $overallExpense,
            'total_income' => $overallIncome,
            'total_expense' => $overallExpense,
            'period_label' => $periodLabel,
            'period_income' => $periodIncome,
            'period_expense' => $periodExpense,
            'period_net' => $periodIncome - $periodExpense,
            'latest_income_amount' => $latestIncomeAmount,
            'latest_verified_report_status' => $latestReportStatus,
            'income_by_category' => $incomeByCategory,
            'expense_by_category' => $expenseByCategory,
            'verified_reports' => $verifiedReports,
        ];
    }
}
