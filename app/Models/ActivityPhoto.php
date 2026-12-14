<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityPhoto extends Model
{
    protected $fillable = [
        'album_id',
        'photo_path',
        'caption',
    ];

    /**
     * @var array<int, string>
     */
    protected $appends = [
        'url',
        'download_url',
    ];

    public function activityAlbum(): BelongsTo
    {
        return $this->belongsTo(ActivityAlbum::class, 'album_id');
    }

    public function getUrlAttribute(): string
    {
        return route('gallery.media.show', $this->id);
    }

    public function getDownloadUrlAttribute(): string
    {
        return route('gallery.media.show', ['photo' => $this->id, 'download' => 1]);
    }
}
