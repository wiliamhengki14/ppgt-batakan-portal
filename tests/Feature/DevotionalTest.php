<?php

namespace Tests\Feature;

use App\Models\Devotional;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DevotionalTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_and_non_admin_cannot_access_admin_devotional_endpoints(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $devotional = Devotional::create([
            'title' => 'Dasar yang Teguh',
            'bible_verse' => '1 Korintus 3:11',
            'content' => 'Isi renungan harian pemuda.',
            'preacher_name' => 'Tim Kerohanian',
            'published_at' => now('Asia/Makassar'),
            'created_by' => $admin->id,
        ]);

        $this->get(route('admin.devotionals.index'))->assertRedirect(route('login'));
        $this->post(route('admin.devotionals.store'), [])->assertRedirect(route('login'));
        $this->post(route('admin.devotionals.ai-draft'), [])->assertRedirect(route('login'));
        $this->put(route('admin.devotionals.update', $devotional), [])->assertRedirect(route('login'));
        $this->delete(route('admin.devotionals.destroy', $devotional))->assertRedirect(route('login'));

        $this->actingAs($member)->get(route('admin.devotionals.index'))->assertForbidden();
        $this->actingAs($member)->post(route('admin.devotionals.store'), [])->assertForbidden();
        $this->actingAs($member)->post(route('admin.devotionals.ai-draft'), [])->assertForbidden();
        $this->actingAs($member)->put(route('admin.devotionals.update', $devotional), [])->assertForbidden();
        $this->actingAs($member)->delete(route('admin.devotionals.destroy', $devotional))->assertForbidden();
    }

    public function test_admin_can_create_update_and_delete_devotionals(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Sekretaris PPGT']);

        $storeResponse = $this->actingAs($admin)->post(route('admin.devotionals.store'), [
            'title' => 'Setia dalam Perkara Kecil',
            'published_at' => '2026-12-16',
            'bible_verse' => 'Lukas 16:10 (TB)',
            'preacher_name' => 'Pdt. Hendra',
            'youtube_url' => 'https://www.youtube.com/watch?v=VfXuTBKDdIU',
            'content' => 'Kesetiaan dimulai dari hal sederhana dalam pelayanan pemuda.',
        ]);

        $storeResponse->assertSessionHasNoErrors()->assertRedirect();

        $devotional = Devotional::firstOrFail();
        $this->assertSame('Setia dalam Perkara Kecil', $devotional->title);
        $this->assertSame('https://www.youtube.com/embed/VfXuTBKDdIU', $devotional->youtube_embed_url);

        $updateResponse = $this->actingAs($admin)->put(route('admin.devotionals.update', $devotional), [
            'title' => 'Setia di Tengah Perantauan',
            'published_at' => '2026-12-15',
            'bible_verse' => 'Daniel 1:8 (TB)',
            'preacher_name' => 'Tim Kerohanian PPGT',
            'youtube_url' => '',
            'content' => 'Daniel menjaga integritas iman meskipun jauh dari rumah.',
        ]);

        $updateResponse->assertSessionHasNoErrors()->assertRedirect();
        $devotional->refresh();
        $this->assertSame('Setia di Tengah Perantauan', $devotional->title);
        $this->assertNull($devotional->youtube_embed_url);

        $this->actingAs($admin)
            ->delete(route('admin.devotionals.destroy', $devotional))
            ->assertRedirect();

        $this->assertDatabaseMissing('devotionals', ['id' => $devotional->id]);
    }

    public function test_admin_can_generate_ai_devotional_draft_with_gemini_and_fallback(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        config(['services.gemini.key' => 'test-gemini-key', 'services.gemini.model' => 'gemini-2.5-flash']);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'title' => '<b>Terang Kristus di Kampus</b>',
                                        'bible_verse' => 'Matius 5:14 (TB)',
                                        'content' => 'Pemuda dipanggil menjadi **terang dunia** sesuai firman: <i>Hari ini telah lahir bagimu Juruselamat</i>.',
                                    ]),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $geminiResponse = $this->actingAs($admin)->postJson(route('admin.devotionals.ai-draft'), [
            'topic' => 'Menjadi Terang di Perantauan',
            'bible_verse' => 'Matius 5:14',
        ]);

        $geminiResponse->assertOk()
            ->assertJson([
                'title' => 'Terang Kristus di Kampus',
                'bible_verse' => 'Matius 5:14 (TB)',
                'content' => 'Pemuda dipanggil menjadi terang dunia sesuai firman: Hari ini telah lahir bagimu Juruselamat.',
                'source' => 'gemini',
            ]);

        // Pastikan fallback terstruktur berjalan aman jika API key kosong atau gagal
        config(['services.gemini.key' => '']);

        $fallbackResponse = $this->actingAs($admin)->postJson(route('admin.devotionals.ai-draft'), [
            'topic' => 'Semangat Melayani',
            'bible_verse' => 'Roma 12:11',
        ]);

        $fallbackResponse->assertOk()
            ->assertJson([
                'title' => 'Semangat Melayani',
                'bible_verse' => 'Roma 12:11',
                'source' => 'fallback',
            ]);
        $this->assertNotEmpty($fallbackResponse->json('content'));
    }

    public function test_member_sees_today_devotional_and_published_archives_only(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $now = now('Asia/Makassar');

        $today = Devotional::create([
            'title' => 'Renungan Terbit Hari Ini',
            'bible_verse' => '1 Korintus 3:11',
            'content' => 'Fondasi utama persekutuan pemuda adalah Kristus.',
            'preacher_name' => 'Pdt. Markus',
            'published_at' => $now->copy()->subHour(),
            'created_by' => $admin->id,
        ]);

        $older = Devotional::create([
            'title' => 'Arsip Renungan Kemarin',
            'bible_verse' => 'Mazmur 119:105',
            'content' => 'Firman Tuhan menjadi pelita bagi langkah pemuda.',
            'preacher_name' => 'Sdr. Yosua',
            'published_at' => $now->copy()->subDays(3),
            'created_by' => $admin->id,
        ]);

        Devotional::create([
            'title' => 'Renungan Terjadwal Besok',
            'bible_verse' => 'Yohanes 15:5',
            'content' => 'Belum waktunya terbit.',
            'preacher_name' => 'Admin',
            'published_at' => $now->copy()->addDays(2),
            'created_by' => $admin->id,
        ]);

        Devotional::create([
            'title' => 'Draf Internal Pengurus',
            'bible_verse' => 'Filipi 4:6',
            'content' => 'Masih berupa draf.',
            'preacher_name' => 'Admin',
            'published_at' => null,
            'created_by' => $admin->id,
        ]);

        $this->get(route('member.devotionals.index'))->assertRedirect(route('login'));

        $this->actingAs($member)
            ->get(route('member.devotionals.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/Devotionals')
                ->where('todayDevotional.id', $today->id)
                ->has('archives', 1)
                ->where('archives.0.id', $older->id)
            );

        $this->actingAs($member)
            ->get(route('member.devotionals.index', ['search' => 'Mazmur']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/Devotionals')
                ->has('archives', 1)
                ->where('archives.0.id', $older->id)
            );
    }
}
