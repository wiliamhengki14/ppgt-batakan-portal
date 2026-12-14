<?php

namespace App\Http\Controllers;

use App\Models\ScheduleRoster;
use App\Models\User;
use App\Models\WorshipSchedule;
use App\Services\FairShuffleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorshipScheduleController extends Controller
{
    /**
     * Tampilkan daftar jadwal ibadah mendatang dan riwayat ibadah yang sudah terlaksana.
     */
    public function index(Request $request): Response
    {
        $category = $request->string('category')->toString();
        $sector = trim($request->string('sector')->toString());
        $search = trim($request->string('search')->toString());

        $allowedCategories = ['ibadah_ppgt', 'gabungan', 'khusus'];
        $activeCategory = in_array($category, $allowedCategories, true) ? $category : 'all';
        $activeSector = $sector !== '' && $sector !== 'all' ? $sector : 'all';

        $baseQuery = WorshipSchedule::with(['creator', 'scheduleRosters.user'])
            ->withCount('scheduleRosters')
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
                        ->orWhere('preacher_name', 'like', $like)
                        ->orWhere('description', 'like', $like);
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

        $upcomingTotal = WorshipSchedule::upcoming()->count();
        $totalSchedules = WorshipSchedule::count();

        $members = User::where('role', 'ppgt_member')
            ->withCount([
                'scheduleRosters as assigned_rosters_count' => function ($query): void {
                    $query->where('confirmation_status', '!=', 'declined');
                },
            ])
            ->orderByDesc('is_eligible_for_duty')
            ->orderBy('assigned_rosters_count')
            ->orderBy('duty_count')
            ->orderBy('name')
            ->get(['id', 'name', 'is_eligible_for_duty', 'duty_count', 'last_duty_at']);

        return Inertia::render('Admin/WorshipSchedules', [
            'upcomingSchedules' => $upcomingSchedules,
            'pastSchedules' => $pastSchedules,
            'members' => $members,
            'stats' => [
                'upcoming' => $upcomingTotal,
                'past' => max(0, $totalSchedules - $upcomingTotal),
                'total' => $totalSchedules,
            ],
            'filters' => [
                'category' => $activeCategory,
                'sector' => $activeSector,
                'search' => $search,
            ],
        ]);
    }

    /**
     * Simpan jadwal ibadah mingguan baru.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateSchedule($request);

        WorshipSchedule::create([
            ...$validated,
            'created_by' => $request->user()->id,
        ]);

        return Redirect::back();
    }

    /**
     * Perbarui data jadwal ibadah yang sudah ada.
     */
    public function update(Request $request, WorshipSchedule $worshipSchedule): RedirectResponse
    {
        $validated = $this->validateSchedule($request);

        $worshipSchedule->update($validated);

        return Redirect::back();
    }

    /**
     * Hapus jadwal ibadah beserta roster terkait.
     */
    public function destroy(WorshipSchedule $worshipSchedule): RedirectResponse
    {
        DB::transaction(function () use ($worshipSchedule): void {
            $worshipSchedule->delete();
        });

        return Redirect::back();
    }

    /**
     * Simpan atau perbarui daftar petugas roster pada jadwal ibadah.
     */
    public function syncRosters(
        Request $request,
        WorshipSchedule $worshipSchedule,
        FairShuffleService $fairShuffle,
    ): RedirectResponse {
        $validated = $request->validate([
            'rosters' => ['required', 'array'],
            'rosters.*.role_name' => ['required', 'in:penghimpun,pemusik,liturgis,mc,pelayan_firman'],
            'rosters.*.user_id' => ['nullable', 'integer', 'exists:users,id'],
            'rosters.*.custom_name' => ['nullable', 'string', 'max:255'],
            'rosters.*.is_auto_assigned' => ['nullable', 'boolean'],
        ]);

        $assignedUserIds = collect($validated['rosters'])
            ->pluck('user_id')
            ->filter(fn ($id): bool => $id !== null)
            ->map(fn ($id): int => (int) $id);

        if ($assignedUserIds->count() !== $assignedUserIds->unique()->count()) {
            throw ValidationException::withMessages([
                'rosters' => 'Satu anggota tidak boleh ditugaskan pada dua peran berbeda dalam jadwal ibadah yang sama.',
            ]);
        }

        DB::transaction(function () use ($validated, $worshipSchedule, $fairShuffle): void {
            $existingByRole = $worshipSchedule->scheduleRosters()
                ->get()
                ->keyBy('role_name');

            $keptRoles = [];

            foreach ($validated['rosters'] as $slot) {
                $roleName = $slot['role_name'];
                $userId = isset($slot['user_id']) ? (int) $slot['user_id'] : null;
                $customName = isset($slot['custom_name']) ? trim((string) $slot['custom_name']) : null;
                if ($customName === '') {
                    $customName = null;
                }

                if ($userId === null && $customName === null) {
                    continue;
                }

                $keptRoles[] = $roleName;
                $existing = $existingByRole->get($roleName);
                $isAutoAssigned = $userId !== null && (bool) ($slot['is_auto_assigned'] ?? false);

                if ($existing) {
                    $oldUserId = $existing->user_id;
                    $sameAssignee = $oldUserId === $userId
                        && $existing->custom_name === ($userId ? null : $customName);

                    $existing->update([
                        'user_id' => $userId,
                        'custom_name' => $userId ? null : $customName,
                        'is_auto_assigned' => $sameAssignee ? $existing->is_auto_assigned : $isAutoAssigned,
                        'confirmation_status' => $sameAssignee ? $existing->confirmation_status : 'pending',
                        'notes' => $sameAssignee ? $existing->notes : null,
                        'confirmed_at' => $sameAssignee ? $existing->confirmed_at : null,
                    ]);

                    if (! $sameAssignee) {
                        $fairShuffle->adjustUserDutyStats($oldUserId, $userId, $worshipSchedule);
                    }
                } else {
                    ScheduleRoster::create([
                        'schedule_id' => $worshipSchedule->id,
                        'role_name' => $roleName,
                        'user_id' => $userId,
                        'custom_name' => $userId ? null : $customName,
                        'is_auto_assigned' => $isAutoAssigned,
                        'confirmation_status' => 'pending',
                    ]);

                    $fairShuffle->adjustUserDutyStats(null, $userId, $worshipSchedule);
                }
            }

            $removedRosters = $worshipSchedule->scheduleRosters()
                ->whereNotIn('role_name', $keptRoles)
                ->get();

            foreach ($removedRosters as $removed) {
                $fairShuffle->adjustUserDutyStats($removed->user_id, null, $worshipSchedule);
                $removed->delete();
            }
        });

        return Redirect::back();
    }

    /**
     * Jalankan algoritma Fair-Shuffle untuk mengacak kandidat pelayan secara adil.
     */
    public function fairShuffle(
        Request $request,
        WorshipSchedule $worshipSchedule,
        FairShuffleService $fairShuffle,
    ): JsonResponse|RedirectResponse {
        $validated = $request->validate([
            'roles' => ['nullable', 'array'],
            'roles.*' => ['string', 'in:penghimpun,pemusik,liturgis,mc,pelayan_firman'],
            'excluded_user_ids' => ['nullable', 'array'],
            'excluded_user_ids.*' => ['integer'],
        ]);

        $rolesToFill = ! empty($validated['roles']) ? $validated['roles'] : FairShuffleService::ROLES;
        $excludedUserIds = $validated['excluded_user_ids'] ?? [];

        $result = $fairShuffle->generateAssignments($worshipSchedule, $rolesToFill, $excludedUserIds);

        if ($request->wantsJson()) {
            return response()->json($result);
        }

        DB::transaction(function () use ($result, $worshipSchedule, $fairShuffle): void {
            $existingByRole = $worshipSchedule->scheduleRosters()->get()->keyBy('role_name');

            foreach ($result['assignments'] as $assignment) {
                $userId = $assignment['user_id'];
                if ($userId === null) {
                    continue;
                }

                $roleName = $assignment['role_name'];
                $existing = $existingByRole->get($roleName);

                if ($existing) {
                    $oldUserId = $existing->user_id;
                    $existing->update([
                        'user_id' => $userId,
                        'custom_name' => null,
                        'is_auto_assigned' => true,
                        'confirmation_status' => 'pending',
                        'notes' => null,
                        'confirmed_at' => null,
                    ]);

                    if ($oldUserId !== $userId) {
                        $fairShuffle->adjustUserDutyStats($oldUserId, $userId, $worshipSchedule);
                    }
                } else {
                    ScheduleRoster::create([
                        'schedule_id' => $worshipSchedule->id,
                        'role_name' => $roleName,
                        'user_id' => $userId,
                        'custom_name' => null,
                        'is_auto_assigned' => true,
                        'confirmation_status' => 'pending',
                    ]);

                    $fairShuffle->adjustUserDutyStats(null, $userId, $worshipSchedule);
                }
            }
        });

        return Redirect::back();
    }

    /**
     * Acak ulang 1 slot khusus untuk mengganti petugas yang berhalangan (declined)
     * tanpa mengubah petugas pada peran lainnya.
     */
    public function reshuffleSlot(
        WorshipSchedule $worshipSchedule,
        ScheduleRoster $scheduleRoster,
        FairShuffleService $fairShuffle,
    ): RedirectResponse {
        abort_unless($scheduleRoster->schedule_id === $worshipSchedule->id, 404);

        $candidate = $fairShuffle->pickReplacementCandidate($worshipSchedule, $scheduleRoster);

        if (! $candidate) {
            return Redirect::back()->withErrors([
                'reshuffle' => 'Tidak ada kandidat anggota siap tugas lain yang tersedia untuk menggantikan slot ini.',
            ]);
        }

        DB::transaction(function () use ($worshipSchedule, $scheduleRoster, $candidate, $fairShuffle): void {
            $oldUserId = $scheduleRoster->user_id;

            $scheduleRoster->update([
                'user_id' => $candidate->id,
                'custom_name' => null,
                'is_auto_assigned' => true,
                'confirmation_status' => 'pending',
                'notes' => null,
                'confirmed_at' => null,
            ]);

            $fairShuffle->adjustUserDutyStats($oldUserId, $candidate->id, $worshipSchedule);
        });

        return Redirect::back();
    }

    /**
     * Validasi input form tambah/edit jadwal ibadah.
     *
     * @return array<string, mixed>
     */
    private function validateSchedule(Request $request): array
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'in:ibadah_ppgt,gabungan,khusus'],
            'event_date' => ['required', 'date'],
            'start_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'location' => ['required', 'string', 'max:255'],
            'sector' => ['required', 'string', 'max:100'],
            'bible_reading' => ['required', 'string', 'max:255'],
            'preacher_name' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
        ], [
            'title.required' => 'Judul ibadah wajib diisi.',
            'category.required' => 'Kategori ibadah wajib dipilih.',
            'category.in' => 'Kategori ibadah tidak valid.',
            'event_date.required' => 'Tanggal ibadah wajib diisi.',
            'event_date.date' => 'Format tanggal ibadah tidak valid.',
            'start_time.required' => 'Waktu mulai ibadah wajib diisi.',
            'start_time.regex' => 'Format waktu harus HH:MM (contoh: 17:00).',
            'location.required' => 'Lokasi atau tuan rumah wajib diisi.',
            'sector.required' => 'Sektor pelayanan wajib dipilih.',
            'bible_reading.required' => 'Bacaan Alkitab wajib diisi.',
        ], [
            'title' => 'Judul ibadah',
            'category' => 'Kategori ibadah',
            'event_date' => 'Tanggal ibadah',
            'start_time' => 'Waktu mulai',
            'location' => 'Lokasi / Tuan Rumah',
            'sector' => 'Sektor',
            'bible_reading' => 'Bacaan Alkitab',
            'preacher_name' => 'Pelayan Firman / Pengkhotbah',
            'description' => 'Catatan tambahan',
        ]);

        if (strlen($validated['start_time']) === 5) {
            $validated['start_time'] .= ':00';
        }

        return $validated;
    }
}
