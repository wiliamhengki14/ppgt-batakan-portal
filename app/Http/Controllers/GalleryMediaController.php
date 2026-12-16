<?php

namespace App\Http\Controllers;

use App\Models\ActivityAlbum;
use App\Models\ActivityPhoto;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GalleryMediaController extends Controller
{
    private const PRIVATE_DISK = 'local';

    /**
     * Sajikan atau unduh foto kegiatan dari private storage hanya untuk pengguna terautentikasi.
     */
    public function showPhoto(Request $request, ActivityPhoto $photo): StreamedResponse
    {
        $disk = Storage::disk(self::PRIVATE_DISK);

        abort_unless($photo->photo_path && $disk->exists($photo->photo_path), 404);

        if ($request->boolean('download')) {
            $extension = pathinfo($photo->photo_path, PATHINFO_EXTENSION) ?: 'jpg';
            $baseName = $photo->caption ? Str::slug($photo->caption) : 'foto-kegiatan-'.$photo->id;

            return $disk->download($photo->photo_path, $baseName.'.'.$extension, [
                'Cache-Control' => 'private, no-store',
            ]);
        }

        return $disk->response($photo->photo_path, null, [
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    /**
     * Sajikan sampul album dari private storage untuk pengguna terautentikasi.
     */
    public function showCover(ActivityAlbum $album): StreamedResponse
    {
        return $this->streamCover($album, false);
    }

    /**
     * Sajikan pratinjau sampul album yang diunggah admin secara eksplisit untuk landing page publik (FR-17).
     */
    public function showPublicCover(ActivityAlbum $album): StreamedResponse
    {
        return $this->streamCover($album, true);
    }

    private function streamCover(ActivityAlbum $album, bool $isPublic): StreamedResponse
    {
        $disk = Storage::disk(self::PRIVATE_DISK);

        abort_unless($album->cover_photo_path && $disk->exists($album->cover_photo_path), 404);

        return $disk->response($album->cover_photo_path, null, [
            'Cache-Control' => $isPublic ? 'public, max-age=3600' : 'private, max-age=3600',
        ]);
    }
}
