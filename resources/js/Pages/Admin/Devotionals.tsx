import { FormEventHandler, useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import Button from '@/Components/ui/Button/Button';
import Input from '@/Components/ui/Input/Input';
import InputError from '@/Components/InputError';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import {
    AlertTriangle,
    Bell,
    BookOpen,
    Calendar,
    CheckCircle2,
    Eye,
    Home,
    Pencil,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
    Sparkles,
    Trash2,
    User,
    Video,
    X,
} from 'lucide-react';

interface DevotionalCreator {
    id: number;
    name: string;
}

interface DevotionalItem {
    id: number;
    title: string;
    bible_verse: string;
    content: string;
    preacher_name: string;
    youtube_url: string | null;
    youtube_embed_url: string | null;
    published_at: string | null;
    creator?: DevotionalCreator | null;
}

interface AdminDevotionalsProps {
    devotionals: DevotionalItem[];
    filters: {
        search: string;
        status: string;
    };
}

function formatPublishedDate(value: string | null): string {
    if (!value) {
        return 'Belum dipublikasikan (Draf)';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(parsed);
}

function getStatusBadge(publishedAt: string | null): { label: string; classes: string } {
    if (!publishedAt) {
        return {
            label: 'Draf',
            classes: 'bg-slate-100 text-slate-600 border-slate-200',
        };
    }

    const publishedTime = new Date(publishedAt).getTime();
    if (!Number.isNaN(publishedTime) && publishedTime > Date.now()) {
        return {
            label: 'Terjadwal',
            classes: 'bg-amber-50 text-amber-800 border-amber-200',
        };
    }

    return {
        label: 'Terbit',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
}

export default function AdminDevotionals({
    devotionals = [],
    filters,
}: AdminDevotionalsProps) {
    const { auth, pendingCensusCount } = usePage().props as unknown as {
        auth: { user?: { name?: string; email?: string; role?: string } };
        pendingCensusCount?: number;
    };
    const currentUser = auth?.user;

    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || '');
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<DevotionalItem | null>(null);
    const [previewItem, setPreviewItem] = useState<DevotionalItem | null>(null);
    const [deletingItem, setDeletingItem] = useState<DevotionalItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [aiTopicPrompt, setAiTopicPrompt] = useState('');
    const [isGeneratingAi, setIsGeneratingAi] = useState(false);

    const [toast, setToast] = useState<{ show: boolean; message: string }>({
        show: false,
        message: '',
    });
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isFirstRenderRef = useRef(true);

    const todayDate = new Date().toISOString().slice(0, 10);

    const form = useForm<{
        title: string;
        published_at: string;
        bible_verse: string;
        preacher_name: string;
        youtube_url: string;
        content: string;
    }>({
        title: '',
        published_at: todayDate,
        bible_verse: '',
        preacher_name: currentUser?.name || '',
        youtube_url: '',
        content: '',
    });

    const showToast = (message: string) => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
        }
        setToast({ show: true, message });
        toastTimerRef.current = setTimeout(() => {
            setToast((prev) => ({ ...prev, show: false }));
        }, 3500);
    };

    useEffect(() => {
        setSearchQuery(filters.search || '');
        setStatusFilter(filters.status || '');
    }, [filters.search, filters.status]);

    useScrollReveal([devotionals.length, searchQuery, statusFilter]);

    const applyFilters = (nextSearch: string, nextStatus: string) => {
        router.get(
            route('admin.devotionals.index'),
            {
                search: nextSearch.trim() || undefined,
                status: nextStatus || undefined,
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
                applyFilters(searchQuery, statusFilter);
            }
        }, 320);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    const openCreateModal = () => {
        setEditingItem(null);
        setAiTopicPrompt('');
        form.clearErrors();
        form.setData({
            title: '',
            published_at: todayDate,
            bible_verse: '',
            preacher_name: currentUser?.name || 'Tim Kerohanian PPGT',
            youtube_url: '',
            content: '',
        });
        setIsFormModalOpen(true);
    };

    const openEditModal = (item: DevotionalItem) => {
        setEditingItem(item);
        setAiTopicPrompt('');
        form.clearErrors();
        form.setData({
            title: item.title,
            published_at: item.published_at ? item.published_at.slice(0, 10) : '',
            bible_verse: item.bible_verse,
            preacher_name: item.preacher_name,
            youtube_url: item.youtube_url || '',
            content: item.content,
        });
        setIsFormModalOpen(true);
    };

    const closeFormModal = () => {
        setIsFormModalOpen(false);
        setEditingItem(null);
        setAiTopicPrompt('');
        form.reset();
        form.clearErrors();
    };

    const handleGenerateAiDraft = async () => {
        setIsGeneratingAi(true);
        try {
            const response = await window.axios.post(route('admin.devotionals.ai-draft'), {
                topic: aiTopicPrompt.trim() || form.data.title.trim() || undefined,
                bible_verse: form.data.bible_verse.trim() || undefined,
            });

            const { title, bible_verse, content, source } = response.data as {
                title: string;
                bible_verse: string;
                content: string;
                source: 'gemini' | 'fallback';
            };

            form.setData((prev) => ({
                ...prev,
                title: title || prev.title,
                bible_verse: bible_verse || prev.bible_verse,
                content: content || prev.content,
            }));

            showToast(
                source === 'gemini'
                    ? 'Draf renungan berhasil dibuat oleh AI. Silakan tinjau sebelum disimpan.'
                    : 'Draf renungan terstruktur siap disunting. Silakan sesuaikan sebelum dipublikasikan.',
            );
        } catch {
            showToast('Gagal membuat draf otomatis. Silakan isi form renungan secara manual.');
        } finally {
            setIsGeneratingAi(false);
        }
    };

    const handleSubmitForm: FormEventHandler = (e) => {
        e.preventDefault();

        if (editingItem) {
            form.put(route('admin.devotionals.update', editingItem.id), {
                preserveScroll: true,
                onSuccess: () => {
                    closeFormModal();
                    showToast('Renungan harian berhasil diperbarui.');
                },
            });
            return;
        }

        form.post(route('admin.devotionals.store'), {
            preserveScroll: true,
            onSuccess: () => {
                closeFormModal();
                showToast('Renungan harian baru berhasil disimpan.');
            },
        });
    };

    const handleConfirmDelete = () => {
        if (!deletingItem) {
            return;
        }
        setIsDeleting(true);
        router.delete(route('admin.devotionals.destroy', deletingItem.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingItem(null);
                showToast('Renungan harian berhasil dihapus.');
            },
            onFinish: () => setIsDeleting(false),
        });
    };

    const hasActiveFilter = Boolean(searchQuery.trim() || statusFilter);

    const TopNavBar = (
        <header className="flex items-center justify-between w-full px-4 lg:px-8 h-16 bg-white border-b border-slate-200 shadow-xs">
            <div className="flex items-center gap-3">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-[#3A86FF] uppercase tracking-wider">
                            Panel Pengurus
                        </span>
                        <span className="text-slate-400 text-xs">/</span>
                        <Link
                            href={route('admin.dashboard')}
                            className="text-[11px] text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1"
                        >
                            <Home className="w-3 h-3" />
                            <span>Dashboard</span>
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
                    id="admin-devotional-navbar-search"
                    name="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placehoder="Cari judul, ayat bacaan, atau isi..."
                    icon={<Search className="w-4 h-4 text-slate-400" />}
                    className="!py-2 !text-xs bg-white focus:!border-[#3A86FF]"
                />
            </div>

            <div className="flex items-center gap-3">
                <Link
                    href={route('admin.sensus')}
                    aria-label="Antrean verifikasi sensus"
                    className="relative p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                    <Bell className="w-5 h-5" />
                    {(pendingCensusCount ?? 0) > 0 && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
                    )}
                </Link>

                <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-[#3A86FF] flex items-center justify-center font-extrabold text-sm">
                        {currentUser?.name?.charAt(0)?.toUpperCase() || 'A'}
                    </div>
                    <div className="hidden xl:block text-left">
                        <p className="text-xs font-extrabold text-slate-800 leading-tight truncate max-w-[140px]">
                            {currentUser?.name || 'Pengurus BPH'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">Pengurus BPH</p>
                    </div>
                </div>
            </div>
        </header>
    );

    return (
        <AdminLayout activeMenu="renungan" header={TopNavBar}>
            <Head title="Kelola Renungan Harian - Panel BPH PPGT" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Header Section */}
                <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                            <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Manajemen Renungan Harian
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                Susun renungan dan ayat bacaan harian untuk anggota serta referensi konteks Asisten AI Rohani.
                            </p>
                        </div>
                    </div>

                    <div className="w-full sm:w-auto shrink-0">
                        <Button type="button" color="primer" onClick={openCreateModal}>
                            <Plus className="w-4 h-4" />
                            <span>Tulis Renungan</span>
                        </Button>
                    </div>
                </section>

                {/* Filter Bar */}
                <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="sm:hidden">
                        <Input
                            id="admin-devotional-mobile-search"
                            name="search_mobile"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placehoder="Cari judul, ayat bacaan, atau isi..."
                            icon={<Search className="w-4 h-4 text-slate-400" />}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {[
                            { value: '', label: 'Semua Status' },
                            { value: 'published', label: 'Terbit' },
                            { value: 'scheduled', label: 'Terjadwal' },
                            { value: 'draft', label: 'Draf' },
                        ].map((tab) => {
                            const isActive = statusFilter === tab.value;
                            return (
                                <button
                                    key={tab.value || 'all'}
                                    type="button"
                                    onClick={() => {
                                        setStatusFilter(tab.value);
                                        applyFilters(searchQuery, tab.value);
                                    }}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                        isActive
                                            ? 'bg-[#3A86FF] text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>

                    {hasActiveFilter && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('');
                                applyFilters('', '');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset Filter</span>
                        </button>
                    )}
                </section>

                {/* List Renungan */}
                {devotionals.length === 0 ? (
                    <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#3A86FF] flex items-center justify-center mx-auto">
                            <BookOpen className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900">
                            {hasActiveFilter
                                ? 'Tidak Ada Renungan yang Cocok'
                                : 'Belum Ada Renungan Harian'}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                            {hasActiveFilter
                                ? 'Coba ubah kata kunci pencarian atau pilih status publikasi lainnya.'
                                : 'Klik "Tulis Renungan" untuk membuat renungan baru secara manual atau dengan bantuan draf AI.'}
                        </p>
                    </section>
                ) : (
                    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {devotionals.map((item, index) => {
                            const statusBadge = getStatusBadge(item.published_at);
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
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge.classes}`}
                                            >
                                                {statusBadge.label}
                                            </span>
                                            <span className="text-[11px] text-slate-500 font-medium inline-flex items-center gap-1">
                                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                                {formatPublishedDate(item.published_at)}
                                            </span>
                                        </div>

                                        <div>
                                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-blue-50 text-[#3A86FF] text-[11px] font-bold mb-1.5">
                                                {item.bible_verse}
                                            </span>
                                            <h3 className="text-base font-extrabold text-slate-900 line-clamp-2">
                                                {item.title}
                                            </h3>
                                        </div>

                                        <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                                            {item.content}
                                        </p>
                                    </div>

                                    <div className="pt-3 border-t border-slate-100 space-y-3">
                                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                                            <span className="inline-flex items-center gap-1 truncate">
                                                <User className="w-3.5 h-3.5 text-slate-400" />
                                                {item.preacher_name}
                                            </span>
                                            {item.youtube_url && (
                                                <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                                                    <Video className="w-3.5 h-3.5" />
                                                    Video
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setPreviewItem(item)}
                                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                <span>Baca</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                title="Edit renungan"
                                                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#3A86FF] hover:border-blue-200 cursor-pointer"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeletingItem(item)}
                                                title="Hapus renungan"
                                                className="p-2 rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 cursor-pointer"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}
            </div>

            {/* Modal Tambah / Edit Renungan */}
            {isFormModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                    onClick={closeFormModal}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    {editingItem
                                        ? 'Edit Renungan Harian'
                                        : 'Tulis Renungan Harian Baru'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Lengkapi judul, tanggal publikasi, ayat bacaan, dan isi renungan.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeFormModal}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitForm} className="p-6 space-y-4">
                            {/* Blok Opsi Bantu AI */}
                            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                                            <Sparkles className="w-4 h-4 text-[#3A86FF]" />
                                            Bantuan Penulisan Cepat (Opsional)
                                        </p>
                                        <p className="text-[11px] text-slate-600 mt-0.5">
                                            Masukkan topik singkat atau ayat acuan, lalu buat draf otomatis untuk disunting.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                                    <div className="flex-1">
                                        <Input
                                            id="ai-topic-prompt"
                                            placehoder="Topik opsional: keteguhan iman di tanah rantau..."
                                            value={aiTopicPrompt}
                                            onChange={(e) => setAiTopicPrompt(e.target.value)}
                                            className="!py-2.5 !text-xs bg-white"
                                        />
                                    </div>
                                    <div className="w-full sm:w-auto shrink-0">
                                        <Button
                                            type="button"
                                            color="sekunder"
                                            disabled={isGeneratingAi}
                                            onClick={handleGenerateAiDraft}
                                            className="!py-2.5 !text-xs bg-white"
                                        >
                                            {isGeneratingAi ? (
                                                <RefreshCw className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Sparkles className="w-4 h-4" />
                                            )}
                                            <span>
                                                {isGeneratingAi
                                                    ? 'Menyusun Draf...'
                                                    : 'Buat Draf Renungan dengan AI'}
                                            </span>
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <Input
                                        id="devotional-title"
                                        label="Judul Renungan"
                                        required
                                        placehoder="Contoh: Dasar yang Teguh di Dalam Kristus"
                                        value={form.data.title}
                                        onChange={(e) => form.setData('title', e.target.value)}
                                        error={form.errors.title}
                                    />
                                </div>

                                <div>
                                    <Input
                                        id="devotional-verse"
                                        label="Ayat Bacaan"
                                        required
                                        placehoder="Contoh: 1 Korintus 3:11 (TB)"
                                        value={form.data.bible_verse}
                                        onChange={(e) => form.setData('bible_verse', e.target.value)}
                                        error={form.errors.bible_verse}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label
                                        htmlFor="devotional-published-at"
                                        className="block text-sm font-semibold text-slate-800 mb-1.5"
                                    >
                                        Tanggal Publikasi{' '}
                                        <span className="text-xs font-normal text-slate-400">
                                            (Kosongkan untuk simpan Draf)
                                        </span>
                                    </label>
                                    <input
                                        id="devotional-published-at"
                                        type="date"
                                        value={form.data.published_at}
                                        onChange={(e) =>
                                            form.setData('published_at', e.target.value)
                                        }
                                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#3A86FF]"
                                    />
                                    <InputError
                                        message={form.errors.published_at}
                                        className="mt-1"
                                    />
                                </div>

                                <div>
                                    <Input
                                        id="devotional-preacher"
                                        label="Penulis / Pelayan Firman"
                                        placehoder="Contoh: Pdt. / Tim Kerohanian PPGT"
                                        value={form.data.preacher_name}
                                        onChange={(e) =>
                                            form.setData('preacher_name', e.target.value)
                                        }
                                        error={form.errors.preacher_name}
                                    />
                                </div>
                            </div>

                            <div>
                                <Input
                                    id="devotional-youtube"
                                    type="url"
                                    label="Tautan Video YouTube (Opsional)"
                                    placehoder="https://www.youtube.com/watch?v=..."
                                    value={form.data.youtube_url}
                                    onChange={(e) => form.setData('youtube_url', e.target.value)}
                                    error={form.errors.youtube_url}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="devotional-content"
                                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                                >
                                    Isi Renungan <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    id="devotional-content"
                                    rows={7}
                                    required
                                    value={form.data.content}
                                    onChange={(e) => form.setData('content', e.target.value)}
                                    placeholder="Tuliskan penjabaran firman Tuhan, refleksi kontekstual pemuda, dan doa penutup..."
                                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#3A86FF] leading-relaxed"
                                />
                                <InputError message={form.errors.content} className="mt-1" />
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={closeFormModal}
                                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <div className="w-auto">
                                    <Button
                                        type="submit"
                                        color="primer"
                                        disabled={form.processing}
                                    >
                                        {form.processing && (
                                            <RefreshCw className="w-4 h-4 animate-spin" />
                                        )}
                                        <span>
                                            {editingItem ? 'Simpan Perubahan' : 'Simpan Renungan'}
                                        </span>
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Baca Pratinjau */}
            {previewItem && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                    onClick={() => setPreviewItem(null)}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#3A86FF] text-xs font-bold">
                                {previewItem.bible_verse}
                            </span>
                            <button
                                type="button"
                                onClick={() => setPreviewItem(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div>
                                <h3 className="text-xl font-extrabold text-slate-900">
                                    {previewItem.title}
                                </h3>
                                <p className="text-xs text-slate-500 mt-1">
                                    {formatPublishedDate(previewItem.published_at)} • Penulis:{' '}
                                    <strong>{previewItem.preacher_name}</strong>
                                </p>
                            </div>

                            {previewItem.youtube_embed_url && (
                                <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200">
                                    <iframe
                                        src={previewItem.youtube_embed_url}
                                        title={previewItem.title}
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                        className="w-full h-full"
                                    />
                                </div>
                            )}

                            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-[#f8f9ff] p-4 rounded-xl border border-slate-200">
                                {previewItem.content}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Hapus */}
            {deletingItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    Hapus Renungan Harian?
                                </h3>
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                    Renungan <strong>{deletingItem.title}</strong> ({deletingItem.bible_verse}) akan dihapus permanen.
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeletingItem(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDelete}
                                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                            >
                                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Renungan'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Toast */}
            <div
                className={`fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 transition-all duration-300 pointer-events-none ${
                    toast.show ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
                }`}
            >
                <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
            </div>
        </AdminLayout>
    );
}
