<?php

namespace Tests\Feature;

use App\Models\ActivityAlbum;
use App\Models\ActivityPhoto;
use App\Models\Devotional;
use App\Models\User;
use App\Models\WorshipSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WelcomeLandingTest extends TestCase
{
    use RefreshDatabase;

    public function test_welcome_page_receives_published_devotional_upcoming_schedules_and_safe_album_previews(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $now = now('Asia/Makassar');

        $publishedDevotional = Devotional::create([
            'title' => 'Harapan di Tengah Perantauan',
            'bible_verse' => 'Yeremia 29:11 (TB)',
            'content' => 'Tuhan merancangkan hari depan yang penuh harapan bagi setiap pemuda.',
            'preacher_name' => 'Tim Kerohanian PPGT',
            'published_at' => $now->copy()->subHour(),
            'created_by' => $admin->id,
        ]);

        Devotional::create([
            'title' => 'Draf Belum Terbit',
            'bible_verse' => 'Mazmur 23:1',
            'content' => 'Belum terbit.',
            'preacher_name' => 'Admin',
            'published_at' => null,
            'created_by' => $admin->id,
        ]);

        $upcomingSchedule = WorshipSchedule::create([
            'title' => 'Ibadah Pemuda Akhir Pekan',
            'category' => 'ibadah_ppgt',
            'event_date' => $now->copy()->addDays(3)->toDateString(),
            'start_time' => '18:30:00',
            'location' => 'Gedung Gereja Batakan',
            'sector' => 'Sektor 1',
            'bible_reading' => 'Mazmur 119:105',
            'created_by' => $admin->id,
        ]);

        $coverPath = UploadedFile::fake()->image('natal-2026.jpg')->store('gallery/covers', 'local');
        $photoPath = UploadedFile::fake()->image('momen-dalam.jpg')->store('gallery', 'local');

        $albumWithCover = ActivityAlbum::create([
            'title' => 'Natal Pemuda 2026',
            'event_date' => '2026-12-10',
            'description' => 'Perayaan Natal bersama PPGT.',
            'cover_photo_path' => $coverPath,
            'created_by' => $admin->id,
        ]);

        $albumWithoutCover = ActivityAlbum::create([
            'title' => 'Ret-Ret Pemuda',
            'event_date' => '2026-11-10',
            'description' => 'Tanpa sampul eksplisit.',
            'cover_photo_path' => null,
            'created_by' => $admin->id,
        ]);
        ActivityPhoto::create([
            'album_id' => $albumWithoutCover->id,
            'photo_path' => $photoPath,
        ]);

        // Guest sees explicit cover URL (FR-17), while album without explicit cover keeps cover_url null
        $this->get(route('welcome'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Welcome')
                ->where('latestDevotional.id', $publishedDevotional->id)
                ->where('latestDevotional.title', 'Harapan di Tengah Perantauan')
                ->has('upcomingSchedules', 1)
                ->where('upcomingSchedules.0.id', $upcomingSchedule->id)
                ->has('galleryAlbums', 2)
                ->where('galleryAlbums.0.id', $albumWithCover->id)
                ->where('galleryAlbums.0.cover_url', route('gallery.albums.public-cover', $albumWithCover->id))
                ->where('galleryAlbums.1.id', $albumWithoutCover->id)
                ->where('galleryAlbums.1.cover_url', null)
            );

        // Public cover route works for explicit cover, returns 404 when no explicit cover
        $this->get(route('gallery.albums.public-cover', $albumWithCover))->assertOk();
        $this->get(route('gallery.albums.public-cover', $albumWithoutCover))->assertNotFound();

        // Authenticated member sees protected album cover URL
        $this->actingAs($member)
            ->get(route('welcome'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Welcome')
                ->where('galleryAlbums.0.cover_url', route('gallery.albums.cover', $albumWithCover->id))
            );
    }
}
