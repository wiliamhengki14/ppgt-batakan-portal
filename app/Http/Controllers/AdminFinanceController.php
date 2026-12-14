<?php

namespace App\Http\Controllers;

use App\Models\FinancialLedger;
use App\Models\FinancialReport;
use App\Services\FinancialLedgerService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminFinanceController extends Controller
{
    public function __construct(
        private readonly FinancialLedgerService $ledgerService,
    ) {}

    /**
     * Menampilkan buku kas digital dengan kalkulasi saldo otomatis dan filter periode/kategori.
     */
    public function index(Request $request): Response
    {
        $filters = $this->extractFilters($request);

        $transactionsQuery = FinancialLedger::query()
            ->with('creator:id,name');

        $this->ledgerService->applyFilters($transactionsQuery, $filters);

        $transactions = $transactionsQuery
            ->orderByDesc('transaction_date')
            ->latest('id')
            ->get();

        $summary = $this->ledgerService->getAdminSummary($filters);
        $availableYears = $this->ledgerService->getAvailableYears();
        $standardCategories = $this->ledgerService->categories();

        $usedCategories = FinancialLedger::query()
            ->select('category')
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->all();

        $allCategories = collect(array_merge(
            $standardCategories['income'],
            $standardCategories['expense'],
            $usedCategories
        ))
            ->unique()
            ->values()
            ->all();

        return Inertia::render('Admin/Finance', [
            'transactions' => $transactions,
            'summary' => $summary,
            'availableYears' => $availableYears,
            'categoryOptions' => $standardCategories,
            'allCategories' => $allCategories,
            'filters' => [
                'month' => $filters['month'] ? (string) $filters['month'] : '',
                'quarter' => $filters['quarter'] ? (string) $filters['quarter'] : '',
                'year' => $filters['year'] ? (string) $filters['year'] : '',
                'start_date' => $filters['start_date'] ?? '',
                'end_date' => $filters['end_date'] ?? '',
                'type' => $filters['type'] ?? '',
                'category' => $filters['category'] ?? '',
                'search' => $filters['search'] ?? '',
            ],
        ]);
    }

    /**
     * Mengekspor Surat Resmi LPJ Keuangan dalam format PDF berdasarkan filter bulan/triwulan/tahun.
     */
    public function exportPdf(Request $request): HttpResponse
    {
        $filters = $this->extractFilters($request);
        $now = now('Asia/Makassar');

        if (($filters['month'] || $filters['quarter']) && empty($filters['year']) && empty($filters['start_date']) && empty($filters['end_date'])) {
            $filters['year'] = (int) $now->format('Y');
        }

        $periodMeta = $this->ledgerService->resolveReportPeriod($filters);

        $transactionsQuery = FinancialLedger::query()->with('creator:id,name');
        $this->ledgerService->applyFilters($transactionsQuery, $filters);

        $transactions = $transactionsQuery
            ->orderBy('transaction_date')
            ->orderBy('id')
            ->get();

        $periodIncome = (float) $transactions->where('type', 'income')->sum('amount');
        $periodExpense = (float) $transactions->where('type', 'expense')->sum('amount');
        $openingBalance = $periodMeta['opening_balance'];
        $endingBalance = $openingBalance + $periodIncome - $periodExpense;

        $reportTitle = trim((string) $request->string('report_title', '')) ?: 'LAPORAN PERTANGGUNGJAWABAN (LPJ) KEUANGAN';
        $defaultNumber = sprintf('LPJ-%03d/PPGT-BTK/%s', FinancialReport::query()->count() + 1, $now->format('Y'));
        $reportNumber = trim((string) $request->string('report_number', '')) ?: $defaultNumber;

        $ketuaName = trim((string) $request->string('ketua_name', '')) ?: 'Ketua PPGT Jemaat Batakan';
        $bendaharaName = trim((string) $request->string('bendahara_name', '')) ?: (Auth::user()?->name ?: 'Bendahara PPGT Jemaat Batakan');
        $majelisName = trim((string) $request->string('majelis_name', '')) ?: 'Majelis Gereja Jemaat Batakan';

        if ($request->boolean('save_report')) {
            $periodStart = $periodMeta['period_start']
                ?? ($transactions->first()?->transaction_date?->toDateString() ?? $now->toDateString());
            $periodEnd = $periodMeta['period_end']
                ?? ($transactions->last()?->transaction_date?->toDateString() ?? $now->toDateString());

            $uniqueReportNumber = $reportNumber;
            if (FinancialReport::query()->where('report_number', $uniqueReportNumber)->exists()) {
                $uniqueReportNumber = $reportNumber.'-'.$now->format('His');
            }

            FinancialReport::create([
                'report_number' => $uniqueReportNumber,
                'title' => $reportTitle.' — '.$periodMeta['period_label'],
                'period_start' => $periodStart,
                'period_end' => $periodEnd,
                'total_income' => $periodIncome,
                'total_expense' => $periodExpense,
                'ending_balance' => $endingBalance,
                'status' => 'draft',
                'created_by' => Auth::id(),
            ]);
        }

        $logoDataUri = null;
        $logoPath = public_path('storage/images.png');
        if (is_file($logoPath) && is_readable($logoPath)) {
            $logoContents = file_get_contents($logoPath);
            if ($logoContents !== false) {
                $logoDataUri = 'data:image/png;base64,'.base64_encode($logoContents);
            }
        }

        $pdf = Pdf::loadView('finance.lpj-pdf', [
            'logoDataUri' => $logoDataUri,
            'reportTitle' => $reportTitle,
            'reportNumber' => $reportNumber,
            'periodLabel' => $periodMeta['period_label'],
            'periodRangeText' => $periodMeta['range_text'],
            'openingBalance' => $openingBalance,
            'periodIncome' => $periodIncome,
            'periodExpense' => $periodExpense,
            'endingBalance' => $endingBalance,
            'transactions' => $transactions,
            'printedAt' => $now->locale('id')->translatedFormat('d F Y'),
            'ketuaName' => $ketuaName,
            'bendaharaName' => $bendaharaName,
            'majelisName' => $majelisName,
        ])->setPaper('a4', 'portrait');

        $slug = Str::slug($periodMeta['period_label'] ?: $now->format('Y-m-d'));
        $filename = "lpj-keuangan-ppgt-{$slug}.pdf";

        return $pdf->download($filename);
    }

    /**
     * Mengekspor rekap transaksi kas terfilter ke file CSV kompatibel Excel sebagai arsip bendahara.
     */
    public function exportExcel(Request $request): StreamedResponse
    {
        $filters = $this->extractFilters($request);

        $transactionsQuery = FinancialLedger::query()->with('creator:id,name');
        $this->ledgerService->applyFilters($transactionsQuery, $filters);

        $transactions = $transactionsQuery
            ->orderBy('transaction_date')
            ->orderBy('id')
            ->get();

        $summary = $this->ledgerService->getAdminSummary($filters);
        $now = now('Asia/Makassar');
        $filename = 'rekap-kas-ppgt-'.$now->format('Ymd-His').'.csv';

        return response()->streamDownload(function () use ($transactions, $summary): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // BOM UTF-8 agar Microsoft Excel membaca karakter teks dengan benar.
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'No',
                'Tanggal',
                'Jenis',
                'Kategori',
                'Keterangan',
                'Pemasukan (Rp)',
                'Pengeluaran (Rp)',
                'Dicatat Oleh',
            ]);

            foreach ($transactions as $index => $item) {
                $amount = (float) $item->amount;
                fputcsv($handle, [
                    $index + 1,
                    $item->transaction_date?->format('Y-m-d') ?? '-',
                    $item->type === 'income' ? 'Pemasukan' : 'Pengeluaran',
                    $this->sanitizeCsvCell($item->category),
                    $item->description ? $this->sanitizeCsvCell($item->description) : '-',
                    $item->type === 'income' ? $amount : 0,
                    $item->type === 'expense' ? $amount : 0,
                    $this->sanitizeCsvCell($item->creator?->name ?? '-'),
                ]);
            }

            fputcsv($handle, []);
            fputcsv($handle, ['', '', '', '', 'Total Pemasukan Periode', $summary['period']['total_income'], 0, '']);
            fputcsv($handle, ['', '', '', '', 'Total Pengeluaran Periode', 0, $summary['period']['total_expense'], '']);
            fputcsv($handle, ['', '', '', '', 'Selisih Periode Filter', $summary['period']['net_balance'], '', '']);
            fputcsv($handle, ['', '', '', '', 'Saldo Kas Akhir Keseluruhan', $summary['overall']['ending_balance'], '', '']);

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Menyimpan transaksi kas masuk atau kas keluar baru beserta bukti nota opsional ke disk privat.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateTransaction($request);

        $receiptPath = null;
        if ($request->hasFile('receipt')) {
            $receiptPath = Storage::disk('local')->putFile(
                'finance/receipts',
                $request->file('receipt')
            );
        }

        FinancialLedger::create([
            'transaction_date' => $validated['transaction_date'],
            'type' => $validated['type'],
            'category' => $validated['category'],
            'amount' => $validated['amount'],
            'description' => $validated['description'] ?? null,
            'receipt_path' => $receiptPath,
            'created_by' => Auth::id(),
        ]);

        return back()->with('success', 'Transaksi kas berhasil dicatat.');
    }

    /**
     * Memperbarui transaksi kas yang sudah tercatat serta mengganti atau menghapus nota bila diminta.
     */
    public function update(Request $request, FinancialLedger $financialLedger): RedirectResponse
    {
        $validated = $this->validateTransaction($request, true);
        $receiptPath = $financialLedger->receipt_path;

        if ($request->boolean('remove_receipt') && $receiptPath) {
            if (Storage::disk('local')->exists($receiptPath)) {
                Storage::disk('local')->delete($receiptPath);
            }
            $receiptPath = null;
        }

        if ($request->hasFile('receipt')) {
            if ($receiptPath && Storage::disk('local')->exists($receiptPath)) {
                Storage::disk('local')->delete($receiptPath);
            }
            $receiptPath = Storage::disk('local')->putFile(
                'finance/receipts',
                $request->file('receipt')
            );
        }

        $financialLedger->update([
            'transaction_date' => $validated['transaction_date'],
            'type' => $validated['type'],
            'category' => $validated['category'],
            'amount' => $validated['amount'],
            'description' => $validated['description'] ?? null,
            'receipt_path' => $receiptPath,
        ]);

        return back()->with('success', 'Transaksi kas berhasil diperbarui.');
    }

    /**
     * Menghapus transaksi kas beserta file bukti nota fisik pada penyimpanan privat.
     */
    public function destroy(FinancialLedger $financialLedger): RedirectResponse
    {
        if ($financialLedger->receipt_path && Storage::disk('local')->exists($financialLedger->receipt_path)) {
            Storage::disk('local')->delete($financialLedger->receipt_path);
        }

        $financialLedger->delete();

        return back()->with('success', 'Transaksi kas dan bukti nota berhasil dihapus.');
    }

    /**
     * Menyajikan foto nota transaksi dari penyimpanan privat khusus Admin/Bendahara.
     */
    public function showReceipt(FinancialLedger $financialLedger): StreamedResponse|BinaryFileResponse
    {
        if (! $financialLedger->receipt_path || ! Storage::disk('local')->exists($financialLedger->receipt_path)) {
            abort(404, 'Bukti nota tidak ditemukan.');
        }

        return Storage::disk('local')->response($financialLedger->receipt_path);
    }

    /**
     * Ekstrak dan sanitasi parameter filter buku kas dari request.
     *
     * @return array{
     *     month: int|null,
     *     quarter: int|null,
     *     year: int|null,
     *     start_date: string|null,
     *     end_date: string|null,
     *     type: string|null,
     *     category: string|null,
     *     search: string|null
     * }
     */
    private function extractFilters(Request $request): array
    {
        $monthParam = trim((string) $request->string('month', ''));
        $quarterParam = trim((string) $request->string('quarter', ''));
        $yearParam = trim((string) $request->string('year', ''));
        $startDateParam = trim((string) $request->string('start_date', ''));
        $endDateParam = trim((string) $request->string('end_date', ''));
        $typeParam = trim((string) $request->string('type', ''));
        $categoryParam = trim((string) $request->string('category', ''));
        $searchParam = trim((string) $request->string('search', ''));

        $activeMonth = ctype_digit($monthParam) && (int) $monthParam >= 1 && (int) $monthParam <= 12
            ? (int) $monthParam
            : null;
        $activeQuarter = ctype_digit($quarterParam) && (int) $quarterParam >= 1 && (int) $quarterParam <= 4
            ? (int) $quarterParam
            : null;
        $activeYear = preg_match('/^\d{4}$/', $yearParam) ? (int) $yearParam : null;
        $activeStartDate = preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDateParam) ? $startDateParam : null;
        $activeEndDate = preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDateParam) ? $endDateParam : null;
        $activeType = in_array($typeParam, ['income', 'expense'], true) ? $typeParam : null;

        return [
            'month' => $activeMonth,
            'quarter' => $activeQuarter,
            'year' => $activeYear,
            'start_date' => $activeStartDate,
            'end_date' => $activeEndDate,
            'type' => $activeType,
            'category' => $categoryParam !== '' ? $categoryParam : null,
            'search' => $searchParam !== '' ? $searchParam : null,
        ];
    }

    /**
     * Cegah injeksi formula spreadsheet pada sel teks CSV.
     */
    private function sanitizeCsvCell(string $value): string
    {
        $trimmed = ltrim($value);
        if (
            $trimmed !== '' && (
                str_starts_with($trimmed, '=')
                || str_starts_with($trimmed, '+')
                || str_starts_with($trimmed, '-')
                || str_starts_with($trimmed, '@')
            )
        ) {
            return "'".$value;
        }

        return $value;
    }

    /**
     * Validasi input transaksi keuangan.
     *
     * @return array{
     *     transaction_date: string,
     *     type: string,
     *     category: string,
     *     amount: string|float|int,
     *     description?: string|null
     * }
     */
    private function validateTransaction(Request $request, bool $isUpdate = false): array
    {
        $rules = [
            'transaction_date' => ['required', 'date'],
            'type' => ['required', 'in:income,expense'],
            'category' => ['required', 'string', 'max:100'],
            'amount' => ['required', 'numeric', 'min:1'],
            'description' => ['nullable', 'string', 'max:1000'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];

        if ($isUpdate) {
            $rules['remove_receipt'] = ['nullable', 'boolean'];
        }

        return $request->validate(
            $rules,
            [
                'transaction_date.required' => 'Tanggal transaksi wajib diisi.',
                'type.required' => 'Jenis transaksi wajib dipilih.',
                'type.in' => 'Jenis transaksi harus pemasukan atau pengeluaran.',
                'category.required' => 'Kategori transaksi wajib dipilih.',
                'amount.required' => 'Nominal transaksi wajib diisi.',
                'amount.numeric' => 'Nominal transaksi harus berupa angka.',
                'amount.min' => 'Nominal transaksi minimal Rp 1.',
                'receipt.mimes' => 'Foto nota harus berformat JPG, JPEG, PNG, atau WebP.',
                'receipt.max' => 'Ukuran foto nota maksimal 5 MB.',
            ],
            [
                'transaction_date' => 'tanggal transaksi',
                'type' => 'jenis transaksi',
                'category' => 'kategori',
                'amount' => 'nominal',
                'description' => 'keterangan',
                'receipt' => 'foto nota',
            ]
        );
    }
}
