<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WorshipSchedule extends Model
{
    protected $fillable = [
        'title',
        'category',
        'event_date',
        'start_time',
        'location',
        'sector',
        'preacher_name',
        'bible_reading',
        'description',
        'created_by',
    ];

    protected $casts = [
        'event_date' => 'date',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function scheduleRosters(): HasMany
    {
        return $this->hasMany(ScheduleRoster::class, 'schedule_id');
    }

    /**
     * Filter jadwal ibadah yang akan datang berdasarkan waktu WITA.
     */
    public function scopeUpcoming(Builder $query): Builder
    {
        $nowWita = now('Asia/Makassar');
        $todayDate = $nowWita->toDateString();
        $currentTime = $nowWita->format('H:i:s');

        return $query->where(function (Builder $subQuery) use ($todayDate, $currentTime): void {
            $subQuery->whereDate('event_date', '>', $todayDate)
                ->orWhere(function (Builder $todayQuery) use ($todayDate, $currentTime): void {
                    $todayQuery->whereDate('event_date', '=', $todayDate)
                        ->where('start_time', '>=', $currentTime);
                });
        });
    }

    /**
     * Filter riwayat jadwal ibadah yang sudah terlaksana berdasarkan waktu WITA.
     */
    public function scopePast(Builder $query): Builder
    {
        $nowWita = now('Asia/Makassar');
        $todayDate = $nowWita->toDateString();
        $currentTime = $nowWita->format('H:i:s');

        return $query->where(function (Builder $subQuery) use ($todayDate, $currentTime): void {
            $subQuery->whereDate('event_date', '<', $todayDate)
                ->orWhere(function (Builder $todayQuery) use ($todayDate, $currentTime): void {
                    $todayQuery->whereDate('event_date', '=', $todayDate)
                        ->where('start_time', '<', $currentTime);
                });
        });
    }
}
