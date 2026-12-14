<?php

namespace App\Http\Controllers;

use App\Services\FinancialLedgerService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MemberFinanceController extends Controller
{
    public function __construct(
        private readonly FinancialLedgerService $ledgerService,
    ) {}

    /**
     * Menampilkan ringkasan transparansi kas PPGT yang diizinkan bagi anggota (nominal agregat tanpa nota internal).
     */
    public function index(Request $request): Response
    {
        $monthParam = trim((string) $request->string('month', ''));
        $yearParam = trim((string) $request->string('year', ''));

        $now = now('Asia/Makassar');
        $activeYear = preg_match('/^\d{4}$/', $yearParam)
            ? (int) $yearParam
            : (int) $now->format('Y');

        $activeMonth = null;
        if ($monthParam !== '' && ctype_digit($monthParam) && (int) $monthParam >= 1 && (int) $monthParam <= 12) {
            $activeMonth = (int) $monthParam;
        } elseif (! $request->has('month') && ! $request->has('year')) {
            $activeMonth = (int) $now->format('n');
        }

        $transparencySummary = $this->ledgerService->getTransparencySummary($activeMonth, $activeYear);
        $availableYears = $this->ledgerService->getAvailableYears();

        if ($availableYears->isEmpty()) {
            $availableYears = collect([(string) $activeYear]);
        }

        return Inertia::render('Member/FinanceTransparency', [
            'summary' => $transparencySummary,
            'availableYears' => $availableYears,
            'filters' => [
                'month' => $activeMonth ? (string) $activeMonth : '',
                'year' => (string) $activeYear,
            ],
        ]);
    }
}
