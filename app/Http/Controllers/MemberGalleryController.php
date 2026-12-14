<?php

namespace App\Http\Controllers;

use App\Models\ActivityAlbum;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MemberGalleryController extends Controller
{
    /**
     * Menampilkan halaman galeri kegiatan untuk anggota dengan filter kegiatan, tahun, dan pencarian.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search', ''));
        $yearParam = trim((string) $request->string('year', ''));
        $albumIdParam = trim((string) $request->string('album_id', ''));

        $activeYear = preg_match('/^\d{4}$/', $yearParam) ? (int) $yearParam : null;
        $activeAlbumId = ctype_digit($albumIdParam) && (int) $albumIdParam > 0 ? (int) $albumIdParam : null;

        $availableYears = ActivityAlbum::query()
            ->whereNotNull('event_date')
            ->orderByDesc('event_date')
            ->pluck('event_date')
            ->map(function ($date): string {
                return $date->format('Y');
            })
            ->unique()
            ->values();

        $albumOptions = ActivityAlbum::query()
            ->select(['id', 'title', 'event_date'])
            ->when($activeYear, function ($query, int $year): void {
                $query->whereYear('event_date', $year);
            })
            ->orderByDesc('event_date')
            ->latest('id')
            ->get()
            ->map(function (ActivityAlbum $album): array {
                return [
                    'id' => $album->id,
                    'title' => $album->title,
                    'year' => $album->event_date?->format('Y'),
                ];
            })
            ->values();

        $albums = ActivityAlbum::query()
            ->with([
                'activityPhotos' => function ($query): void {
                    $query->latest('id');
                },
            ])
            ->withCount('activityPhotos')
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($subQuery) use ($search): void {
                    $subQuery->where('title', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhereHas('activityPhotos', function ($photoQuery) use ($search): void {
                            $photoQuery->where('caption', 'like', "%{$search}%");
                        });
                });
            })
            ->when($activeYear, function ($query, int $year): void {
                $query->whereYear('event_date', $year);
            })
            ->when($activeAlbumId, function ($query, int $albumId): void {
                $query->where('id', $albumId);
            })
            ->orderByDesc('event_date')
            ->latest('id')
            ->get();

        return Inertia::render('Member/Gallery', [
            'albums' => $albums,
            'albumOptions' => $albumOptions,
            'availableYears' => $availableYears,
            'filters' => [
                'search' => $search,
                'year' => $activeYear ? (string) $activeYear : '',
                'album_id' => $activeAlbumId ? (string) $activeAlbumId : '',
            ],
        ]);
    }
}
