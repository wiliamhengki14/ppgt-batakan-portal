import { useEffect } from 'react';
import {
    ChevronLeft,
    ChevronRight,
    Download,
    ImageIcon,
    X,
} from 'lucide-react';

export interface LightboxPhotoItem {
    id: number;
    album_id: number;
    caption: string | null;
    url: string;
    download_url: string;
    albumTitle?: string;
    eventDate?: string | null;
}

interface GalleryLightboxModalProps {
    photos: LightboxPhotoItem[];
    currentIndex: number | null;
    fallbackAlbumTitle?: string;
    onClose: () => void;
    onChangeIndex: (index: number) => void;
}

export default function GalleryLightboxModal({
    photos,
    currentIndex,
    fallbackAlbumTitle,
    onClose,
    onChangeIndex,
}: GalleryLightboxModalProps) {
    const isOpen = currentIndex !== null && photos.length > 0 && Boolean(photos[currentIndex]);
    const activeIndex = currentIndex ?? 0;
    const activePhoto = isOpen ? photos[activeIndex] : null;
    const hasMultiple = photos.length > 1;

    const handlePrev = () => {
        if (!hasMultiple) {
            return;
        }
        const nextIndex = activeIndex === 0 ? photos.length - 1 : activeIndex - 1;
        onChangeIndex(nextIndex);
    };

    const handleNext = () => {
        if (!hasMultiple) {
            return;
        }
        const nextIndex = activeIndex === photos.length - 1 ? 0 : activeIndex + 1;
        onChangeIndex(nextIndex);
    };

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                handlePrev();
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                handleNext();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, activeIndex, photos.length]);

    if (!isOpen || !activePhoto) {
        return null;
    }

    const displayAlbumTitle = activePhoto.albumTitle || fallbackAlbumTitle || 'Dokumentasi PPGT Batakan';

    return (
        <div
            className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-sm animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau foto dokumentasi"
            onClick={onClose}
        >
            {/* Header Lightbox */}
            <div
                className="flex items-center justify-between gap-4 px-4 sm:px-6 py-4 border-b border-white/10 bg-slate-950/70"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-slate-200 font-semibold">
                            <ImageIcon className="w-3.5 h-3.5 text-[#3A86FF]" />
                            {activeIndex + 1} / {photos.length}
                        </span>
                        <span className="truncate font-medium text-slate-300">
                            {displayAlbumTitle}
                        </span>
                        {activePhoto.eventDate && (
                            <span className="hidden sm:inline text-slate-500">
                                • {activePhoto.eventDate}
                            </span>
                        )}
                    </div>
                    {activePhoto.caption && (
                        <p className="text-sm font-semibold text-white truncate mt-1">
                            {activePhoto.caption}
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    <a
                        href={activePhoto.download_url}
                        download
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#3A86FF] hover:bg-[#1d74f5] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
                    >
                        <Download className="w-4 h-4" />
                        <span>Unduh Foto</span>
                    </a>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup lightbox"
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Area Foto Utama + Navigasi Kiri/Kanan */}
            <div className="relative flex-1 flex items-center justify-center p-4 sm:p-8 min-h-0">
                {hasMultiple && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            handlePrev();
                        }}
                        aria-label="Foto sebelumnya"
                        className="absolute left-3 sm:left-6 z-10 w-11 h-11 rounded-full bg-slate-900/80 hover:bg-[#3A86FF] border border-white/15 text-white flex items-center justify-center shadow-lg transition-colors"
                    >
                        <ChevronLeft className="w-6 h-6" />
                    </button>
                )}

                <div
                    className="max-w-full max-h-full flex flex-col items-center justify-center"
                    onClick={(e) => e.stopPropagation()}
                >
                    <img
                        src={activePhoto.url}
                        alt={activePhoto.caption || displayAlbumTitle}
                        className="max-h-[72vh] max-w-[88vw] sm:max-w-[80vw] w-auto h-auto object-contain rounded-xl shadow-2xl border border-white/10 bg-slate-900"
                    />
                </div>

                {hasMultiple && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleNext();
                        }}
                        aria-label="Foto berikutnya"
                        className="absolute right-3 sm:right-6 z-10 w-11 h-11 rounded-full bg-slate-900/80 hover:bg-[#3A86FF] border border-white/15 text-white flex items-center justify-center shadow-lg transition-colors"
                    >
                        <ChevronRight className="w-6 h-6" />
                    </button>
                )}
            </div>

            {/* Strip Thumbnail Navigasi Bawah */}
            {hasMultiple && (
                <div
                    className="px-4 sm:px-6 py-3 border-t border-white/10 bg-slate-950/80 overflow-x-auto"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-start sm:justify-center gap-2 min-w-max mx-auto">
                        {photos.map((photo, index) => {
                            const isCurrent = index === activeIndex;
                            return (
                                <button
                                    key={photo.id}
                                    type="button"
                                    onClick={() => onChangeIndex(index)}
                                    aria-label={`Lihat foto ${index + 1}`}
                                    className={`relative w-12 h-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                                        isCurrent
                                            ? 'border-[#3A86FF] ring-2 ring-[#3A86FF]/40 scale-105'
                                            : 'border-white/15 opacity-60 hover:opacity-100'
                                    }`}
                                >
                                    <img
                                        src={photo.url}
                                        alt={photo.caption || `Thumbnail ${index + 1}`}
                                        className="w-full h-full object-cover"
                                    />
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
