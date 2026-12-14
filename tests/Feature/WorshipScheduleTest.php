<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\WorshipSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WorshipScheduleTest extends TestCase
{
    use RefreshDatabase;

    private function createSchedule(User $creator, array $overrides = []): WorshipSchedule
    {
        return WorshipSchedule::create(array_merge([
            'title' => 'Ibadah Pemuda Mingguan',
            'category' => 'ibadah_ppgt',
            'event_date' => now('Asia/Makassar')->addDays(3)->toDateString(),
            'start_time' => '17:00:00',
            'location' => 'Gedung Gereja Batakan',
            'sector' => 'Sektor 1',
            'preacher_name' => 'Pdt. Y. Salu',
            'bible_reading' => '1 Korintus 3:11',
            'description' => 'Ibadah rutin pemuda jemaat.',
            'created_by' => $creator->id,
        ], $overrides));
    }

    public function test_guest_cannot_access_worship_schedule_routes(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $schedule = $this->createSchedule($admin);

        $this->get(route('admin.schedules.index'))->assertRedirect(route('login'));
        $this->post(route('admin.schedules.store'), [])->assertRedirect(route('login'));
        $this->put(route('admin.schedules.update', $schedule), [])->assertRedirect(route('login'));
        $this->delete(route('admin.schedules.destroy', $schedule))->assertRedirect(route('login'));
    }

    public function test_non_admin_member_receives_forbidden_on_worship_schedule_routes(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $schedule = $this->createSchedule($admin);

        $this->actingAs($member)->get(route('admin.schedules.index'))->assertForbidden();
        $this->actingAs($member)->post(route('admin.schedules.store'), [])->assertForbidden();
        $this->actingAs($member)->put(route('admin.schedules.update', $schedule), [])->assertForbidden();
        $this->actingAs($member)->delete(route('admin.schedules.destroy', $schedule))->assertForbidden();
    }

    public function test_admin_can_view_upcoming_and_past_worship_schedules(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $upcomingNear = $this->createSchedule($admin, [
            'title' => 'Ibadah Mendatang Dekat',
            'event_date' => now('Asia/Makassar')->addDays(2)->toDateString(),
            'sector' => 'Sektor 1',
        ]);
        $upcomingFar = $this->createSchedule($admin, [
            'title' => 'Ibadah Mendatang Jauh',
            'event_date' => now('Asia/Makassar')->addDays(9)->toDateString(),
            'sector' => 'Sektor 2',
        ]);
        $pastRecent = $this->createSchedule($admin, [
            'title' => 'Ibadah Terlaksana Baru',
            'event_date' => now('Asia/Makassar')->subDays(2)->toDateString(),
            'sector' => 'Sektor 3',
        ]);
        $pastOld = $this->createSchedule($admin, [
            'title' => 'Ibadah Terlaksana Lama',
            'event_date' => now('Asia/Makassar')->subDays(10)->toDateString(),
            'sector' => 'Semua Sektor',
        ]);

        $this->actingAs($admin)
            ->get(route('admin.schedules.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/WorshipSchedules')
                ->has('upcomingSchedules', 2)
                ->where('upcomingSchedules.0.id', $upcomingNear->id)
                ->where('upcomingSchedules.1.id', $upcomingFar->id)
                ->has('pastSchedules', 2)
                ->where('pastSchedules.0.id', $pastRecent->id)
                ->where('pastSchedules.1.id', $pastOld->id)
                ->where('stats.upcoming', 2)
                ->where('stats.past', 2)
                ->where('stats.total', 4)
            );
    }

    public function test_admin_can_filter_worship_schedules_by_category_sector_and_search(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $target = $this->createSchedule($admin, [
            'title' => 'Ibadah Gabungan Paskah',
            'category' => 'gabungan',
            'sector' => 'Semua Sektor',
            'bible_reading' => 'Matius 28:1-10',
        ]);
        $this->createSchedule($admin, [
            'title' => 'Ibadah Sektor 2',
            'category' => 'ibadah_ppgt',
            'sector' => 'Sektor 2',
            'bible_reading' => 'Mazmur 23:1-6',
        ]);

        $this->actingAs($admin)
            ->get(route('admin.schedules.index', [
                'category' => 'gabungan',
                'sector' => 'Semua Sektor',
                'search' => 'Matius',
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('upcomingSchedules', 1)
                ->where('upcomingSchedules.0.id', $target->id)
            );
    }

    public function test_admin_can_store_worship_schedule_and_validation_is_enforced(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)
            ->post(route('admin.schedules.store'), [
                'title' => '',
                'category' => 'invalid',
                'event_date' => '',
                'start_time' => '',
                'location' => '',
                'sector' => '',
                'bible_reading' => '',
            ])
            ->assertSessionHasErrors([
                'title',
                'category',
                'event_date',
                'start_time',
                'location',
                'sector',
                'bible_reading',
            ]);

        $response = $this->actingAs($admin)->post(route('admin.schedules.store'), [
            'title' => 'Ibadah Pemuda Sektor II',
            'category' => 'ibadah_ppgt',
            'event_date' => '2027-01-10',
            'start_time' => '18:30',
            'location' => 'Kel. Bpk. Paulus Tandilino',
            'sector' => 'Sektor 2',
            'bible_reading' => 'Filipi 4:4-7',
            'preacher_name' => 'Pnt. M. Randa',
            'description' => 'Membawa buku nyanyian Mazmur & Kidung Jemaat.',
        ]);

        $response->assertSessionHasNoErrors()->assertRedirect();

        $this->assertDatabaseHas('worship_schedules', [
            'title' => 'Ibadah Pemuda Sektor II',
            'category' => 'ibadah_ppgt',
            'start_time' => '18:30:00',
            'location' => 'Kel. Bpk. Paulus Tandilino',
            'sector' => 'Sektor 2',
            'bible_reading' => 'Filipi 4:4-7',
            'preacher_name' => 'Pnt. M. Randa',
            'created_by' => $admin->id,
        ]);
    }

    public function test_admin_can_update_and_delete_worship_schedule(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $schedule = $this->createSchedule($admin);

        $updateResponse = $this->actingAs($admin)->put(route('admin.schedules.update', $schedule), [
            'title' => 'Ibadah Gabungan Akhir Bulan',
            'category' => 'gabungan',
            'event_date' => '2027-02-14',
            'start_time' => '17:30',
            'location' => 'Gedung Gereja Toraja Jemaat Batakan',
            'sector' => 'Semua Sektor',
            'bible_reading' => 'Roma 12:1-2',
            'preacher_name' => 'Pdt. Daniel T.',
            'description' => 'Ibadah gabungan bersama PKBGT dan PWGT.',
        ]);

        $updateResponse->assertSessionHasNoErrors()->assertRedirect();

        $this->assertDatabaseHas('worship_schedules', [
            'id' => $schedule->id,
            'title' => 'Ibadah Gabungan Akhir Bulan',
            'category' => 'gabungan',
            'start_time' => '17:30:00',
            'sector' => 'Semua Sektor',
            'bible_reading' => 'Roma 12:1-2',
        ]);

        $deleteResponse = $this->actingAs($admin)->delete(route('admin.schedules.destroy', $schedule));
        $deleteResponse->assertSessionHasNoErrors()->assertRedirect();

        $this->assertDatabaseMissing('worship_schedules', [
            'id' => $schedule->id,
        ]);
    }

    public function test_admin_can_sync_rosters_and_preserve_unchanged_confirmations(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member1 = User::factory()->create(['role' => 'ppgt_member']);
        $member2 = User::factory()->create(['role' => 'ppgt_member']);
        $schedule = $this->createSchedule($admin);

        // Assign member1 as pemusik and custom guest as pelayan_firman
        $this->actingAs($admin)
            ->put(route('admin.schedules.rosters.sync', $schedule), [
                'rosters' => [
                    ['role_name' => 'pemusik', 'user_id' => $member1->id, 'custom_name' => null],
                    ['role_name' => 'pelayan_firman', 'user_id' => null, 'custom_name' => 'Pdt. Tamu'],
                ],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseHas('schedule_rosters', [
            'schedule_id' => $schedule->id,
            'role_name' => 'pemusik',
            'user_id' => $member1->id,
            'confirmation_status' => 'pending',
        ]);
        $this->assertDatabaseHas('schedule_rosters', [
            'schedule_id' => $schedule->id,
            'role_name' => 'pelayan_firman',
            'user_id' => null,
            'custom_name' => 'Pdt. Tamu',
        ]);

        // Member1 confirms hadir
        $pemusikRoster = $schedule->scheduleRosters()->where('role_name', 'pemusik')->firstOrFail();
        $pemusikRoster->update(['confirmation_status' => 'confirmed', 'confirmed_at' => now()]);

        // Admin updates liturgis to member2 while keeping member1 as pemusik -> confirmation_status preserved
        $this->actingAs($admin)
            ->put(route('admin.schedules.rosters.sync', $schedule), [
                'rosters' => [
                    ['role_name' => 'pemusik', 'user_id' => $member1->id, 'custom_name' => null],
                    ['role_name' => 'liturgis', 'user_id' => $member2->id, 'custom_name' => null],
                ],
            ])
            ->assertSessionHasNoErrors();

        $this->assertSame('confirmed', $pemusikRoster->fresh()->confirmation_status);
        $this->assertDatabaseHas('schedule_rosters', [
            'schedule_id' => $schedule->id,
            'role_name' => 'liturgis',
            'user_id' => $member2->id,
            'confirmation_status' => 'pending',
        ]);
        $this->assertDatabaseMissing('schedule_rosters', [
            'schedule_id' => $schedule->id,
            'role_name' => 'pelayan_firman',
        ]);
    }
}
