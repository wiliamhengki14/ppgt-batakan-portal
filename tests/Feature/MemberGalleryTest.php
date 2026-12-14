<?php

namespace Tests\Feature;

use App\Models\ActivityAlbum;
use App\Models\ActivityPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MemberGalleryTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_access_member_gallery_or_protected_media_route(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $album = ActivityAlbum::create([
            'title' => 'Ibadah Padang 2026',
            'event_date' => '2026-08-17',
            'created_by' => $admin->id,
        ]);
        $photo = ActivityPhoto::create([
            'album_id' => $album->id,
            'photo_path' => 'gallery/padang.jpg',
        ]);

        $this->get(route('member.gallery.index'))->assertRedirect(route('login'));
        $this->get(route('gallery.media.show', $photo))->assertRedirect(route('login'));
    }

    public function test_member_can_view_gallery_albums_and_protected_media_urls(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        $album = ActivityAlbum::create([
            'title' => 'Ret-Ret Pemuda PPGT',
            'event_date' => '2026-06-15',
            'description' => 'Kegiatan pembinaan iman pemuda.',
            'created_by' => $admin->id,
        ]);
        $photo = ActivityPhoto::create([
            'album_id' => $album->id,
            'photo_path' => 'gallery/retret-1.jpg',
            'caption' => 'Sesi ibadah malam',
        ]);

        $expectedUrl = route('gallery.media.show', $photo->id);
        $expectedDownloadUrl = route('gallery.media.show', ['photo' => $photo->id, 'download' => 1]);

        $this->assertStringContainsString("/gallery/media/{$photo->id}", $expectedUrl);

        $this->actingAs($member)
            ->get(route('member.gallery.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/Gallery')
                ->has('albums', 1)
                ->has('albumOptions', 1)
                ->where('availableYears', ['2026'])
                ->where('albums.0.id', $album->id)
                ->where('albums.0.activity_photos.0.id', $photo->id)
                ->where('albums.0.activity_photos.0.url', $expectedUrl)
                ->where('albums.0.activity_photos.0.download_url', $expectedDownloadUrl)
            );
    }

    public function test_member_can_filter_gallery_by_year_album_and_search(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        $album2026 = ActivityAlbum::create([
            'title' => 'Paskah Pemuda Batakan',
            'event_date' => '2026-04-05',
            'description' => 'Perayaan Paskah bersama.',
            'created_by' => $admin->id,
        ]);
        ActivityPhoto::create([
            'album_id' => $album2026->id,
            'photo_path' => 'gallery/paskah.jpg',
            'caption' => 'Paduan suara remaja',
        ]);

        $album2025 = ActivityAlbum::create([
            'title' => 'Natal PPGT 2025',
            'event_date' => '2025-12-20',
            'description' => 'Ibadah Natal jemaat.',
            'created_by' => $admin->id,
        ]);
        ActivityPhoto::create([
            'album_id' => $album2025->id,
            'photo_path' => 'gallery/natal.jpg',
            'caption' => 'Drama Natal pemuda',
        ]);

        $this->actingAs($member)
            ->get(route('member.gallery.index', ['year' => '2025']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/Gallery')
                ->where('availableYears', ['2026', '2025'])
                ->has('albums', 1)
                ->where('albums.0.id', $album2025->id)
                ->where('filters.year', '2025')
            );

        $this->actingAs($member)
            ->get(route('member.gallery.index', ['album_id' => $album2026->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/Gallery')
                ->has('albums', 1)
                ->where('albums.0.id', $album2026->id)
                ->where('filters.album_id', (string) $album2026->id)
            );

        $this->actingAs($member)
            ->get(route('member.gallery.index', ['search' => 'Drama Natal']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Member/Gallery')
                ->has('albums', 1)
                ->where('albums.0.id', $album2025->id)
                ->where('filters.search', 'Drama Natal')
            );
    }

    public function test_member_can_view_and_download_photo_from_protected_media_endpoint(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        $file = UploadedFile::fake()->image('kegiatan.png', 800, 600);
        $storedPath = $file->store('gallery', 'local');

        $album = ActivityAlbum::create([
            'title' => 'Aksi Sosial PPGT',
            'event_date' => '2026-09-10',
            'created_by' => $admin->id,
        ]);
        $photo = ActivityPhoto::create([
            'album_id' => $album->id,
            'photo_path' => $storedPath,
        ]);

        $viewResponse = $this->actingAs($member)->get(route('gallery.media.show', $photo));
        $viewResponse->assertOk();

        $downloadResponse = $this->actingAs($member)->get(route('gallery.media.show', [
            'photo' => $photo->id,
            'download' => 1,
        ]));
        $downloadResponse->assertOk();
        $this->assertStringContainsString(
            'attachment;',
            (string) $downloadResponse->headers->get('content-disposition')
        );
    }
}
