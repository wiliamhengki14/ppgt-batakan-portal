<?php

namespace App\Http\Controllers;

use App\Models\ActivityAlbum;
use App\Models\Devotional;
use App\Models\WorshipSchedule;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class WelcomeController extends Controller
{
    /**
     * Menampilkan halaman landing page publik dengan data terbaru renungan, jadwal, dan galeri.
     */
    public function index(): Response
    {
        $isAuthenticated = Auth::check();

        $latestDevotional = Schema::hasTable('devotionals')
            ? Devotional::query()
                ->published()
                ->orderByDesc('published_at')
                ->latest('id')
                ->first()
            : null;

        $upcomingSchedules = collect();
        if (Schema::hasTable('worship_schedules')) {
            $upcomingSchedules = WorshipSchedule::query()
                ->upcoming()
                ->orderBy('event_date')
                ->orderBy('start_time')
                ->take(3)
                ->get();

            if ($upcomingSchedules->isEmpty()) {
                $upcomingSchedules = WorshipSchedule::query()
                    ->orderByDesc('event_date')
                    ->orderByDesc('start_time')
                    ->take(3)
                    ->get();
            }
        }

        $galleryAlbums = Schema::hasTable('activity_albums')
            ? ActivityAlbum::query()
                ->with([
                    'activityPhotos' => function ($query): void {
                        $query->latest('id')->take(1);
                    },
                ])
                ->withCount('activityPhotos')
                ->orderByDesc('event_date')
                ->latest('id')
                ->take(6)
                ->get()
                ->map(function (ActivityAlbum $album) use ($isAuthenticated): array {
                    return [
                        'id' => $album->id,
                        'title' => $album->title,
                        'event_date' => $album->event_date?->format('Y-m-d'),
                        'description' => $album->description,
                        'activity_photos_count' => $album->activity_photos_count,
                        // Sampul eksplisit dapat dipratinjau di landing page (FR-17); foto kegiatan tetap wajib login.
                        'cover_url' => $isAuthenticated
                            ? $album->cover_url
                            : ($album->cover_photo_path ? route('gallery.albums.public-cover', $album->id) : null),
                    ];
                })
                ->values()
            : collect();

        return Inertia::render('Welcome', [
            'canLogin' => Route::has('login'),
            'canRegister' => Route::has('register'),
            'laravelVersion' => Application::VERSION,
            'phpVersion' => PHP_VERSION,
            'latestDevotional' => $latestDevotional,
            'upcomingSchedules' => $upcomingSchedules,
            'galleryAlbums' => $galleryAlbums,
        ]);
    }
}
