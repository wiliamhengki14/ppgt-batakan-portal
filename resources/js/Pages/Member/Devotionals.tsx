import { useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MemberLayout from '@/Layouts/MemberLayout';
import Input from '@/Components/ui/Input/Input';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { IUser } from '@/types/user';
import {
    Archive,
    Bell,
    BookOpen,
    Calendar,
    Home,
    RotateCcw,
    Search,
    User,
    Video,
    X,
} from 'lucide-react';

interface DevotionalItem {
    id: number;
    title: string;
    bible_verse: string;
    content: string;
    preacher_name: string;
    youtube_url: string | null;
    youtube_embed_url: string | null;
    published_at: string | null;
}

interface MemberDevotionalsProps {
    todayDevotional: DevotionalItem | null;
    archives: DevotionalItem[];
    filters: {
        search: string;
    };
}

function formatDevotionalDate(value: string | null): string {
    if (!value) {
        return '-';
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }
    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(parsed);
}

export default function MemberDevotionals({
    todayDevotional,
    archives = [],
    filters,
}: MemberDevotionalsProps) {
    const { auth } = usePage().props as unknown as {
        auth: { user: IUser };
    };
    const currentUser = auth?.user;

    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [selectedArchive, setSelectedArchive] = useState<DevotionalItem | null>(null);
    const isFirstRenderRef = useRef(true);

    useEffect(() => {
        setSearchQuery(filters.search || '');
    }, [filters.search]);

    useScrollReveal([searchQuery, archives.length, todayDevotional?.id ?? 0]);

    const applySearchFilter = (nextSearch: string) => {
        router.get(
            route('member.devotionals.index'),
            {
                search: nextSearch.trim() || undefined,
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
            if (searchQuery.trim() !== (filters.search || '').trim()) {
                applySearchFilter(searchQuery);
            }
        }, 320);

        return () => clearTimeout(timer);
    }, [searchQuery]);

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
                            Renungan Harian
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
            </div>

            <div className="relative hidden sm:block w-64 lg:w-80">
                <Input
                    id="member-devotional-navbar-search"
                    name="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placehoder="Cari renungan atau ayat bacaan..."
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

    const hasSearchFilter = searchQuery.trim() !== '';

    return (
        <MemberLayout activeMenu="renungan" header={TopNavBar}>
            <Head title="Renungan Harian PPGT" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Mobile Search */}
                <div className="reveal-on-scroll sm:hidden bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                    <Input
                        id="member-devotional-mobile-search"
                        name="search_mobile"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placehoder="Cari renungan atau ayat bacaan..."
                        icon={<Search className="w-4 h-4 text-slate-400" />}
                        className="!py-2 !text-xs"
                    />
                </div>

                {/* Renungan Hari Ini */}
                {!hasSearchFilter && (
                    <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                                    <BookOpen className="w-5 h-5" />
                                </div>
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#3A86FF]">
                                        Renungan Hari Ini
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                        {todayDevotional
                                            ? todayDevotional.title
                                            : 'Dasar yang Teguh di Dalam Kristus'}
                                    </h2>
                                </div>
                            </div>

                            {todayDevotional && (
                                <span className="px-3 py-1 rounded-full bg-blue-50 text-[#3A86FF] border border-blue-100 text-xs font-bold">
                                    {todayDevotional.bible_verse}
                                </span>
                            )}
                        </div>

                        {todayDevotional ? (
                            <div className="space-y-6">
                                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-medium">
                                    <span className="inline-flex items-center gap-1.5">
                                        <Calendar className="w-4 h-4 text-[#3A86FF]" />
                                        {formatDevotionalDate(todayDevotional.published_at)}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <User className="w-4 h-4 text-slate-400" />
                                        Penulis / Pelayan Firman:{' '}
                                        <strong className="text-slate-800">
                                            {todayDevotional.preacher_name}
                                        </strong>
                                    </span>
                                </div>

                                <div
                                    className={`grid gap-6 ${
                                        todayDevotional.youtube_embed_url
                                            ? 'lg:grid-cols-12 lg:items-start'
                                            : ''
                                    }`}
                                >
                                    {todayDevotional.youtube_embed_url && (
                                        <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-xs">
                                            <iframe
                                                src={todayDevotional.youtube_embed_url}
                                                title={todayDevotional.title}
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                allowFullScreen
                                                className="aspect-video w-full"
                                            />
                                        </div>
                                    )}

                                    <div
                                        className={
                                            todayDevotional.youtube_embed_url
                                                ? 'lg:col-span-7'
                                                : ''
                                        }
                                    >
                                        <div className="rounded-2xl bg-[#f8f9ff] border border-slate-200 p-5 sm:p-6 text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
                                            {todayDevotional.content}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center space-y-2">
                                <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                                <p className="text-sm font-bold text-slate-800">
                                    Belum Ada Renungan Harian Terbaru
                                </p>
                                <p className="text-xs text-slate-500 max-w-md mx-auto">
                                    Renungan harian dan ayat bacaan akan tampil di halaman ini setelah dipublikasikan oleh pengurus PPGT.
                                </p>
                            </div>
                        )}
                    </section>
                )}

                {/* Arsip Renungan Sebelumnya / Hasil Pencarian */}
                <section className="space-y-4">
                    <div className="reveal-on-scroll reveal-delay-100 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <Archive className="w-4 h-4 text-[#3A86FF]" />
                            <span>
                                {hasSearchFilter
                                    ? `Hasil Pencarian Renungan (${archives.length})`
                                    : `Arsip Renungan Sebelumnya (${archives.length})`}
                            </span>
                        </h3>

                        {hasSearchFilter && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    applySearchFilter('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Tampilkan Renungan Hari Ini</span>
                            </button>
                        )}
                    </div>

                    {archives.length === 0 ? (
                        <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                            <BookOpen className="w-9 h-9 text-slate-300 mx-auto" />
                            <p className="text-sm font-bold text-slate-800">
                                {hasSearchFilter
                                    ? 'Tidak ada renungan yang cocok dengan kata kunci'
                                    : 'Belum ada arsip renungan sebelumnya'}
                            </p>
                            <p className="text-xs text-slate-500">
                                {hasSearchFilter
                                    ? 'Coba kata kunci judul, ayat Alkitab, atau nama penulis lainnya.'
                                    : 'Renungan yang telah berlalu akan tersimpan rapi di sini.'}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {archives.map((item, index) => {
                                const delayClasses = [
                                    'reveal-delay-100',
                                    'reveal-delay-200',
                                    'reveal-delay-300',
                                ];
                                const delayClass = delayClasses[index % delayClasses.length];

                                return (
                                    <article
                                        key={item.id}
                                        className={`reveal-on-scroll ${delayClass} bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-blue-200 transition-all p-5 flex flex-col justify-between gap-4`}
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                                <span className="inline-flex items-center gap-1 font-medium">
                                                    <Calendar className="w-3.5 h-3.5 text-[#3A86FF]" />
                                                    {formatDevotionalDate(item.published_at)}
                                                </span>
                                                {item.youtube_url && (
                                                    <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                                                        <Video className="w-3.5 h-3.5" />
                                                        Video
                                                    </span>
                                                )}
                                            </div>

                                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 text-[#3A86FF] border border-blue-100 text-[11px] font-bold">
                                                {item.bible_verse}
                                            </span>

                                            <h4 className="text-base font-extrabold text-slate-900 line-clamp-2">
                                                {item.title}
                                            </h4>

                                            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                                                {item.content}
                                            </p>
                                        </div>

                                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                            <span className="text-[11px] text-slate-500 truncate">
                                                {item.preacher_name}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedArchive(item)}
                                                className="text-xs font-bold text-[#3A86FF] hover:text-[#1d74f5] shrink-0 cursor-pointer"
                                            >
                                                Baca Lengkap &rarr;
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>

            {/* Modal Baca Arsip Renungan */}
            {selectedArchive && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                    onClick={() => setSelectedArchive(null)}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                            <span className="px-3 py-1 rounded-full bg-blue-50 text-[#3A86FF] border border-blue-100 text-xs font-bold">
                                {selectedArchive.bible_verse}
                            </span>
                            <button
                                type="button"
                                onClick={() => setSelectedArchive(null)}
                                aria-label="Tutup bacaan renungan"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div>
                                <h3 className="text-xl font-extrabold text-slate-900">
                                    {selectedArchive.title}
                                </h3>
                                <p className="text-xs text-slate-500 mt-1.5">
                                    {formatDevotionalDate(selectedArchive.published_at)} • Penulis:{' '}
                                    <strong className="text-slate-800">
                                        {selectedArchive.preacher_name}
                                    </strong>
                                </p>
                            </div>

                            {selectedArchive.youtube_embed_url && (
                                <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200">
                                    <iframe
                                        src={selectedArchive.youtube_embed_url}
                                        title={selectedArchive.title}
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                        className="w-full h-full"
                                    />
                                </div>
                            )}

                            <div className="rounded-xl bg-[#f8f9ff] border border-slate-200 p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                                {selectedArchive.content}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </MemberLayout>
    );
}
