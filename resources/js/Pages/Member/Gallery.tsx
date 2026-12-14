import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MemberLayout from '@/Layouts/MemberLayout';
import Input from '@/Components/ui/Input/Input';
import GalleryLightboxModal, { LightboxPhotoItem } from '@/Components/GalleryLightboxModal';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { IUser } from '@/types/user';
import {
    ArrowLeft,
    Bell,
    Calendar,
    Camera,
    Download,
    Filter,
    FolderOpen,
    Home,
    Images,
    Maximize2,
    RotateCcw,
    Search,
    User,
} from 'lucide-react';

interface ActivityPhotoItem {
    id: number;
    album_id: number;
    photo_path: string;
    caption: string | null;
    url: string;
    download_url: string;
}

interface ActivityAlbumItem {
    id: number;
    title: string;
    event_date: string | null;
    description: string | null;
    cover_photo_path: string | null;
    cover_url: string | null;
    activity_photos_count: number;
    activity_photos: ActivityPhotoItem[];
}

interface AlbumFilterOption {
    id: number;
    title: string;
    year: string | null;
}

interface MemberGalleryFilters {
    search?: string;
    year?: string;
    album_id?: string;
}

interface MemberGalleryProps {
    albums: ActivityAlbumItem[];
    albumOptions: AlbumFilterOption[];
    availableYears: string[];
    filters?: MemberGalleryFilters;
}

function formatEventDate(value: string | null): string {
    if (!value) {
        return 'Tanggal belum dicatat';
    }
    const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(parsed);
}

export default function MemberGallery({
    albums = [],
    albumOptions = [],
    availableYears = [],
    filters,
}: MemberGalleryProps) {
    const { auth } = usePage().props as unknown as {
        auth: { user: IUser };
    };
    const currentUser = auth?.user;

    const [searchQuery, setSearchQuery] = useState<string>(filters?.search || '');
    const [selectedYear, setSelectedYear] = useState<string>(filters?.year || '');
    const [selectedAlbumId, setSelectedAlbumId] = useState<string>(filters?.album_id || '');
    const [lightboxState, setLightboxState] = useState<{
        photos: LightboxPhotoItem[];
        index: number | null;
        albumTitle?: string;
    }>({
        photos: [],
        index: null,
        albumTitle: undefined,
    });

    const isFirstRenderRef = useRef(true);

    useEffect(() => {
        setSearchQuery(filters?.search || '');
        setSelectedYear(filters?.year || '');
        setSelectedAlbumId(filters?.album_id || '');
    }, [filters?.search, filters?.year, filters?.album_id]);

    const applyFilters = (next: { search: string; year: string; album_id: string }) => {
        router.get(
            route('member.gallery.index'),
            {
                search: next.search.trim() || undefined,
                year: next.year || undefined,
                album_id: next.album_id || undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    useEffect(() => {
        if (isFirstRenderRef.current) {
            isFirstRenderRef.current = false;
            return;
        }

        const timer = setTimeout(() => {
            if (searchQuery.trim() !== (filters?.search || '').trim()) {
                applyFilters({
                    search: searchQuery,
                    year: selectedYear,
                    album_id: selectedAlbumId,
                });
            }
        }, 320);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleYearChange = (yearValue: string) => {
        setSelectedYear(yearValue);
        setSelectedAlbumId('');
        applyFilters({
            search: searchQuery,
            year: yearValue,
            album_id: '',
        });
    };

    const handleAlbumSelect = (albumIdValue: string) => {
        setSelectedAlbumId(albumIdValue);
        applyFilters({
            search: searchQuery,
            year: selectedYear,
            album_id: albumIdValue,
        });
    };

    const handleResetFilters = () => {
        setSearchQuery('');
        setSelectedYear('');
        setSelectedAlbumId('');
        applyFilters({
            search: '',
            year: '',
            album_id: '',
        });
    };

    const hasActiveFilter = Boolean(searchQuery.trim() || selectedYear || selectedAlbumId);

    const focusedAlbum = useMemo(() => {
        if (!selectedAlbumId) {
            return null;
        }
        return albums.find((album) => String(album.id) === selectedAlbumId) || null;
    }, [albums, selectedAlbumId]);

    useScrollReveal([
        selectedAlbumId,
        selectedYear,
        searchQuery,
        albums.length,
        focusedAlbum?.activity_photos.length ?? 0,
    ]);

    const openAlbumPhotoLightbox = (album: ActivityAlbumItem, photoIndex: number) => {
        const formattedDate = formatEventDate(album.event_date);
        const items: LightboxPhotoItem[] = (album.activity_photos || []).map((photo) => ({
            id: photo.id,
            album_id: photo.album_id,
            caption: photo.caption,
            url: photo.url,
            download_url: photo.download_url,
            albumTitle: album.title,
            eventDate: formattedDate,
        }));

        setLightboxState({
            photos: items,
            index: photoIndex,
            albumTitle: album.title,
        });
    };

    const TopNavBar = (
        <header className="flex items-center justify-between w-full px-4 lg:px-8 h-16 bg-white border-b border-slate-200 shadow-xs">
            <div className="flex items-center gap-3">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-[#3A86FF] uppercase tracking-wider">
                            Portal Pemuda
                        </span>
                        <span className="text-slate-400 text-xs">/</span>
                        <Link
                            href={route('dashboard')}
                            className="text-[11px] text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1"
                        >
                            <Home className="w-3 h-3" />
                            <span>Beranda</span>
                        </Link>
                        <span className="text-slate-400 text-xs">/</span>
                        <span className="text-[11px] text-slate-700 font-semibold">
                            Galeri Kegiatan
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
            </div>

            <div className="relative hidden sm:block w-64 lg:w-80">
                <Input
                    id="member-gallery-navbar-search"
                    name="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placehoder="Cari album atau keterangan foto..."
                    icon={<Search className="w-4 h-4 text-slate-400" />}
                    className="!py-2 !text-xs bg-white focus:!border-[#3A86FF]"
                />
            </div>

            <div className="flex items-center gap-3">
                <Link
                    href={route('dashboard')}
                    aria-label="Beranda & Notifikasi"
                    className="relative p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                    <Bell className="w-5 h-5" />
                </Link>

                <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                    {currentUser?.profile_photo_url ? (
                        <img
                            src={currentUser.profile_photo_url}
                            alt={currentUser.name}
                            className="w-9 h-9 rounded-xl object-cover shadow-xs ring-2 ring-blue-100"
                        />
                    ) : (
                        <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center">
                            <User className="w-5 h-5" />
                        </div>
                    )}
                    <div className="hidden xl:block text-left">
                        <p className="text-xs font-extrabold text-slate-800 leading-tight truncate max-w-[140px]">
                            {currentUser?.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">
                            {currentUser?.role === 'admin' ? 'Pengurus BPH' : 'Anggota PPGT'}
                        </p>
                    </div>
                </div>
            </div>
        </header>
    );

    return (
        <MemberLayout activeMenu="galeri" header={TopNavBar}>
            <Head title="Galeri Kegiatan" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Filter Bar: Pencarian, Tahun & Kegiatan */}
                <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-end gap-4">
                        <div className="flex-1 min-w-0">
                            <Input
                                label="Cari Album atau Keterangan Foto"
                                placehoder="Contoh: Natal, Ret-Ret, Ibadah Padang..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                icon={<Search className="w-4 h-4" />}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-end gap-3 shrink-0">
                            <div className="w-full lg:w-44">
                                <label
                                    htmlFor="gallery-year-filter"
                                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                                >
                                    Tahun Kegiatan
                                </label>
                                <div className="relative">
                                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <select
                                        id="gallery-year-filter"
                                        value={selectedYear}
                                        onChange={(e) => handleYearChange(e.target.value)}
                                        className="w-full pl-10 pr-8 py-3 text-sm bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF] focus:ring-4 focus:ring-[#3A86FF]/15 transition-all"
                                    >
                                        <option value="">Semua Tahun</option>
                                        {availableYears.map((year) => (
                                            <option key={year} value={year}>
                                                Tahun {year}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="w-full lg:w-64">
                                <label
                                    htmlFor="gallery-album-filter"
                                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                                >
                                    Pilih Kegiatan
                                </label>
                                <div className="relative">
                                    <Filter className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <select
                                        id="gallery-album-filter"
                                        value={selectedAlbumId}
                                        onChange={(e) => handleAlbumSelect(e.target.value)}
                                        className="w-full pl-10 pr-8 py-3 text-sm bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF] focus:ring-4 focus:ring-[#3A86FF]/15 transition-all"
                                    >
                                        <option value="">Semua Kegiatan</option>
                                        {albumOptions.map((opt) => (
                                            <option key={opt.id} value={String(opt.id)}>
                                                {opt.title}
                                                {opt.year ? ` (${opt.year})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {hasActiveFilter && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
                                >
                                    <RotateCcw className="w-4 h-4" />
                                    <span>Reset</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {availableYears.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                            <span className="text-xs font-semibold text-slate-500 mr-1">
                                Arsip Cepat:
                            </span>
                            <button
                                type="button"
                                onClick={() => handleYearChange('')}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                                    selectedYear === ''
                                        ? 'bg-[#3A86FF] text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                Semua
                            </button>
                            {availableYears.map((year) => {
                                const isActive = selectedYear === year;
                                return (
                                    <button
                                        key={year}
                                        type="button"
                                        onClick={() => handleYearChange(year)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                                            isActive
                                                ? 'bg-[#3A86FF] text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {year}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Konten Utama: Empty State / Detail Album Terpilih / Grid Album + Daftar Foto */}
                {albums.length === 0 ? (
                    <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
                        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#3A86FF] flex items-center justify-center mx-auto mb-4">
                            <Images className="w-7 h-7" />
                        </div>
                        <h2 className="text-base font-extrabold text-slate-900">
                            Belum Ada Dokumentasi yang Cocok
                        </h2>
                        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                            {hasActiveFilter
                                ? 'Tidak ditemukan album atau foto untuk filter kegiatan maupun tahun yang dipilih.'
                                : 'Dokumentasi kegiatan PPGT akan tampil di halaman ini setelah diunggah oleh pengurus.'}
                        </p>
                        {hasActiveFilter && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3A86FF] hover:bg-[#1d74f5] text-white text-sm font-bold transition-colors"
                            >
                                <RotateCcw className="w-4 h-4" />
                                <span>Tampilkan Semua Galeri</span>
                            </button>
                        )}
                    </section>
                ) : focusedAlbum ? (
                    /* Detail Satu Album Kegiatan + Daftar Foto */
                    <div className="space-y-6">
                        <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => handleAlbumSelect('')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Kembali ke Daftar Album</span>
                                </button>
                            </div>

                            <div className="flex flex-col sm:flex-row items-start gap-4">
                                <div className="w-full sm:w-44 aspect-[16/10] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                                    {focusedAlbum.cover_url ? (
                                        <img
                                            src={focusedAlbum.cover_url}
                                            alt={focusedAlbum.title}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <Images className="w-8 h-8 text-slate-300" />
                                    )}
                                </div>

                                <div className="space-y-1.5 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#3A86FF] border border-blue-100 inline-flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            <span>{formatEventDate(focusedAlbum.event_date)}</span>
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                                            <Camera className="w-3 h-3" />
                                            <span>{focusedAlbum.activity_photos_count} Foto</span>
                                        </span>
                                    </div>
                                    <h2 className="text-xl font-extrabold text-slate-900">
                                        {focusedAlbum.title}
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                        {focusedAlbum.description || 'Dokumentasi kegiatan PPGT Jemaat Batakan.'}
                                    </p>
                                </div>
                            </div>
                        </section>

                        <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-base font-bold text-slate-900">
                                    Foto Kegiatan ({focusedAlbum.activity_photos.length})
                                </h3>
                                <span className="text-xs text-slate-500 hidden sm:inline">
                                    Klik foto untuk memperbesar atau mengunduh
                                </span>
                            </div>

                            {focusedAlbum.activity_photos.length === 0 ? (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
                                    <Images className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                    <p className="text-sm font-bold text-slate-800">
                                        Belum ada foto di album ini
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Dokumentasi foto akan tampil di sini setelah diunggah oleh pengurus.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                    {focusedAlbum.activity_photos.map((photo, index) => {
                                        const delayClasses = [
                                            'reveal-delay-100',
                                            'reveal-delay-200',
                                            'reveal-delay-300',
                                            'reveal-delay-400',
                                        ];
                                        const delayClass = delayClasses[index % delayClasses.length];
                                        return (
                                            <article
                                                key={photo.id}
                                                className={`reveal-on-scroll ${delayClass} rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col group hover:border-blue-200 transition-colors`}
                                            >
                                            <button
                                                type="button"
                                                onClick={() => openAlbumPhotoLightbox(focusedAlbum, index)}
                                                className="relative aspect-square w-full bg-slate-100 overflow-hidden cursor-pointer focus:outline-none"
                                                aria-label={`Perbesar ${photo.caption || focusedAlbum.title}`}
                                            >
                                                <img
                                                    src={photo.url}
                                                    alt={photo.caption || focusedAlbum.title}
                                                    loading="lazy"
                                                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                                />
                                                <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/25 transition-colors flex items-center justify-center">
                                                    <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-slate-900 text-xs font-bold shadow-sm">
                                                        <Maximize2 className="w-3.5 h-3.5 text-[#3A86FF]" />
                                                        Perbesar
                                                    </span>
                                                </div>
                                            </button>
                                            <div className="p-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                                                <p className="text-xs text-slate-700 truncate flex-1 font-medium">
                                                    {photo.caption || `Foto #${index + 1}`}
                                                </p>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => openAlbumPhotoLightbox(focusedAlbum, index)}
                                                        title="Lihat Ukuran Penuh"
                                                        className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#3A86FF] cursor-pointer"
                                                    >
                                                        <Maximize2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    <a
                                                        href={photo.download_url}
                                                        download
                                                        title="Unduh Foto"
                                                        className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                                    >
                                                        <Download className="w-3.5 h-3.5" />
                                                    </a>
                                                </div>
                                            </div>
                                        </article>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </div>
                ) : (
                    /* Tampilan Default: Grid Album Kegiatan (Foto muncul saat album dibuka) */
                    <section className="space-y-4">
                        <div className="reveal-on-scroll reveal-delay-100 flex items-center justify-between">
                            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                <FolderOpen className="w-4 h-4 text-[#3A86FF]" />
                                Album Kegiatan ({albums.length})
                            </h2>
                            <p className="text-xs text-slate-500 hidden sm:block">
                                Pilih album untuk melihat dan mengunduh foto dokumentasi
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {albums.map((album, index) => {
                                const delayClasses = [
                                    'reveal-delay-100',
                                    'reveal-delay-200',
                                    'reveal-delay-300',
                                ];
                                const delayClass = delayClasses[index % delayClasses.length];
                                return (
                                    <article
                                        key={album.id}
                                        className={`reveal-on-scroll ${delayClass} group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-blue-200 transition-all duration-200 flex flex-col`}
                                    >
                                    <button
                                        type="button"
                                        onClick={() => handleAlbumSelect(String(album.id))}
                                        className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden text-left cursor-pointer focus:outline-none"
                                    >
                                        {album.cover_url ? (
                                            <img
                                                src={album.cover_url}
                                                alt={album.title}
                                                loading="lazy"
                                                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5">
                                                <Images className="w-10 h-10 text-slate-300" />
                                                <span className="text-xs font-medium">
                                                    Belum ada foto
                                                </span>
                                            </div>
                                        )}

                                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-slate-800 text-[11px] font-bold shadow-xs border border-slate-200">
                                            <Camera className="w-3 h-3 text-[#3A86FF]" />
                                            {album.activity_photos_count} Foto
                                        </span>
                                    </button>

                                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                                        <div className="space-y-1.5">
                                            <p className="text-xs font-semibold text-[#3A86FF] flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5" />
                                                <span>{formatEventDate(album.event_date)}</span>
                                            </p>
                                            <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#3A86FF] transition-colors">
                                                {album.title}
                                            </h3>
                                            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                                                {album.description || 'Tidak ada deskripsi tambahan.'}
                                            </p>
                                        </div>

                                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleAlbumSelect(String(album.id))}
                                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#3A86FF] hover:bg-[#1d74f5] text-white text-xs font-semibold transition-colors cursor-pointer"
                                            >
                                                <Images className="w-3.5 h-3.5" />
                                                <span>Buka Album</span>
                                            </button>
                                            {album.activity_photos.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => openAlbumPhotoLightbox(album, 0)}
                                                    title="Pratinjau Foto"
                                                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#3A86FF] hover:border-blue-200 transition-colors cursor-pointer"
                                                >
                                                    <Maximize2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>

            <GalleryLightboxModal
                photos={lightboxState.photos}
                currentIndex={lightboxState.index}
                fallbackAlbumTitle={lightboxState.albumTitle}
                onClose={() =>
                    setLightboxState((prev) => ({
                        ...prev,
                        index: null,
                    }))
                }
                onChangeIndex={(nextIndex) =>
                    setLightboxState((prev) => ({
                        ...prev,
                        index: nextIndex,
                    }))
                }
            />
        </MemberLayout>
    );
}
