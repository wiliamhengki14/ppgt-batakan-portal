<?php

namespace App\Http\Controllers;

use App\Models\Devotional;
use App\Services\DevotionalAiDraftService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class DevotionalController extends Controller
{
    public function __construct(
        private readonly DevotionalAiDraftService $aiDraftService,
    ) {}

    /**
     * Menampilkan daftar renungan harian untuk pengelolaan Admin/Pengurus.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search', ''));
        $status = trim((string) $request->string('status', ''));
        $now = now('Asia/Makassar');

        $devotionals = Devotional::query()
            ->with('creator:id,name')
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($subQuery) use ($search): void {
                    $subQuery->where('title', 'like', "%{$search}%")
                        ->orWhere('bible_verse', 'like', "%{$search}%")
                        ->orWhere('preacher_name', 'like', "%{$search}%")
                        ->orWhere('content', 'like', "%{$search}%");
                });
            })
            ->when($status === 'published', function ($query) use ($now): void {
                $query->whereNotNull('published_at')->where('published_at', '<=', $now);
            })
            ->when($status === 'scheduled', function ($query) use ($now): void {
                $query->whereNotNull('published_at')->where('published_at', '>', $now);
            })
            ->when($status === 'draft', function ($query): void {
                $query->whereNull('published_at');
            })
            ->orderByDesc('published_at')
            ->latest('id')
            ->get();

        return Inertia::render('Admin/Devotionals', [
            'devotionals' => $devotionals,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
        ]);
    }

    /**
     * Menampilkan halaman Renungan Harian dan arsip untuk anggota PPGT.
     */
    public function memberIndex(Request $request): Response
    {
        $search = trim((string) $request->string('search', ''));

        $todayDevotional = Devotional::query()
            ->with('creator:id,name')
            ->published()
            ->orderByDesc('published_at')
            ->latest('id')
            ->first();

        $archivesQuery = Devotional::query()
            ->with('creator:id,name')
            ->published()
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($subQuery) use ($search): void {
                    $subQuery->where('title', 'like', "%{$search}%")
                        ->orWhere('bible_verse', 'like', "%{$search}%")
                        ->orWhere('preacher_name', 'like', "%{$search}%")
                        ->orWhere('content', 'like', "%{$search}%");
                });
            })
            ->when($search === '' && $todayDevotional !== null, function ($query) use ($todayDevotional): void {
                $query->where('id', '!=', $todayDevotional->id);
            })
            ->orderByDesc('published_at')
            ->latest('id');

        $archives = $archivesQuery->get();

        return Inertia::render('Member/Devotionals', [
            'todayDevotional' => $todayDevotional,
            'archives' => $archives,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    /**
     * Menyimpan renungan harian baru oleh Admin.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateDevotional($request);

        Devotional::create([
            'title' => $this->aiDraftService->sanitizePlainText($validated['title']),
            'bible_verse' => $this->aiDraftService->sanitizePlainText($validated['bible_verse']),
            'content' => $this->aiDraftService->sanitizePlainText($validated['content']),
            'preacher_name' => trim((string) ($validated['preacher_name'] ?? '')) ?: (Auth::user()?->name ?? 'Tim Kerohanian PPGT'),
            'youtube_url' => $validated['youtube_url'] ?: null,
            'published_at' => $this->parsePublishedAt($validated['published_at'] ?? null),
            'created_by' => Auth::id(),
        ]);

        return back()->with('success', 'Renungan harian berhasil disimpan.');
    }

    /**
     * Memperbarui renungan harian yang sudah ada.
     */
    public function update(Request $request, Devotional $devotional): RedirectResponse
    {
        $validated = $this->validateDevotional($request);

        $devotional->update([
            'title' => $this->aiDraftService->sanitizePlainText($validated['title']),
            'bible_verse' => $this->aiDraftService->sanitizePlainText($validated['bible_verse']),
            'content' => $this->aiDraftService->sanitizePlainText($validated['content']),
            'preacher_name' => trim((string) ($validated['preacher_name'] ?? '')) ?: $devotional->preacher_name,
            'youtube_url' => $validated['youtube_url'] ?: null,
            'published_at' => $this->parsePublishedAt($validated['published_at'] ?? null),
        ]);

        return back()->with('success', 'Renungan harian berhasil diperbarui.');
    }

    /**
     * Menghapus renungan harian.
     */
    public function destroy(Devotional $devotional): RedirectResponse
    {
        $devotional->delete();

        return back()->with('success', 'Renungan harian berhasil dihapus.');
    }

    /**
     * Menghasilkan draf renungan berbantuan AI (atau fallback terstruktur) untuk form Admin.
     */
    public function generateDraft(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'topic' => ['nullable', 'string', 'max:200'],
            'bible_verse' => ['nullable', 'string', 'max:150'],
        ]);

        $draft = $this->aiDraftService->generateDraft(
            $validated['topic'] ?? null,
            $validated['bible_verse'] ?? null
        );

        return response()->json($draft);
    }

    /**
     * Validasi input form CRUD renungan harian.
     *
     * @return array{
     *     title: string,
     *     bible_verse: string,
     *     content: string,
     *     preacher_name?: string|null,
     *     youtube_url?: string|null,
     *     published_at?: string|null
     * }
     */
    private function validateDevotional(Request $request): array
    {
        return $request->validate(
            [
                'title' => ['required', 'string', 'max:255'],
                'bible_verse' => ['required', 'string', 'max:255'],
                'content' => ['required', 'string'],
                'preacher_name' => ['nullable', 'string', 'max:150'],
                'youtube_url' => ['nullable', 'url', 'max:255'],
                'published_at' => ['nullable', 'date'],
            ],
            [
                'title.required' => 'Judul renungan wajib diisi.',
                'bible_verse.required' => 'Ayat bacaan wajib diisi.',
                'content.required' => 'Isi renungan wajib diisi.',
                'youtube_url.url' => 'Tautan YouTube harus berupa URL yang valid.',
                'published_at.date' => 'Tanggal publikasi tidak valid.',
            ],
            [
                'title' => 'judul renungan',
                'bible_verse' => 'ayat bacaan',
                'content' => 'isi renungan',
                'preacher_name' => 'penulis / pelayan firman',
                'youtube_url' => 'tautan YouTube',
                'published_at' => 'tanggal publikasi',
            ]
        );
    }

    private function parsePublishedAt(?string $value): ?Carbon
    {
        $trimmed = trim((string) $value);
        if ($trimmed === '') {
            return null;
        }

        return Carbon::parse($trimmed, 'Asia/Makassar');
    }
}
