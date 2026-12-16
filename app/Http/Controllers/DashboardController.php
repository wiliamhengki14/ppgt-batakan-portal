<?php

namespace App\Http\Controllers;

use App\Models\Devotional;
use App\Models\PpgtProfile;
use App\Models\ScheduleRoster;
use App\Models\User;
use App\Models\WorshipSchedule;
use App\Services\FinancialLedgerService;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(
        private readonly FinancialLedgerService $ledgerService,
    ) {}

    public function index(): Response
    {
        $user = Auth::user();
        $user?->load('profile');
        $count_user = User::where('role', 'ppgt_member')->count();
        $newMember = User::where('role', 'ppgt_member')->where('created_at', '>=', now()->subDays(7))->count();

        $upcomingDuties = $user
            ? ScheduleRoster::with('worshipSchedule')
                ->where('user_id', $user->id)
                ->whereHas('worshipSchedule', function ($query): void {
                    $query->upcoming();
                })
                ->get()
                ->sortBy(function (ScheduleRoster $roster): string {
                    $date = $roster->worshipSchedule?->event_date?->format('Y-m-d') ?? '9999-12-31';
                    $time = $roster->worshipSchedule?->start_time ?? '23:59:59';

                    return $date.' '.$time;
                })
                ->values()
            : collect();

        $upcomingSchedules = WorshipSchedule::with(['scheduleRosters.user'])
            ->upcoming()
            ->orderBy('event_date', 'asc')
            ->orderBy('start_time', 'asc')
            ->take(3)
            ->get();

        $now = now('Asia/Makassar');
        $financeSummary = $this->ledgerService->getTransparencySummary(
            (int) $now->format('n'),
            (int) $now->format('Y')
        );

        $latestDevotional = Devotional::query()
            ->published()
            ->orderByDesc('published_at')
            ->latest('id')
            ->first();

        return Inertia::render('Dashboard', [
            'user' => $user,
            'profile' => $user?->profile,
            'count_user' => $count_user,
            'upcomingDuties' => $upcomingDuties,
            'upcomingSchedules' => $upcomingSchedules,
            'latestDevotional' => $latestDevotional,
            'financeSummary' => [
                'ending_balance' => $financeSummary['ending_balance'],
                'period_label' => $financeSummary['period_label'],
                'period_income' => $financeSummary['period_income'],
                'period_expense' => $financeSummary['period_expense'],
                'latest_income_amount' => $financeSummary['latest_income_amount'],
            ],
            'stats' => [
                'lokal_ppgt' => PpgtProfile::where('residence_type', 'lokal_batakan')->count(),
                'perantau_ppgt' => PpgtProfile::where('residence_type', 'perantau')->count(),
                'new_member' => $newMember,
            ],
        ]);
    }

    public function detail(): Response
    {
        return Inertia::render('Welcome');
    }
}
