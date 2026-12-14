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

class AdminGalleryTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_and_non_admin_cannot_access_admin_gallery_endpoints(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);
        $album = ActivityAlbum::create([
            'title' => 'Ret-Ret Pemuda',
            'event_date' => '2026-10-12',
            'created_by' => $admin->id,
        ]);
        $photo = ActivityPhoto::create([
            'album_id' => $album->id,
            'photo_path' => 'gallery/sample.jpg',
        ]);

        $this->get(route('admin.gallery.index'))->assertRedirect(route('login'));
        $this->post(route('admin.gallery.store'), [])->assertRedirect(route('login'));
        $this->put(route('admin.gallery.update', $album), [])->assertRedirect(route('login'));
        $this->post(route('admin.gallery.photos.store', $album), [])->assertRedirect(route('login'));
        $this->delete(route('admin.gallery.photos.destroy', $photo))->assertRedirect(route('login'));
        $this->delete(route('admin.gallery.destroy', $album))->assertRedirect(route('login'));

        $this->actingAs($member)->get(route('admin.gallery.index'))->assertForbidden();
        $this->actingAs($member)->post(route('admin.gallery.store'), [])->assertForbidden();
        $this->actingAs($member)->put(route('admin.gallery.update', $album), [])->assertForbidden();
        $this->actingAs($member)->post(route('admin.gallery.photos.store', $album), [])->assertForbidden();
        $this->actingAs($member)->delete(route('admin.gallery.photos.destroy', $photo))->assertForbidden();
        $this->actingAs($member)->delete(route('admin.gallery.destroy', $album))->assertForbidden();
    }

    public function test_admin_can_create_album_with_private_cover_and_multiple_photos(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $cover = UploadedFile::fake()->image('cover.webp', 1200, 800);
        $photo1 = UploadedFile::fake()->image('momen1.jpg', 1000, 800);
        $photo2 = UploadedFile::fake()->image('momen2.png', 1000, 800);

        $response = $this->actingAs($admin)->post(route('admin.gallery.store'), [
            'title' => 'Kebaktian Padang Pemuda',
            'event_date' => '2026-11-20',
            'description' => 'Dokumentasi kebersamaan PPGT di lapangan.',
            'cover_photo' => $cover,
            'photos' => [$photo1, $photo2],
        ]);

        $response->assertSessionHasNoErrors()->assertRedirect();

        $album = ActivityAlbum::with('activityPhotos')->firstOrFail();
        $this->assertSame('Kebaktian Padang Pemuda', $album->title);
        $this->assertNotNull($album->cover_photo_path);
        $this->assertStringStartsWith('gallery/covers/', $album->cover_photo_path);
        Storage::disk('local')->assertExists($album->cover_photo_path);
        Storage::disk('public')->assertMissing($album->cover_photo_path);

        $this->assertCount(2, $album->activityPhotos);
        foreach ($album->activityPhotos as $photo) {
            $this->assertStringStartsWith('gallery/', $photo->photo_path);
            Storage::disk('local')->assertExists($photo->photo_path);
            Storage::disk('public')->assertMissing($photo->photo_path);
        }

        $this->actingAs($admin)
            ->get(route('admin.gallery.index', ['search' => 'Padang']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Gallery')
                ->has('albums', 1)
                ->where('albums.0.id', $album->id)
                ->where('stats.total_albums', 1)
                ->where('stats.total_photos', 2)
            );
    }

    public function test_multiple_upload_validates_image_mimes_and_max_size(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create(['role' => 'admin']);
        $album = ActivityAlbum::create([
            'title' => 'Ibadah Natal',
            'event_date' => '2026-12-25',
            'created_by' => $admin->id,
        ]);

        $invalidPdf = UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf');
        $oversizedImage = UploadedFile::fake()->image('besar.jpg')->size(6000);

        $this->actingAs($admin)
            ->post(route('admin.gallery.photos.store', $album), [
                'photos' => [$invalidPdf, $oversizedImage],
            ])
            ->assertSessionHasErrors(['photos.0', 'photos.1']);

        $this->assertDatabaseCount('activity_photos', 0);

        $valid1 = UploadedFile::fake()->image('valid1.jpeg', 800, 600);
        $valid2 = UploadedFile::fake()->image('valid2.webp', 800, 600);

        $this->actingAs($admin)
            ->post(route('admin.gallery.photos.store', $album), [
                'photos' => [$valid1, $valid2],
                'captions' => ['Pujian pembuka', 'Foto bersama'],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertDatabaseCount('activity_photos', 2);
        $this->assertDatabaseHas('activity_photos', [
            'album_id' => $album->id,
            'caption' => 'Pujian pembuka',
        ]);
    }

    public function test_protected_image_routes_require_authentication_and_stream_from_private_storage(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'ppgt_member']);

        $coverPath = UploadedFile::fake()->image('cover.jpg')->store('gallery/covers', 'local');
        $photoPath = UploadedFile::fake()->image('photo.png')->store('gallery', 'local');

        $album = ActivityAlbum::create([
            'title' => 'Aksi Diakonia',
            'event_date' => '2026-10-05',
            'cover_photo_path' => $coverPath,
            'created_by' => $admin->id,
        ]);
        $photo = ActivityPhoto::create([
            'album_id' => $album->id,
            'photo_path' => $photoPath,
            'caption' => 'Pembagian sembako',
        ]);

        // Unauthenticated guests are redirected to login
        $this->get(route('gallery.photos.show', $photo))->assertRedirect(route('login'));
        $this->get(route('gallery.albums.cover', $album))->assertRedirect(route('login'));

        // Authenticated members can view and download protected images
        $this->actingAs($member)
            ->get(route('gallery.photos.show', $photo))
            ->assertOk();

        $this->actingAs($member)
            ->get(route('gallery.photos.show', ['photo' => $photo->id, 'download' => 1]))
            ->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename=pembagian-sembako.png');

        $this->actingAs($member)
            ->get(route('gallery.albums.cover', $album))
            ->assertOk();
    }

    public function test_deleting_single_photo_and_deleting_album_removes_physical_files(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create(['role' => 'admin']);

        $coverPath = UploadedFile::fake()->image('cover.jpg')->store('gallery/covers', 'local');
        $photoPath1 = UploadedFile::fake()->image('foto1.jpg')->store('gallery', 'local');
        $photoPath2 = UploadedFile::fake()->image('foto2.jpg')->store('gallery', 'local');

        $album = ActivityAlbum::create([
            'title' => 'Latihan Musik',
            'event_date' => '2026-11-01',
            'cover_photo_path' => $coverPath,
            'created_by' => $admin->id,
        ]);

        $photo1 = ActivityPhoto::create(['album_id' => $album->id, 'photo_path' => $photoPath1]);
        $photo2 = ActivityPhoto::create(['album_id' => $album->id, 'photo_path' => $photoPath2]);

        // Replace cover via update -> old cover deleted
        $newCover = UploadedFile::fake()->image('new-cover.webp');
        $this->actingAs($admin)->put(route('admin.gallery.update', $album), [
            'title' => 'Latihan Musik Pemuda',
            'event_date' => '2026-11-02',
            'description' => 'Diperbarui',
            'cover_photo' => $newCover,
        ])->assertSessionHasNoErrors();

        Storage::disk('local')->assertMissing($coverPath);
        $updatedCoverPath = $album->fresh()->cover_photo_path;
        $this->assertNotNull($updatedCoverPath);
        Storage::disk('local')->assertExists($updatedCoverPath);

        // Delete single photo -> DB & physical file removed
        $this->actingAs($admin)
            ->delete(route('admin.gallery.photos.destroy', $photo1))
            ->assertSessionHasNoErrors();

        $this->assertDatabaseMissing('activity_photos', ['id' => $photo1->id]);
        Storage::disk('local')->assertMissing($photoPath1);
        Storage::disk('local')->assertExists($photoPath2);

        // Delete album -> DB album, remaining photos, and all physical files removed
        $this->actingAs($admin)
            ->delete(route('admin.gallery.destroy', $album))
            ->assertSessionHasNoErrors();

        $this->assertDatabaseMissing('activity_albums', ['id' => $album->id]);
        $this->assertDatabaseMissing('activity_photos', ['id' => $photo2->id]);
        Storage::disk('local')->assertMissing($photoPath2);
        Storage::disk('local')->assertMissing($updatedCoverPath);
    }
}
