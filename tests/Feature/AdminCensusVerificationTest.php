<?php

namespace Tests\Feature;

use App\Models\PpgtProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminCensusVerificationTest extends TestCase
{
    use RefreshDatabase;

    private function createMemberProfile(array $userOverrides = [], array $profileOverrides = []): PpgtProfile
    {
        $user = User::factory()->create(array_merge([
            'role' => 'ppgt_member',
            'is_eligible_for_duty' => false,
        ], $userOverrides));

        return PpgtProfile::create(array_merge([
            'user_id' => $user->id,
            'residence_type' => 'lokal_batakan',
            'gender' => 'L',
            'birth_date' => '2001-05-14',
            'sector_in_batakan' => 'Sektor 1',
            'batakan_home_address' => 'Jl. Poros Batakan No. 10',
            'parent_names' => 'Bpk. Markus & Ibu Maria',
            'talents' => ['Pemusik / Keyboardis'],
            'verification_status' => 'pending',
        ], $profileOverrides));
    }

    public function test_guest_cannot_access_admin_census_routes(): void
    {
        $profile = $this->createMemberProfile();

        $this->get(route('admin.sensus'))->assertRedirect(route('login'));
        $this->patch(route('admin.sensus.approve', $profile))->assertRedirect(route('login'));
        $this->patch(route('admin.sensus.reject', $profile), ['rejection_note' => 'Data kurang lengkap'])->assertRedirect(route('login'));
        $this->patch(route('admin.sensus.bulk-approve'), ['ids' => [$profile->id]])->assertRedirect(route('login'));
    }

    public function test_non_admin_member_receives_forbidden_on_admin_census_routes(): void
    {
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $profile = $this->createMemberProfile();

        $this->actingAs($member)->get(route('admin.sensus'))->assertForbidden();
        $this->actingAs($member)->patch(route('admin.sensus.approve', $profile))->assertForbidden();
        $this->actingAs($member)->patch(route('admin.sensus.reject', $profile), [
            'rejection_note' => 'Data kurang lengkap',
        ])->assertForbidden();
        $this->actingAs($member)->patch(route('admin.sensus.bulk-approve'), [
            'ids' => [$profile->id],
        ])->assertForbidden();
    }

    public function test_admin_can_filter_census_profiles_by_status_residence_type_and_search(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $lokalPending = $this->createMemberProfile(
            ['name' => 'Yohana Salempang'],
            ['residence_type' => 'lokal_batakan', 'verification_status' => 'pending']
        );
        $perantauApproved = $this->createMemberProfile(
            ['name' => 'Efraim Tandilino'],
            [
                'residence_type' => 'perantau',
                'overseas_city' => 'Makassar',
                'overseas_address' => 'Tamalanrea',
                'overseas_purpose' => 'pendidikan',
                'verification_status' => 'approved',
            ]
        );
        $lokalRejected = $this->createMemberProfile(
            ['name' => 'Tirza Randa'],
            [
                'residence_type' => 'lokal_batakan',
                'verification_status' => 'rejected',
                'rejection_note' => 'Alamat belum lengkap',
            ]
        );

        $this->actingAs($admin)
            ->get(route('admin.sensus', ['status' => 'pending', 'residence_type' => 'lokal_batakan']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/CensusVerification')
                ->has('profiles', 1)
                ->where('profiles.0.id', $lokalPending->id)
                ->where('stats.pending', 1)
                ->where('stats.approved', 1)
                ->where('stats.revision', 1)
                ->where('stats.lokal', 2)
                ->where('stats.perantau', 1)
            );

        $this->actingAs($admin)
            ->get(route('admin.sensus', ['status' => 'approved', 'residence_type' => 'perantau']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('profiles', 1)
                ->where('profiles.0.id', $perantauApproved->id)
            );

        $this->actingAs($admin)
            ->get(route('admin.sensus', ['status' => 'rejected', 'search' => 'Tirza']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('profiles', 1)
                ->where('profiles.0.id', $lokalRejected->id)
            );
    }

    public function test_admin_approving_local_member_sets_approved_and_enables_duty_eligibility(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $profile = $this->createMemberProfile(
            ['is_eligible_for_duty' => false],
            [
                'residence_type' => 'lokal_batakan',
                'verification_status' => 'rejected',
                'rejection_note' => 'Catatan lama',
            ]
        );

        $response = $this->actingAs($admin)->patch(route('admin.sensus.approve', $profile));

        $response->assertSessionHasNoErrors()->assertRedirect();

        $freshProfile = $profile->fresh();
        $this->assertSame('approved', $freshProfile->verification_status);
        $this->assertNull($freshProfile->rejection_note);
        $this->assertSame($admin->id, $freshProfile->verified_by);
        $this->assertNotNull($freshProfile->verified_at);
        $this->assertTrue($freshProfile->user->is_eligible_for_duty);
    }

    public function test_admin_approving_perantau_member_keeps_duty_eligibility_disabled(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $profile = $this->createMemberProfile(
            ['is_eligible_for_duty' => true],
            [
                'residence_type' => 'perantau',
                'overseas_city' => 'Makassar',
                'overseas_address' => 'Jl. Perintis Kemerdekaan',
                'overseas_purpose' => 'pendidikan',
                'verification_status' => 'pending',
            ]
        );

        $response = $this->actingAs($admin)->patch(route('admin.sensus.approve', $profile), [
            'is_eligible_for_duty' => true,
        ]);

        $response->assertSessionHasNoErrors()->assertRedirect();

        $freshProfile = $profile->fresh();
        $this->assertSame('approved', $freshProfile->verification_status);
        $this->assertFalse($freshProfile->user->is_eligible_for_duty);
    }

    public function test_admin_rejecting_profile_requires_note_and_saves_rejection_reason(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $profile = $this->createMemberProfile(
            ['is_eligible_for_duty' => true],
            ['verification_status' => 'pending']
        );

        $this->actingAs($admin)
            ->patch(route('admin.sensus.reject', $profile), ['rejection_note' => ''])
            ->assertSessionHasErrors(['rejection_note']);

        $response = $this->actingAs($admin)
            ->patch(route('admin.sensus.reject', $profile), [
                'rejection_note' => 'Alamat rumah di Batakan belum mencantumkan nomor RT/RW.',
            ]);

        $response->assertSessionHasNoErrors()->assertRedirect();

        $freshProfile = $profile->fresh();
        $this->assertSame('rejected', $freshProfile->verification_status);
        $this->assertSame('Alamat rumah di Batakan belum mencantumkan nomor RT/RW.', $freshProfile->rejection_note);
        $this->assertSame($admin->id, $freshProfile->verified_by);
        $this->assertNotNull($freshProfile->verified_at);
        $this->assertFalse($freshProfile->user->is_eligible_for_duty);
    }

    public function test_admin_can_bulk_approve_profiles_with_correct_duty_eligibility(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $lokal = $this->createMemberProfile(
            ['is_eligible_for_duty' => false],
            ['residence_type' => 'lokal_batakan', 'verification_status' => 'pending']
        );
        $perantau = $this->createMemberProfile(
            ['is_eligible_for_duty' => false],
            [
                'residence_type' => 'perantau',
                'overseas_city' => 'Palu',
                'overseas_address' => 'Jl. Tadulako',
                'overseas_purpose' => 'kerja',
                'verification_status' => 'pending',
            ]
        );

        $response = $this->actingAs($admin)->patch(route('admin.sensus.bulk-approve'), [
            'ids' => [$lokal->id, $perantau->id],
        ]);

        $response->assertSessionHasNoErrors()->assertRedirect();

        $this->assertSame('approved', $lokal->fresh()->verification_status);
        $this->assertTrue($lokal->fresh()->user->is_eligible_for_duty);

        $this->assertSame('approved', $perantau->fresh()->verification_status);
        $this->assertFalse($perantau->fresh()->user->is_eligible_for_duty);
    }

    public function test_rejected_member_sees_rejection_note_on_dashboard_and_resubmit_clears_it(): void
    {
        $profile = $this->createMemberProfile([], [
            'verification_status' => 'rejected',
            'rejection_note' => 'Mohon lengkapi nama orang tua dan alamat sektor.',
        ]);

        $this->actingAs($profile->user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('profile.verification_status', 'rejected')
                ->where('profile.rejection_note', 'Mohon lengkapi nama orang tua dan alamat sektor.')
            );

        $this->actingAs($profile->user)
            ->post(route('sensus.update'), [
                'residence_type' => 'lokal_batakan',
                'gender' => 'L',
                'birth_date' => '2001-05-14',
                'sector_in_batakan' => 'Sektor 1',
                'batakan_home_address' => 'Jl. Poros Batakan RT 02',
                'parent_names' => 'Bpk. Markus & Ibu Maria',
            ])
            ->assertSessionHasNoErrors();

        $freshProfile = $profile->fresh();
        $this->assertSame('pending', $freshProfile->verification_status);
        $this->assertNull($freshProfile->rejection_note);
    }
}
