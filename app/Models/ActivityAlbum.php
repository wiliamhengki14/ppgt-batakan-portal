<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ActivityAlbum extends Model
{
    protected $fillable = [
        'title',
        'event_date',
        'description',
        'cover_photo_path',
        'created_by',
    ];

    protected $casts = [
        'event_date' => 'date',
    ];

    /**
     * @var array<int, string>
     */
    protected $appends = [
        'cover_url',
    ];

    public function activityPhotos(): HasMany
    {
        return $this->hasMany(ActivityPhoto::class, 'album_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function getCoverUrlAttribute(): ?string
    {
        if ($this->cover_photo_path) {
            return route('gallery.albums.cover', $this->id);
        }

        if ($this->relationLoaded('activityPhotos') && $this->activityPhotos->isNotEmpty()) {
            return route('gallery.media.show', $this->activityPhotos->first()->id);
        }

        return null;
    }
}
