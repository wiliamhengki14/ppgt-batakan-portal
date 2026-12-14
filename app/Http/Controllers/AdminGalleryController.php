<?php

namespace App\Http\Controllers;

use App\Models\ActivityAlbum;
use App\Models\ActivityPhoto;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AdminGalleryController extends Controller
{
    private const PRIVATE_DISK = 'local';

    private const GALLERY_DIR = 'gallery';

    private const COVER_DIR = 'gallery/covers';

    /**
     * Tampilkan daftar album kegiatan beserta foto terproteksi dan pencarian.
     */
    public function index(Request $request): Response
    {
        $search = trim($request->string('search')->toString());

        $albums = ActivityAlbum::with([
            'creator:id,name',
            'activityPhotos' => function ($query): void {
                $query->latest();
            },
        ])
            ->withCount('activityPhotos')
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($subQuery) use ($like): void {
                    $subQuery
                        ->where('title', 'like', $like)
                        ->orWhere('description', 'like', $like);
                });
            })
            ->orderByDesc('event_date')
            ->orderByDesc('created_at')
            ->get();

        return Inertia::render('Admin/Gallery', [
            'albums' => $albums,
            'stats' => [
                'total_albums' => ActivityAlbum::count(),
                'total_photos' => ActivityPhoto::count(),
            ],
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    /**
     * Simpan album kegiatan baru beserta sampul dan foto awal (opsional) ke private storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'event_date' => ['required', 'date'],
            'description' => ['nullable', 'string', 'max:2000'],
            'cover_photo' => $this->imageRule(required: false),
            'photos' => ['nullable', 'array', 'max:20'],
            'photos.*' => $this->imageRule(required: true),
            'captions' => ['nullable', 'array'],
            'captions.*' => ['nullable', 'string', 'max:255'],
        ], $this->validationMessages(), $this->validationAttributes());

        $storedPaths = [];
        $disk = Storage::disk(self::PRIVATE_DISK);

        try {
            $coverPath = null;
            if ($request->hasFile('cover_photo')) {
                $coverPath = $request->file('cover_photo')->store(self::COVER_DIR, self::PRIVATE_DISK);
                $storedPaths[] = $coverPath;
            }

            /** @var array<int, UploadedFile> $uploadedPhotos */
            $uploadedPhotos = $request->file('photos', []);
            $captions = $validated['captions'] ?? [];

            DB::transaction(function () use ($request, $validated, $coverPath, $uploadedPhotos, $captions, &$storedPaths): void {
                $album = ActivityAlbum::create([
                    'title' => trim($validated['title']),
                    'event_date' => $validated['event_date'],
                    'description' => isset($validated['description']) ? trim((string) $validated['description']) ?: null : null,
                    'cover_photo_path' => $coverPath,
                    'created_by' => $request->user()->id,
                ]);

                foreach ($uploadedPhotos as $index => $photoFile) {
                    $photoPath = $photoFile->store(self::GALLERY_DIR, self::PRIVATE_DISK);
                    $storedPaths[] = $photoPath;

                    $caption = isset($captions[$index]) ? trim((string) $captions[$index]) : null;
                    $album->activityPhotos()->create([
                        'photo_path' => $photoPath,
                        'caption' => $caption !== '' ? $caption : null,
                    ]);
                }
            });
        } catch (Throwable $exception) {
            foreach ($storedPaths as $path) {
                if ($disk->exists($path)) {
                    $disk->delete($path);
                }
            }

            throw $exception;
        }

        return Redirect::back();
    }

    /**
     * Perbarui detail album kegiatan dan ganti sampul bila diunggah.
     */
    public function update(Request $request, ActivityAlbum $album): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'event_date' => ['required', 'date'],
            'description' => ['nullable', 'string', 'max:2000'],
            'cover_photo' => $this->imageRule(required: false),
            'remove_cover' => ['nullable', 'boolean'],
        ], $this->validationMessages(), $this->validationAttributes());

        $disk = Storage::disk(self::PRIVATE_DISK);
        $oldCoverPath = $album->cover_photo_path;
        $newCoverPath = $oldCoverPath;
        $uploadedNewCover = false;

        if ($request->hasFile('cover_photo')) {
            $newCoverPath = $request->file('cover_photo')->store(self::COVER_DIR, self::PRIVATE_DISK);
            $uploadedNewCover = true;
        } elseif ($request->boolean('remove_cover')) {
            $newCoverPath = null;
        }

        try {
            DB::transaction(function () use ($album, $validated, $newCoverPath): void {
                $album->update([
                    'title' => trim($validated['title']),
                    'event_date' => $validated['event_date'],
                    'description' => isset($validated['description']) ? trim((string) $validated['description']) ?: null : null,
                    'cover_photo_path' => $newCoverPath,
                ]);
            });
        } catch (Throwable $exception) {
            if ($uploadedNewCover && $newCoverPath && $disk->exists($newCoverPath)) {
                $disk->delete($newCoverPath);
            }

            throw $exception;
        }

        if (($uploadedNewCover || $request->boolean('remove_cover')) && $oldCoverPath && $oldCoverPath !== $newCoverPath && $disk->exists($oldCoverPath)) {
            $disk->delete($oldCoverPath);
        }

        return Redirect::back();
    }

    /**
     * Unggah banyak foto sekaligus ke dalam album di private storage.
     */
    public function uploadPhotos(Request $request, ActivityAlbum $album): RedirectResponse
    {
        $validated = $request->validate([
            'photos' => ['required', 'array', 'min:1', 'max:20'],
            'photos.*' => $this->imageRule(required: true),
            'captions' => ['nullable', 'array'],
            'captions.*' => ['nullable', 'string', 'max:255'],
        ], $this->validationMessages(), $this->validationAttributes());

        $disk = Storage::disk(self::PRIVATE_DISK);
        $storedPaths = [];

        /** @var array<int, UploadedFile> $uploadedPhotos */
        $uploadedPhotos = $request->file('photos', []);
        $captions = $validated['captions'] ?? [];

        try {
            DB::transaction(function () use ($album, $uploadedPhotos, $captions, &$storedPaths): void {
                foreach ($uploadedPhotos as $index => $photoFile) {
                    $photoPath = $photoFile->store(self::GALLERY_DIR, self::PRIVATE_DISK);
                    $storedPaths[] = $photoPath;

                    $caption = isset($captions[$index]) ? trim((string) $captions[$index]) : null;
                    $album->activityPhotos()->create([
                        'photo_path' => $photoPath,
                        'caption' => $caption !== '' ? $caption : null,
                    ]);
                }
            });
        } catch (Throwable $exception) {
            foreach ($storedPaths as $path) {
                if ($disk->exists($path)) {
                    $disk->delete($path);
                }
            }

            throw $exception;
        }

        return Redirect::back();
    }

    /**
     * Hapus satu foto dari database beserta file fisiknya di private storage.
     */
    public function destroyPhoto(ActivityPhoto $photo): RedirectResponse
    {
        $photoPath = $photo->photo_path;

        DB::transaction(function () use ($photo): void {
            $photo->delete();
        });

        $disk = Storage::disk(self::PRIVATE_DISK);
        if ($photoPath && $disk->exists($photoPath)) {
            $disk->delete($photoPath);
        }

        return Redirect::back();
    }

    /**
     * Hapus album beserta seluruh foto dan file fisiknya di private storage.
     */
    public function destroy(ActivityAlbum $album): RedirectResponse
    {
        $pathsToDelete = $album->activityPhotos()
            ->pluck('photo_path')
            ->filter()
            ->values()
            ->all();

        if ($album->cover_photo_path) {
            $pathsToDelete[] = $album->cover_photo_path;
        }

        DB::transaction(function () use ($album): void {
            $album->delete();
        });

        $disk = Storage::disk(self::PRIVATE_DISK);
        foreach (array_unique($pathsToDelete) as $path) {
            if ($disk->exists($path)) {
                $disk->delete($path);
            }
        }

        return Redirect::back();
    }

    /**
     * Aturan validasi gambar galeri terpadu (jpg, jpeg, png, webp, maks 5MB).
     *
     * @return array<int, string>
     */
    private function imageRule(bool $required): array
    {
        return array_filter([
            $required ? 'required' : 'nullable',
            'image',
            'mimes:jpg,jpeg,png,webp',
            'max:5120',
        ]);
    }

    /**
     * @return array<string, string>
     */
    private function validationMessages(): array
    {
        return [
            'title.required' => 'Judul kegiatan wajib diisi.',
            'event_date.required' => 'Tanggal kegiatan wajib diisi.',
            'event_date.date' => 'Format tanggal kegiatan tidak valid.',
            'photos.required' => 'Pilih minimal satu foto untuk diunggah.',
            'photos.min' => 'Pilih minimal satu foto untuk diunggah.',
            'photos.max' => 'Maksimal 20 foto dapat diunggah sekaligus.',
            'photos.*.image' => 'Setiap file yang diunggah harus berupa gambar.',
            'photos.*.mimes' => 'Format foto harus JPG, JPEG, PNG, atau WebP.',
            'photos.*.max' => 'Ukuran setiap foto maksimal 5 MB.',
            'cover_photo.image' => 'File sampul harus berupa gambar.',
            'cover_photo.mimes' => 'Format sampul harus JPG, JPEG, PNG, atau WebP.',
            'cover_photo.max' => 'Ukuran foto sampul maksimal 5 MB.',
        ];
    }

    /**
     * @return array<string, string>
     */
    private function validationAttributes(): array
    {
        return [
            'title' => 'Judul kegiatan',
            'event_date' => 'Tanggal kegiatan',
            'description' => 'Deskripsi kegiatan',
            'cover_photo' => 'Foto sampul',
            'photos' => 'Foto kegiatan',
        ];
    }
}
