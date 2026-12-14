<?php

namespace Tests\Feature;

use App\Models\ScheduleRoster;
use App\Models\User;
use App\Models\WorshipSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MemberScheduleConfirmationTest extends TestCase
{
    use RefreshDatabase;

    private function createScheduleWithRoster(User $creator, User $assignee, array $scheduleOverrides = [], array $rosterOverrides = []): array
    {
        $schedule = WorshipSchedule::create(array_merge([
            'title' => 'Ibadah Pemuda Mingguan',
            'category' => 'ibadah_ppgt',
            'event_date' => now('Asia/Makassar')->addDays(3)->toDateString(),
            'start_time' => '17:00:00',
            'location' => 'Gedung Gereja Batakan',
            'sector' => 'Sektor 1',
            'preacher_name' => 'Pdt. Y. Salu',
            'bible_reading' => '1 Korintus 3:11',
            'created_by' => $creator->id,
        ], $scheduleOverrides));

        $roster = ScheduleRoster::create(array_merge([
            'schedule_id' => $schedule->id,
            'user_id' => $assignee->id,
            'role_name' => 'pemusik',
            'confirmation_status' => 'pending',
        ], $rosterOverrides));

        return [$schedule, $roster];
    }

    public function test_dashboard_shows_upcoming_duty_only_when_user_is_assigned_to_upcoming_schedule(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $assignedMember = User::factory()->create(['role' => 'ppgt_member']);
        $unassignedMember = User::factory()->create(['role' => 'ppgt_member']);

        [$upcomingSchedule, $upcomingRoster] = $this->createScheduleWithRoster($admin, $assignedMember);
        $this->createScheduleWithRoster($admin, $assignedMember, [
            'title' => 'Ibadah Minggu Lalu',
            'event_date' => now('Asia/Makassar')->subDays(5)->toDateString(),
        ]);

        $this->actingAs($assignedMember)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->has('upcomingDuties', 1)
                ->where('upcomingDuties.0.id', $upcomingRoster->id)
                ->where('upcomingDuties.0.worship_schedule.id', $upcomingSchedule->id)
            );

        $this->actingAs($unassignedMember)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->has('upcomingDuties', 0)
            );
    }

    public function test_member_can_confirm_siap_hadir_on_own_roster(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        [, $roster] = $this->createScheduleWithRoster($admin, $member, [], [
            'confirmation_status' => 'declined',
            'notes' => 'Alasan sebelumnya',
        ]);

        $response = $this->actingAs($member)->patch(route('member.roster.confirm', $roster));

        $response->assertSessionHasNoErrors()->assertRedirect();

        $freshRoster = $roster->fresh();
        $this->assertSame('confirmed', $freshRoster->confirmation_status);
        $this->assertNull($freshRoster->notes);
        $this->assertNotNull($freshRoster->confirmed_at);
    }

    public function test_member_can_decline_with_required_notes(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        [, $roster] = $this->createScheduleWithRoster($admin, $member);

        $this->actingAs($member)
            ->patch(route('member.roster.decline', $roster), ['notes' => ''])
            ->assertSessionHasErrors(['notes']);

        $response = $this->actingAs($member)->patch(route('member.roster.decline', $roster), [
            'notes' => 'Sedang berada di luar kota untuk ujian semester.',
        ]);

        $response->assertSessionHasNoErrors()->assertRedirect();

        $freshRoster = $roster->fresh();
        $this->assertSame('declined', $freshRoster->confirmation_status);
        $this->assertSame('Sedang berada di luar kota untuk ujian semester.', $freshRoster->notes);
        $this->assertNotNull($freshRoster->confirmed_at);
    }

    public function test_member_cannot_confirm_or_decline_other_members_roster(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'ppgt_member']);
        $otherMember = User::factory()->create(['role' => 'ppgt_member']);

        [, $roster] = $this->createScheduleWithRoster($admin, $owner);

        $this->actingAs($otherMember)
            ->patch(route('member.roster.confirm', $roster))
            ->assertForbidden();

        $this->actingAs($otherMember)
            ->patch(route('member.roster.decline', $roster), [
                'notes' => 'Mencoba ubah milik orang lain',
            ])
            ->assertForbidden();
    }

    public function test_member_can_view_schedules_page_with_full_roster_and_confirmation_badges(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $other = User::factory()->create(['role' => 'ppgt_member']);

        [$schedule, $myRoster] = $this->createScheduleWithRoster($admin, $member, [], [
            'role_name' => 'pemusik',
            'confirmation_status' => 'confirmed',
        ]);
        $otherRoster = ScheduleRoster::create([
            'schedule_id' => $schedule->id,
            'user_id' => $other->id,
            'role_name' => 'liturgis',
            'confirmation_status' => 'declined',
            'notes' => 'Sedang sakit',
        ]);

        $this->actingAs($member)
            ->get(route('member.schedules.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/WorshipSchedules')
                ->has('upcomingSchedules', 1)
                ->has('upcomingSchedules.0.schedule_rosters', 2)
                ->where('upcomingSchedules.0.schedule_rosters.0.id', $myRoster->id)
                ->where('upcomingSchedules.0.schedule_rosters.0.confirmation_status', 'confirmed')
                ->where('upcomingSchedules.0.schedule_rosters.1.id', $otherRoster->id)
                ->where('upcomingSchedules.0.schedule_rosters.1.confirmation_status', 'declined')
                ->where('upcomingSchedules.0.schedule_rosters.1.notes', 'Sedang sakit')
            );
    }

    public function test_admin_pages_receive_roster_confirmation_statuses(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member1 = User::factory()->create(['role' => 'ppgt_member']);
        $member2 = User::factory()->create(['role' => 'ppgt_member']);

        [$schedule] = $this->createScheduleWithRoster($admin, $member1, [], [
            'role_name' => 'pemusik',
            'confirmation_status' => 'pending',
        ]);
        ScheduleRoster::create([
            'schedule_id' => $schedule->id,
            'user_id' => $member2->id,
            'role_name' => 'penghimpun',
            'confirmation_status' => 'declined',
            'notes' => 'Ada tugas mendadak',
        ]);

        $this->actingAs($admin)
            ->get(route('admin.schedules.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/WorshipSchedules')
                ->has('upcomingSchedules.0.schedule_rosters', 2)
                ->where('upcomingSchedules.0.schedule_rosters.0.confirmation_status', 'pending')
                ->where('upcomingSchedules.0.schedule_rosters.1.confirmation_status', 'declined')
            );

        $this->actingAs($admin)
            ->get(route('admin.dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('nearestSchedule.id', $schedule->id)
                ->has('nearestSchedule.schedule_rosters', 2)
            );
    }
}
