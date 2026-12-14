<?php

namespace App\Services;

use App\Models\ScheduleRoster;
use App\Models\User;
use App\Models\WorshipSchedule;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;

class FairShuffleService
{
    /**
     * Daftar peran baku pada tabel schedule_rosters.
     *
     * @var array<int, string>
     */
    public const ROLES = [
        'pelayan_firman',
        'liturgis',
        'penghimpun',
        'pemusik',
        'mc',
    ];

    /**
     * Buat kandidat penugasan Fair-Shuffle untuk peran yang diminta tanpa duplikasi anggota.
     *
     * @param  array<int, string>  $rolesToFill
     * @param  array<int, int>  $excludedUserIds
     * @return array{
     *     assignments: array<int, array{role_name: string, user_id: int|null, user_name: string|null, duty_count: int, assigned_rosters_count: int}>,
     *     unfilled_roles: array<int, string>
     * }
     */
    public function generateAssignments(
        WorshipSchedule $schedule,
        array $rolesToFill = self::ROLES,
        array $excludedUserIds = [],
    ): array {
        $takenUserIds = array_values(array_unique(array_filter(array_map('intval', $excludedUserIds))));
        $candidates = $this->eligibleCandidatesQuery($takenUserIds)->get();

        $assignments = [];
        $unfilledRoles = [];

        foreach ($rolesToFill as $roleName) {
            /** @var User|null $selected */
            $selected = $candidates->first(function (User $candidate) use ($takenUserIds): bool {
                return ! in_array($candidate->id, $takenUserIds, true);
            });

            if ($selected) {
                $takenUserIds[] = $selected->id;
                $assignments[] = [
                    'role_name' => $roleName,
                    'user_id' => $selected->id,
                    'user_name' => $selected->name,
                    'duty_count' => (int) ($selected->duty_count ?? 0),
                    'assigned_rosters_count' => (int) ($selected->assigned_rosters_count ?? 0),
                ];
            } else {
                $unfilledRoles[] = $roleName;
                $assignments[] = [
                    'role_name' => $roleName,
                    'user_id' => null,
                    'user_name' => null,
                    'duty_count' => 0,
                    'assigned_rosters_count' => 0,
                ];
            }
        }

        return [
            'assignments' => $assignments,
            'unfilled_roles' => $unfilledRoles,
        ];
    }

    /**
     * Pilih 1 kandidat pengganti untuk menggantikan slot yang berhalangan (declined)
     * tanpa mengacak ulang anggota lain yang sudah bertugas pada jadwal yang sama.
     */
    public function pickReplacementCandidate(WorshipSchedule $schedule, ScheduleRoster $slotToReplace): ?User
    {
        $excludedUserIds = $schedule->scheduleRosters()
            ->whereNotNull('user_id')
            ->pluck('user_id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        if ($slotToReplace->user_id !== null) {
            $excludedUserIds[] = (int) $slotToReplace->user_id;
        }

        $excludedUserIds = array_values(array_unique($excludedUserIds));

        return $this->eligibleCandidatesQuery($excludedUserIds)->first();
    }

    /**
     * Perbarui statistik duty_count dan last_duty_at saat penugasan user berubah.
     */
    public function adjustUserDutyStats(?int $removedUserId, ?int $assignedUserId, WorshipSchedule $schedule): void
    {
        if ($removedUserId !== null && $removedUserId !== $assignedUserId) {
            $removedUser = User::find($removedUserId);
            if ($removedUser && (int) $removedUser->duty_count > 0) {
                $removedUser->decrement('duty_count');
            }
        }

        if ($assignedUserId !== null && $assignedUserId !== $removedUserId) {
            $assignedUser = User::find($assignedUserId);
            if ($assignedUser) {
                $eventDate = $schedule->event_date instanceof Carbon
                    ? $schedule->event_date
                    : Carbon::parse($schedule->event_date);

                $nextLastDutyAt = $assignedUser->last_duty_at === null || $eventDate->greaterThan($assignedUser->last_duty_at)
                    ? $eventDate->toDateString()
                    : $assignedUser->last_duty_at->toDateString();

                $assignedUser->update([
                    'duty_count' => ((int) $assignedUser->duty_count) + 1,
                    'last_duty_at' => $nextLastDutyAt,
                ]);
            }
        }
    }

    /**
     * Query kandidat anggota yang siap bertugas, diurutkan dari frekuensi tugas tersedikit.
     *
     * @param  array<int, int>  $excludedUserIds
     * @return Builder<User>
     */
    public function eligibleCandidatesQuery(array $excludedUserIds = []): Builder
    {
        return User::query()
            ->where('role', 'ppgt_member')
            ->where('is_eligible_for_duty', true)
            ->when(count($excludedUserIds) > 0, function (Builder $query) use ($excludedUserIds): void {
                $query->whereNotIn('id', $excludedUserIds);
            })
            ->withCount([
                'scheduleRosters as assigned_rosters_count' => function (Builder $query): void {
                    $query->where('confirmation_status', '!=', 'declined');
                },
            ])
            ->orderBy('assigned_rosters_count', 'asc')
            ->orderBy('duty_count', 'asc')
            ->orderByRaw('CASE WHEN last_duty_at IS NULL THEN 0 ELSE 1 END ASC')
            ->orderBy('last_duty_at', 'asc')
            ->inRandomOrder();
    }
}
