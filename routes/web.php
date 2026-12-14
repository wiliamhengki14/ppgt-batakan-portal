<?php

use App\Http\Controllers\AdminCensusController;
use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MemberDashboardController;
use App\Http\Controllers\MemberScheduleController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\WorshipScheduleController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
})->name('welcome');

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
});

require __DIR__.'/auth.php';
