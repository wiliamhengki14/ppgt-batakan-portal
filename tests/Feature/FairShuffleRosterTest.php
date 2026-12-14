<?php

namespace Tests\Feature;

use App\Models\ScheduleRoster;
use App\Models\User;
use App\Models\WorshipSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FairShuffleRosterTest extends TestCase
{
    use RefreshDatabase;

    private function createSchedule(User $creator, array $overrides = []): WorshipSchedule
    {
        return WorshipSchedule::create(array_merge([
            'title' => 'Ibadah Pemuda Mingguan',
            'category' => 'ibadah_ppgt',
            'event_date' => now('Asia/Makassar')->addDays(4)->toDateString(),
            'start_time' => '17:00:00',
            'location' => 'Gedung Gereja Batakan',
            'sector' => 'Sektor 1',
            'bible_reading' => '1 Korintus 3:11',
            'created_by' => $creator->id,
        ], $overrides));
    }

    public function test_fair_shuffle_filters_eligible_members_and_orders_by_with_count_least_duties(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_eligible_for_duty' => true]);
        $ineligible = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => false, 'duty_count' => 0]);

        // Past schedule to populate schedule_rosters counts
        $pastSchedule = $this->createSchedule($admin, [
            'event_date' => now('Asia/Makassar')->subDays(7)->toDateString(),
        ]);

        // 5 eligible members with 0 prior rosters
        $zeroRosterUsers = User::factory()->count(5)->create([
            'role' => 'ppgt_member',
            'is_eligible_for_duty' => true,
            'duty_count' => 0,
            'last_duty_at' => null,
        ]);

        // 1 eligible member who already has 2 prior roster assignments
        $busyMember = User::factory()->create([
            'role' => 'ppgt_member',
            'is_eligible_for_duty' => true,
            'duty_count' => 2,
            'last_duty_at' => now()->subDays(7)->toDateString(),
        ]);
        ScheduleRoster::create([
            'schedule_id' => $pastSchedule->id,
            'user_id' => $busyMember->id,
            'role_name' => 'pemusik',
            'confirmation_status' => 'confirmed',
        ]);
        ScheduleRoster::create([
            'schedule_id' => $pastSchedule->id,
            'user_id' => $busyMember->id,
            'role_name' => 'liturgis',
            'confirmation_status' => 'confirmed',
        ]);

        $targetSchedule = $this->createSchedule($admin);

        $response = $this->actingAs($admin)
            ->postJson(route('admin.schedules.fair-shuffle', $targetSchedule));

        $response->assertOk();

        $assignments = collect($response->json('assignments'));
        $assignedIds = $assignments->pluck('user_id')->filter()->values();

        // All 5 slots filled with unique users
        $this->assertCount(5, $assignedIds);
        $this->assertCount(5, $assignedIds->unique());

        // Ineligible, admin, and busy member (2 prior rosters) were NOT picked ahead of the 5 zero-roster members
        $this->assertFalse($assignedIds->contains($admin->id));
        $this->assertFalse($assignedIds->contains($ineligible->id));
        $this->assertFalse($assignedIds->contains($busyMember->id));
        foreach ($zeroRosterUsers as $member) {
            $this->assertTrue($assignedIds->contains($member->id));
        }
    }

    public function test_fair_shuffle_never_assigns_same_member_twice_when_candidates_fewer_than_five(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $eligible = User::factory()->count(3)->create([
            'role' => 'ppgt_member',
            'is_eligible_for_duty' => true,
        ]);

        $schedule = $this->createSchedule($admin);

        $response = $this->actingAs($admin)
            ->postJson(route('admin.schedules.fair-shuffle', $schedule));

        $response->assertOk();

        $assignments = collect($response->json('assignments'));
        $assignedIds = $assignments->pluck('user_id')->filter()->values();

        $this->assertCount(3, $assignedIds);
        $this->assertCount(3, $assignedIds->unique());
        $this->assertCount(2, $response->json('unfilled_roles'));

        foreach ($eligible as $member) {
            $this->assertTrue($assignedIds->contains($member->id));
        }
    }

    public function test_manual_override_rejects_duplicate_user_and_supports_custom_name(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => true, 'duty_count' => 0]);
        $schedule = $this->createSchedule($admin);

        // Duplicate user across two roles must fail validation
        $this->actingAs($admin)
            ->put(route('admin.schedules.rosters.sync', $schedule), [
                'rosters' => [
                    ['role_name' => 'pemusik', 'user_id' => $member->id, 'custom_name' => null],
                    ['role_name' => 'liturgis', 'user_id' => $member->id, 'custom_name' => null],
                ],
            ])
            ->assertSessionHasErrors(['rosters']);

        // Override with 1 member + 1 external custom_name succeeds and updates duty_count/last_duty_at
        $this->actingAs($admin)
            ->put(route('admin.schedules.rosters.sync', $schedule), [
                'rosters' => [
                    ['role_name' => 'pemusik', 'user_id' => $member->id, 'custom_name' => null, 'is_auto_assigned' => false],
                    ['role_name' => 'pelayan_firman', 'user_id' => null, 'custom_name' => 'Pdt. Tamu Klasis', 'is_auto_assigned' => false],
                ],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas('schedule_rosters', [
            'schedule_id' => $schedule->id,
            'role_name' => 'pemusik',
            'user_id' => $member->id,
            'is_auto_assigned' => false,
        ]);
        $this->assertDatabaseHas('schedule_rosters', [
            'schedule_id' => $schedule->id,
            'role_name' => 'pelayan_firman',
            'user_id' => null,
            'custom_name' => 'Pdt. Tamu Klasis',
        ]);

        $freshMember = $member->fresh();
        $this->assertSame(1, $freshMember->duty_count);
        $this->assertSame($schedule->event_date->toDateString(), $freshMember->last_duty_at?->toDateString());
    }

    public function test_reshuffle_single_slot_replaces_only_declined_servant_without_touching_others(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $declinedMember = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => true, 'duty_count' => 1]);
        $keptMember = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => true, 'duty_count' => 1]);
        $replacementCandidate = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => true, 'duty_count' => 0]);

        $schedule = $this->createSchedule($admin);

        $declinedRoster = ScheduleRoster::create([
            'schedule_id' => $schedule->id,
            'user_id' => $declinedMember->id,
            'role_name' => 'pemusik',
            'confirmation_status' => 'declined',
            'notes' => 'Sedang sakit',
        ]);

        $keptRoster = ScheduleRoster::create([
            'schedule_id' => $schedule->id,
            'user_id' => $keptMember->id,
            'role_name' => 'liturgis',
            'confirmation_status' => 'confirmed',
        ]);

        $response = $this->actingAs($admin)->patch(
            route('admin.schedules.rosters.reshuffle', [$schedule, $declinedRoster])
        );

        $response->assertSessionHasNoErrors()->assertRedirect();

        // Declined slot replaced by replacementCandidate and reset to pending
        $freshDeclinedSlot = $declinedRoster->fresh();
        $this->assertSame($replacementCandidate->id, $freshDeclinedSlot->user_id);
        $this->assertSame('pending', $freshDeclinedSlot->confirmation_status);
        $this->assertNull($freshDeclinedSlot->notes);
        $this->assertTrue($freshDeclinedSlot->is_auto_assigned);

        // Kept slot remains untouched
        $freshKeptSlot = $keptRoster->fresh();
        $this->assertSame($keptMember->id, $freshKeptSlot->user_id);
        $this->assertSame('confirmed', $freshKeptSlot->confirmation_status);

        // Duty counts adjusted accurately
        $this->assertSame(0, $declinedMember->fresh()->duty_count);
        $this->assertSame(1, $replacementCandidate->fresh()->duty_count);
        $this->assertSame($schedule->event_date->toDateString(), $replacementCandidate->fresh()->last_duty_at?->toDateString());
    }

    public function test_reshuffle_single_slot_returns_error_when_no_replacement_candidate_available(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $declinedMember = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => true]);
        $keptMember = User::factory()->create(['role' => 'ppgt_member', 'is_eligible_for_duty' => true]);

        $schedule = $this->createSchedule($admin);

        $declinedRoster = ScheduleRoster::create([
            'schedule_id' => $schedule->id,
            'user_id' => $declinedMember->id,
            'role_name' => 'pemusik',
            'confirmation_status' => 'declined',
            'notes' => 'Berhalangan hadir',
        ]);
        ScheduleRoster::create([
            'schedule_id' => $schedule->id,
            'user_id' => $keptMember->id,
            'role_name' => 'liturgis',
            'confirmation_status' => 'confirmed',
        ]);

        $response = $this->actingAs($admin)->patch(
            route('admin.schedules.rosters.reshuffle', [$schedule, $declinedRoster])
        );

        $response->assertSessionHasErrors(['reshuffle']);
        $this->assertSame($declinedMember->id, $declinedRoster->fresh()->user_id);
    }
}
