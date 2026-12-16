<?php

use App\Http\Controllers\AdminCensusController;
use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\AdminFinanceController;
use App\Http\Controllers\AdminGalleryController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DevotionalController;
use App\Http\Controllers\GalleryMediaController;
use App\Http\Controllers\MemberDashboardController;
use App\Http\Controllers\MemberFinanceController;
use App\Http\Controllers\MemberGalleryController;
use App\Http\Controllers\MemberScheduleController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\WelcomeController;
use App\Http\Controllers\WorshipScheduleController;
use Illuminate\Support\Facades\Route;

Route::get('/', [WelcomeController::class, 'index'])->name('welcome');
Route::get('/galeri/sampul/{album}', [GalleryMediaController::class, 'showPublicCover'])->name('gallery.albums.public-cover');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/sensus', [MemberDashboardController::class, 'index'])->name('sensus');
    Route::post('/sensus/update', [MemberDashboardController::class, 'update'])->name('sensus.update');
    Route::put('/sensus/update-eligible', [MemberDashboardController::class, 'updateElgible'])->name('sensus.updateElgible');
    Route::get('/jadwal-ibadah', [MemberScheduleController::class, 'index'])->name('member.schedules.index');
    Route::patch('/roster/{scheduleRoster}/confirm', [MemberScheduleController::class, 'confirm'])->name('member.roster.confirm');
    Route::patch('/roster/{scheduleRoster}/decline', [MemberScheduleController::class, 'decline'])->name('member.roster.decline');
    Route::get('/galeri', [MemberGalleryController::class, 'index'])->name('member.gallery.index');
    Route::get('/gallery/media/{photo}', [GalleryMediaController::class, 'showPhoto'])->name('gallery.media.show');
    Route::get('/galeri/foto/{photo}', [GalleryMediaController::class, 'showPhoto'])->name('gallery.photos.show');
    Route::get('/galeri/album/{album}/cover', [GalleryMediaController::class, 'showCover'])->name('gallery.albums.cover');
    Route::get('/transparansi-kas', [MemberFinanceController::class, 'index'])->name('member.finance.index');
    Route::get('/renungan', [DevotionalController::class, 'memberIndex'])->name('member.devotionals.index');
});

Route::middleware(['auth', 'admin'])->prefix('admin')->group(function () {
    Route::get('/dashboard', [AdminDashboardController::class, 'index'])->name('admin.dashboard');
    Route::get('/sensus', [AdminCensusController::class, 'index'])->name('admin.sensus');
    Route::patch('/sensus/bulk-approve', [AdminCensusController::class, 'bulkApprove'])->name('admin.sensus.bulk-approve');
    Route::patch('/sensus/{profile}/approve', [AdminCensusController::class, 'approve'])->name('admin.sensus.approve');
    Route::patch('/sensus/{profile}/reject', [AdminCensusController::class, 'reject'])->name('admin.sensus.reject');

    Route::get('/jadwal', [WorshipScheduleController::class, 'index'])->name('admin.schedules.index');
    Route::post('/jadwal', [WorshipScheduleController::class, 'store'])->name('admin.schedules.store');
    Route::put('/jadwal/{worshipSchedule}', [WorshipScheduleController::class, 'update'])->name('admin.schedules.update');
    Route::put('/jadwal/{worshipSchedule}/rosters', [WorshipScheduleController::class, 'syncRosters'])->name('admin.schedules.rosters.sync');
    Route::post('/jadwal/{worshipSchedule}/fair-shuffle', [WorshipScheduleController::class, 'fairShuffle'])->name('admin.schedules.fair-shuffle');
    Route::patch('/jadwal/{worshipSchedule}/rosters/{scheduleRoster}/reshuffle', [WorshipScheduleController::class, 'reshuffleSlot'])->name('admin.schedules.rosters.reshuffle');
    Route::delete('/jadwal/{worshipSchedule}', [WorshipScheduleController::class, 'destroy'])->name('admin.schedules.destroy');

    Route::get('/galeri', [AdminGalleryController::class, 'index'])->name('admin.gallery.index');
    Route::post('/galeri', [AdminGalleryController::class, 'store'])->name('admin.gallery.store');
    Route::put('/galeri/{album}', [AdminGalleryController::class, 'update'])->name('admin.gallery.update');
    Route::delete('/galeri/{album}', [AdminGalleryController::class, 'destroy'])->name('admin.gallery.destroy');
    Route::post('/galeri/{album}/photos', [AdminGalleryController::class, 'uploadPhotos'])->name('admin.gallery.photos.store');
    Route::delete('/galeri/photos/{photo}', [AdminGalleryController::class, 'destroyPhoto'])->name('admin.gallery.photos.destroy');

    Route::get('/keuangan', [AdminFinanceController::class, 'index'])->name('admin.finance.index');
    Route::get('/keuangan/export/pdf', [AdminFinanceController::class, 'exportPdf'])->name('admin.finance.export.pdf');
    Route::get('/keuangan/export/excel', [AdminFinanceController::class, 'exportExcel'])->name('admin.finance.export.excel');
    Route::post('/keuangan', [AdminFinanceController::class, 'store'])->name('admin.finance.store');
    Route::put('/keuangan/{financialLedger}', [AdminFinanceController::class, 'update'])->name('admin.finance.update');
    Route::delete('/keuangan/{financialLedger}', [AdminFinanceController::class, 'destroy'])->name('admin.finance.destroy');
    Route::get('/keuangan/{financialLedger}/receipt', [AdminFinanceController::class, 'showReceipt'])->name('admin.finance.receipt');

    Route::get('/renungan', [DevotionalController::class, 'index'])->name('admin.devotionals.index');
    Route::post('/renungan', [DevotionalController::class, 'store'])->name('admin.devotionals.store');
    Route::post('/renungan/ai-draft', [DevotionalController::class, 'generateDraft'])->name('admin.devotionals.ai-draft');
    Route::put('/renungan/{devotional}', [DevotionalController::class, 'update'])->name('admin.devotionals.update');
    Route::delete('/renungan/{devotional}', [DevotionalController::class, 'destroy'])->name('admin.devotionals.destroy');
});

require __DIR__.'/auth.php';
