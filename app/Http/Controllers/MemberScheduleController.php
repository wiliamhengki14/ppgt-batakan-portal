<?php

namespace App\Http\Controllers;

use App\Models\ScheduleRoster;
use App\Models\WorshipSchedule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Inertia\Inertia;
use Inertia\Response;

class MemberScheduleController extends Controller
{
    /**
     * Tampilkan halaman menu Jadwal Ibadah & Roster lengkap untuk anggota.
     */
    public function index(Request $request): Response
    {
        $category = $request->string('category')->toString();
        $sector = trim($request->string('sector')->toString());
        $search = trim($request->string('search')->toString());

        $allowedCategories = ['ibadah_ppgt', 'gabungan', 'khusus'];
        $activeCategory = in_array($category, $allowedCategories, true) ? $category : 'all';
        $activeSector = $sector !== '' && $sector !== 'all' ? $sector : 'all';

        $baseQuery = WorshipSchedule::with(['scheduleRosters.user'])
            ->when($activeCategory !== 'all', function ($query) use ($activeCategory): void {
                $query->where('category', $activeCategory);
            })
            ->when($activeSector !== 'all', function ($query) use ($activeSector): void {
                $query->where('sector', $activeSector);
            })
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($subQuery) use ($like): void {
                    $subQuery
                        ->where('title', 'like', $like)
                        ->orWhere('location', 'like', $like)
                        ->orWhere('sector', 'like', $like)
                        ->orWhere('bible_reading', 'like', $like)
                        ->orWhere('preacher_name', 'like', $like);
                });
            });

        $upcomingSchedules = (clone $baseQuery)
            ->upcoming()
            ->orderBy('event_date', 'asc')
            ->orderBy('start_time', 'asc')
            ->get();

        $pastSchedules = (clone $baseQuery)
            ->past()
            ->orderBy('event_date', 'desc')
            ->orderBy('start_time', 'desc')
            ->get();

        return Inertia::render('Member/WorshipSchedules', [
            'upcomingSchedules' => $upcomingSchedules,
            'pastSchedules' => $pastSchedules,
            'filters' => [
                'category' => $activeCategory,
                'sector' => $activeSector,
                'search' => $search,
            ],
        ]);
    }

    /**
     * Konfirmasi anggota siap hadir bertugas pada jadwal ibadah terkait.
     */
    public function confirm(Request $request, ScheduleRoster $scheduleRoster): RedirectResponse
    {
        if ($scheduleRoster->user_id !== $request->user()->id) {
            abort(403, 'Anda tidak berhak mengonfirmasi jadwal petugas lain.');
        }

        $scheduleRoster->update([
            'confirmation_status' => 'confirmed',
            'notes' => null,
            'confirmed_at' => now(),
        ]);

        return Redirect::back();
    }

    /**
     * Tandai anggota berhalangan bertugas disertai alasan (notes).
     */
    public function decline(Request $request, ScheduleRoster $scheduleRoster): RedirectResponse
    {
        if ($scheduleRoster->user_id !== $request->user()->id) {
            abort(403, 'Anda tidak berhak mengubah status jadwal petugas lain.');
        }

        $validated = $request->validate([
            'notes' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'notes.required' => 'Alasan berhalangan wajib diisi.',
            'notes.min' => 'Alasan berhalangan minimal 5 karakter.',
            'notes.max' => 'Alasan berhalangan maksimal 500 karakter.',
        ]);

        $scheduleRoster->update([
            'confirmation_status' => 'declined',
            'notes' => trim($validated['notes']),
            'confirmed_at' => now(),
        ]);

        return Redirect::back();
    }
}
