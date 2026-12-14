<?php

namespace App\Http\Controllers;

use App\Models\PpgtProfile;
use App\Models\User;
use App\Models\WorshipSchedule;
use App\Services\FinancialLedgerService;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function __construct(
        private readonly FinancialLedgerService $ledgerService,
    ) {}

    public function index(): Response
    {
        $nearestSchedule = WorshipSchedule::with(['scheduleRosters.user'])
            ->upcoming()
            ->orderBy('event_date', 'asc')
            ->orderBy('start_time', 'asc')
            ->first();

        $now = now('Asia/Makassar');
        $financeSummary = $this->ledgerService->getTransparencySummary(
            (int) $now->format('n'),
            (int) $now->format('Y')
        );

        return Inertia::render('Admin/Dashboard', [
            'nearestSchedule' => $nearestSchedule,
            'financeSummary' => $financeSummary,
            'stats' => [
                'count_user' => User::where('role', 'ppgt_member')->count(),
                'count_pending' => PpgtProfile::with('user')->where('verification_status', 'pending')->count(),
                'count_approved' => PpgtProfile::with('user')->where('verification_status', 'approved')->count(),
                'is_eligible' => User::where('is_eligible_for_duty', true)->count(),
                'lokal' => PpgtProfile::where('residence_type', 'lokal_batakan')->count(),
                'perantau' => PpgtProfile::where('residence_type', 'perantau')->count(),
                'pending_verification' => PpgtProfile::with('user')
                    ->where('verification_status', 'pending')
                    ->latest()
                    ->take(5)
                    ->get(),
            ],
        ]);
    }
}
