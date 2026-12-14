<?php

namespace App\Http\Controllers;

use App\Models\PpgtProfile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redirect;
use Inertia\Inertia;
use Inertia\Response;

class AdminCensusController extends Controller
{
    /**
     * Tampilkan daftar antrean verifikasi sensus anggota dengan filter status, domisili, dan pencarian.
     */
    public function index(Request $request): Response
    {
        $status = $request->string('status')->toString();
        $residenceType = $request->string('residence_type')->toString();
        $search = trim($request->string('search')->toString());

        $allowedStatuses = ['pending', 'approved', 'rejected'];
        $allowedResidences = ['lokal_batakan', 'perantau'];

        $activeStatus = in_array($status, $allowedStatuses, true) ? $status : 'all';
        $activeResidence = in_array($residenceType, $allowedResidences, true) ? $residenceType : 'all';

        $profiles = PpgtProfile::with(['user', 'verifier'])
            ->when($activeStatus !== 'all', function ($query) use ($activeStatus): void {
                $query->where('verification_status', $activeStatus);
            })
            ->when($activeResidence !== 'all', function ($query) use ($activeResidence): void {
                $query->where('residence_type', $activeResidence);
            })
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($subQuery) use ($like): void {
                    $subQuery
                        ->where('sector_in_batakan', 'like', $like)
                        ->orWhere('overseas_city', 'like', $like)
                        ->orWhere('parent_names', 'like', $like)
                        ->orWhereHas('user', function ($userQuery) use ($like): void {
                            $userQuery
                                ->where('name', 'like', $like)
                                ->orWhere('phone_number', 'like', $like)
                                ->orWhere('email', 'like', $like);
                        });
                });
            })
            ->latest()
            ->get();

        $total = PpgtProfile::count();
        $stats = [
            'pending' => PpgtProfile::where('verification_status', 'pending')->count(),
            'approved' => PpgtProfile::where('verification_status', 'approved')->count(),
            'revision' => PpgtProfile::where('verification_status', 'rejected')->count(),
            'lokal' => PpgtProfile::where('residence_type', 'lokal_batakan')->count(),
            'perantau' => PpgtProfile::where('residence_type', 'perantau')->count(),
            'total' => $total,
        ];

        return Inertia::render('Admin/CensusVerification', [
            'profiles' => $profiles,
            'stats' => $stats,
            'filters' => [
                'status' => $activeStatus,
                'residence_type' => $activeResidence,
                'search' => $search,
            ],
        ]);
    }

    /**
     * Setujui data sensus anggota dan aktifkan kesiapan tugas khusus anggota lokal Batakan.
     */
    public function approve(Request $request, PpgtProfile $profile): RedirectResponse
    {
        $validated = $request->validate([
            'is_eligible_for_duty' => ['nullable', 'boolean'],
        ]);

        DB::transaction(function () use ($request, $profile, $validated): void {
            $profile->update([
                'verification_status' => 'approved',
                'rejection_note' => null,
                'verified_by' => $request->user()->id,
                'verified_at' => now(),
            ]);

            $isEligibleForDuty = false;
            if ($profile->residence_type === 'lokal_batakan') {
                $isEligibleForDuty = array_key_exists('is_eligible_for_duty', $validated) && $validated['is_eligible_for_duty'] !== null
                    ? (bool) $validated['is_eligible_for_duty']
                    : true;
            }

            $profile->user()->update([
                'is_eligible_for_duty' => $isEligibleForDuty,
            ]);
        });

        return Redirect::back();
    }

    /**
     * Tolak atau minta revisi data sensus anggota beserta catatan alasan penolakan.
     */
    public function reject(Request $request, PpgtProfile $profile): RedirectResponse
    {
        if (! $request->filled('rejection_note') && $request->filled('rejection_reason')) {
            $request->merge([
                'rejection_note' => $request->input('rejection_reason'),
            ]);
        }

        $validated = $request->validate([
            'rejection_note' => ['required', 'string', 'min:5', 'max:1000'],
        ], [
            'rejection_note.required' => 'Catatan alasan penolakan wajib diisi.',
            'rejection_note.min' => 'Catatan alasan penolakan minimal 5 karakter.',
            'rejection_note.max' => 'Catatan alasan penolakan maksimal 1000 karakter.',
        ]);

        DB::transaction(function () use ($request, $profile, $validated): void {
            $profile->update([
                'verification_status' => 'rejected',
                'rejection_note' => trim($validated['rejection_note']),
                'verified_by' => $request->user()->id,
                'verified_at' => now(),
            ]);

            $profile->user()->update([
                'is_eligible_for_duty' => false,
            ]);
        });

        return Redirect::back();
    }

    /**
     * Setujui beberapa berkas sensus terpilih sekaligus.
     */
    public function bulkApprove(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:ppgt_profiles,id'],
        ]);

        DB::transaction(function () use ($request, $validated): void {
            $profiles = PpgtProfile::with('user')
                ->whereIn('id', $validated['ids'])
                ->get();

            foreach ($profiles as $profile) {
                $profile->update([
                    'verification_status' => 'approved',
                    'rejection_note' => null,
                    'verified_by' => $request->user()->id,
                    'verified_at' => now(),
                ]);

                $profile->user()->update([
                    'is_eligible_for_duty' => $profile->residence_type === 'lokal_batakan',
                ]);
            }
        });

        return Redirect::back();
    }
}
