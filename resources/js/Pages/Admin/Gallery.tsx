import {
    ChangeEvent,
    DragEvent,
    FormEventHandler,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import Button from '@/Components/ui/Button/Button';
import Input from '@/Components/ui/Input/Input';
import InputError from '@/Components/InputError';
import {
    ArrowLeft,
    ArrowRight,
    Bell,
    Calendar,
    CheckCircle2,
    Download,
    Eye,
    Home,
    ImagePlus,
    Images,
    Lock,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Trash2,
    Upload,
    X,
} from 'lucide-react';

export interface ActivityPhotoItem {
    id: number;
    album_id: number;
    photo_path: string;
    caption: string | null;
    url: string;
    download_url: string;
    created_at?: string;
}

export interface ActivityAlbumItem {
    id: number;
    title: string;
    event_date: string;
    description: string | null;
    cover_photo_path: string | null;
    cover_url: string | null;
    created_by: number;
    activity_photos_count?: number;
    activity_photos?: ActivityPhotoItem[];
    creator?: {
        id: number;
        name: string;
    };
}

interface GalleryProps {
    albums: ActivityAlbumItem[];
    stats: {
        total_albums: number;
        total_photos: number;
    };
    filters?: {
        search?: string;
    };
}

interface QueuedUploadItem {
    id: string;
    file: File;
    previewUrl: string;
    caption: string;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_BATCH = 20;

const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatIndoDate = (rawDate?: string | null): string => {
    if (!rawDate) return '-';
    const dateOnly = rawDate.substring(0, 10);
    const [y, m, d] = dateOnly.split('-').map(Number);
    const parsed = new Date(y, (m || 1) - 1, d || 1);
    if (Number.isNaN(parsed.getTime())) return rawDate;
    return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
};

export default function Gallery({ albums = [], stats, filters }: GalleryProps) {
    const { auth, pendingCensusCount } = usePage().props as unknown as {
        auth: {
            user?: {
                id: number;
                name: string;
                email: string;
                role?: string;
            };
        };
        pendingCensusCount?: number;
    };

    const currentUser = auth?.user || {
        name: 'Pengurus BPH',
        email: 'admin@batakan.ppgt.id',
        role: 'admin',
    };

    const [searchQuery, setSearchQuery] = useState(filters?.search || '');
    const [selectedAlbumId, setSelectedAlbumId] = useState<number | null>(null);

    const selectedAlbum = useMemo(
        () => albums.find((a) => a.id === selectedAlbumId) || null,
        [albums, selectedAlbumId]
    );

    // Album Create / Edit Modal
    const [isAlbumModalOpen, setIsAlbumModalOpen] = useState(false);
    const [editingAlbum, setEditingAlbum] = useState<ActivityAlbumItem | null>(null);
    const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
    const [albumInitialPhotos, setAlbumInitialPhotos] = useState<File[]>([]);

    // Delete Modals
    const [deletingAlbum, setDeletingAlbum] = useState<ActivityAlbumItem | null>(null);
    const [deletingPhoto, setDeletingPhoto] = useState<ActivityPhotoItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Multiple Upload Queue in Album Detail Workspace
    const [uploadQueue, setUploadQueue] = useState<QueuedUploadItem[]>([]);
    const [uploadClientError, setUploadClientError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Lightbox Preview
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

    // Floating Toast (desain.md 8.3)
    const [toast, setToast] = useState<{ show: boolean; message: string }>({
        show: false,
        message: '',
    });
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const showToast = (message: string) => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
        }
        setToast({ show: true, message });
        toastTimerRef.current = setTimeout(() => {
            setToast((prev) => ({ ...prev, show: false }));
        }, 3500);
    };

    // Album Form (create or update via POST + _method=put when editing)
    const albumForm = useForm<{
        title: string;
        event_date: string;
        description: string;
        cover_photo: File | null;
        remove_cover: boolean;
        photos: File[];
        _method?: string;
    }>({
        title: '',
        event_date: '',
        description: '',
        cover_photo: null,
        remove_cover: false,
        photos: [],
    });

    // Multi-photo upload form
    const photoUploadForm = useForm<{
        photos: File[];
        captions: string[];
    }>({
        photos: [],
        captions: [],
    });

    // Keep search input synced with server filter prop
    useEffect(() => {
        setSearchQuery(filters?.search || '');
    }, [filters?.search]);

    const isFirstRender = useRef(true);
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        const timer = setTimeout(() => {
            if ((filters?.search || '') !== searchQuery) {
                const params: Record<string, string> = {};
                if (searchQuery.trim() !== '') params.search = searchQuery.trim();
                router.get(route('admin.gallery.index'), params, {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                });
            }
        }, 350);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Clean up object URLs on unmount or queue clear
    const revokeQueueUrls = (items: QueuedUploadItem[]) => {
        items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };

    useEffect(() => {
        return () => {
            revokeQueueUrls(uploadQueue);
            if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(coverPreviewUrl);
            }
        };
    }, []);

    // ESC keyboard handling for modals & lightbox
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (lightboxIndex !== null) setLightboxIndex(null);
                else if (isAlbumModalOpen) closeAlbumModal();
                else if (deletingPhoto && !isDeleting) setDeletingPhoto(null);
                else if (deletingAlbum && !isDeleting) setDeletingAlbum(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [lightboxIndex, isAlbumModalOpen, deletingPhoto, deletingAlbum, isDeleting]);

    const openCreateAlbumModal = () => {
        setEditingAlbum(null);
        albumForm.clearErrors();
        albumForm.reset();
        setCoverPreviewUrl(null);
        setAlbumInitialPhotos([]);
        albumForm.setData({
            title: '',
            event_date: new Date().toISOString().slice(0, 10),
            description: '',
            cover_photo: null,
            remove_cover: false,
            photos: [],
        });
        setIsAlbumModalOpen(true);
    };

    const openEditAlbumModal = (album: ActivityAlbumItem) => {
        setEditingAlbum(album);
        albumForm.clearErrors();
        setAlbumInitialPhotos([]);
        setCoverPreviewUrl(album.cover_photo_path ? album.cover_url : null);
        albumForm.setData({
            title: album.title || '',
            event_date: album.event_date ? album.event_date.substring(0, 10) : '',
            description: album.description || '',
            cover_photo: null,
            remove_cover: false,
            photos: [],
            _method: 'put',
        });
        setIsAlbumModalOpen(true);
    };

    const closeAlbumModal = () => {
        if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(coverPreviewUrl);
        }
        setCoverPreviewUrl(null);
        setAlbumInitialPhotos([]);
        setIsAlbumModalOpen(false);
        setEditingAlbum(null);
        albumForm.clearErrors();
    };

    const handleCoverFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!ALLOWED_MIME_TYPES.has(file.type)) {
            albumForm.setError('cover_photo', 'Format sampul harus JPG, JPEG, PNG, atau WebP.');
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            albumForm.setError('cover_photo', 'Ukuran foto sampul maksimal 5 MB.');
            return;
        }

        if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(coverPreviewUrl);
        }
        albumForm.clearErrors('cover_photo');
        albumForm.setData('cover_photo', file);
        albumForm.setData('remove_cover', false);
        setCoverPreviewUrl(URL.createObjectURL(file));
    };

    const handleInitialPhotosChange = (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        const validFiles: File[] = [];

        for (const file of files) {
            if (!ALLOWED_MIME_TYPES.has(file.type)) {
                albumForm.setError('photos', 'Semua foto harus berformat JPG, JPEG, PNG, atau WebP.');
                continue;
            }
            if (file.size > MAX_FILE_BYTES) {
                albumForm.setError('photos', 'Ukuran masing-masing foto maksimal 5 MB.');
                continue;
            }
            validFiles.push(file);
        }

        const limited = validFiles.slice(0, MAX_UPLOAD_BATCH);
        if (limited.length > 0) {
            albumForm.clearErrors('photos');
        }
        setAlbumInitialPhotos(limited);
        albumForm.setData('photos', limited);
    };

    const handleAlbumSubmit: FormEventHandler = (e) => {
        e.preventDefault();

        if (editingAlbum) {
            albumForm.post(route('admin.gallery.update', editingAlbum.id), {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    closeAlbumModal();
                    showToast('Detail album kegiatan berhasil diperbarui.');
                },
            });
            return;
        }

        albumForm.post(route('admin.gallery.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                closeAlbumModal();
                showToast('Album kegiatan baru berhasil dibuat dan foto tersimpan di penyimpanan privat.');
            },
        });
    };

    const enqueueFiles = (incomingFiles: File[]) => {
        setUploadClientError(null);
        photoUploadForm.clearErrors();

        const validItems: QueuedUploadItem[] = [];
        const rejectedMessages: string[] = [];

        incomingFiles.forEach((file) => {
            if (!ALLOWED_MIME_TYPES.has(file.type)) {
                rejectedMessages.push(`${file.name}: format harus JPG, JPEG, PNG, atau WebP.`);
                return;
            }
            if (file.size > MAX_FILE_BYTES) {
                rejectedMessages.push(`${file.name}: ukuran melebihi batas maksimal 5 MB.`);
                return;
            }

            validItems.push({
                id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
                file,
                previewUrl: URL.createObjectURL(file),
                caption: '',
            });
        });

        setUploadQueue((prev) => {
            const combined = [...prev, ...validItems];
            if (combined.length > MAX_UPLOAD_BATCH) {
                const kept = combined.slice(0, MAX_UPLOAD_BATCH);
                const dropped = combined.slice(MAX_UPLOAD_BATCH);
                revokeQueueUrls(dropped);
                rejectedMessages.push(`Maksimal ${MAX_UPLOAD_BATCH} foto dalam satu kali unggah.`);
                return kept;
            }
            return combined;
        });

        if (rejectedMessages.length > 0) {
            setUploadClientError(rejectedMessages[0]);
        }
    };

    const handleQueueInputChange = (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
            enqueueFiles(files);
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleDropFiles = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length > 0) {
            enqueueFiles(files);
        }
    };

    const removeQueuedItem = (id: string) => {
        setUploadQueue((prev) => {
            const target = prev.find((i) => i.id === id);
            if (target) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((i) => i.id !== id);
        });
    };

    const updateQueuedCaption = (id: string, caption: string) => {
        setUploadQueue((prev) =>
            prev.map((item) => (item.id === id ? { ...item, caption } : item))
        );
    };

    // Sync photoUploadForm data whenever uploadQueue changes
    useEffect(() => {
        photoUploadForm.setData({
            photos: uploadQueue.map((item) => item.file),
            captions: uploadQueue.map((item) => item.caption),
        });
    }, [uploadQueue]);

    const handleUploadPhotos: FormEventHandler = (e) => {
        e.preventDefault();
        if (!selectedAlbum) return;

        if (uploadQueue.length === 0) {
            setUploadClientError('Pilih minimal satu foto untuk diunggah.');
            return;
        }

        photoUploadForm.post(route('admin.gallery.photos.store', selectedAlbum.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                revokeQueueUrls(uploadQueue);
                setUploadQueue([]);
                setUploadClientError(null);
                showToast(`${uploadQueue.length} foto berhasil diunggah ke penyimpanan privat.`);
            },
        });
    };

    const handleConfirmDeletePhoto = () => {
        if (!deletingPhoto) return;
        setIsDeleting(true);

        router.delete(route('admin.gallery.photos.destroy', deletingPhoto.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingPhoto(null);
                setLightboxIndex(null);
                showToast('Foto dan file fisiknya berhasil dihapus dari server.');
            },
            onFinish: () => setIsDeleting(false),
        });
    };

    const handleConfirmDeleteAlbum = () => {
        if (!deletingAlbum) return;
        setIsDeleting(true);

        const deletedId = deletingAlbum.id;
        router.delete(route('admin.gallery.destroy', deletedId), {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingAlbum(null);
                if (selectedAlbumId === deletedId) {
                    revokeQueueUrls(uploadQueue);
                    setUploadQueue([]);
                    setSelectedAlbumId(null);
                }
                showToast('Album dan seluruh file foto di server berhasil dihapus.');
            },
            onFinish: () => setIsDeleting(false),
        });
    };

    const selectedPhotos = selectedAlbum?.activity_photos || [];
    const activeLightboxPhoto =
        lightboxIndex !== null && selectedPhotos[lightboxIndex]
            ? selectedPhotos[lightboxIndex]
            : null;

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
                            Galeri Kegiatan
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
            </div>

            {!selectedAlbum && (
                <div className="relative hidden sm:block w-64 lg:w-80">
                    <Input
                        id="gallery-search"
                        name="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placehoder="Cari judul atau deskripsi album..."
                        icon={<Search className="w-4 h-4 text-slate-400" />}
                        className="!py-2 !text-xs bg-white focus:!border-[#3A86FF]"
                    />
                </div>
            )}

            <div className="flex items-center gap-3">
                <Link
                    href={route('admin.sensus')}
                    aria-label="Antrean verifikasi sensus"
                    title="Lihat Antrean Verifikasi Sensus"
                    className="relative p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                    <Bell className="w-5 h-5" />
                    {(pendingCensusCount ?? 0) > 0 && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
                    )}
                </Link>

                <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-[#3A86FF] flex items-center justify-center font-bold text-xs uppercase">
                        {currentUser.name ? currentUser.name.slice(0, 2) : 'AD'}
                    </div>
                    <div className="hidden xl:block text-left">
                        <p className="text-xs font-extrabold text-slate-800 leading-tight truncate max-w-[140px]">
                            {currentUser.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">Pengurus BPH</p>
                    </div>
                </div>
            </div>
        </header>
    );

    return (
        <AdminLayout activeMenu="galeri" header={TopNavBar}>
            <Head title="Galeri Kegiatan Terproteksi - PPGT Jemaat Batakan" />

            <div className="space-y-6 max-w-7xl mx-auto pb-10">
                {!selectedAlbum ? (
                    <>
                        {/* HEADER DAFTAR ALBUM */}
                        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                                    <Images className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                        Galeri Album Kegiatan
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                        Kelola dokumentasi foto kegiatan PPGT Jemaat Batakan pada penyimpanan privat terproteksi.
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2.5 mt-2.5 text-xs">
                                        <span className="px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-[#3A86FF] border border-blue-100">
                                            {stats.total_albums} Album
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                            {stats.total_photos} Foto Tersimpan
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                            <Lock className="w-3.5 h-3.5" />
                                            <span>Akses Khusus Anggota Login</span>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="shrink-0">
                                <Button
                                    type="button"
                                    color="primer"
                                    onClick={openCreateAlbumModal}
                                    className="w-full sm:w-auto"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Buat Album Baru</span>
                                </Button>
                            </div>
                        </section>

                        {/* Mobile Search */}
                        <div className="sm:hidden bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                            <Input
                                id="gallery-search-mobile"
                                name="search_mobile"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placehoder="Cari judul atau deskripsi album..."
                                icon={<Search className="w-4 h-4 text-slate-400" />}
                                className="!py-2 !text-xs"
                            />
                        </div>

                        {/* GRID ALBUM KEGIATAN */}
                        {albums.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {albums.map((album) => {
                                    const photoCount =
                                        album.activity_photos_count ??
                                        album.activity_photos?.length ??
                                        0;

                                    return (
                                        <article
                                            key={album.id}
                                            className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col hover:border-blue-200 hover:shadow-md transition-all duration-200"
                                        >
                                            {/* Cover Thumbnail */}
                                            <button
                                                type="button"
                                                onClick={() => setSelectedAlbumId(album.id)}
                                                className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden group text-left cursor-pointer"
                                            >
                                                {album.cover_url ? (
                                                    <img
                                                        src={album.cover_url}
                                                        alt={album.title}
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
                                                <div className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-bold backdrop-blur-xs">
                                                    <Lock className="w-3 h-3 text-amber-400" />
                                                    <span>Privat</span>
                                                </div>
                                                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-white/95 text-slate-800 text-[11px] font-bold shadow-xs border border-slate-200">
                                                    {photoCount} Foto
                                                </div>
                                            </button>

                                            {/* Album Body */}
                                            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3A86FF]">
                                                        <Calendar className="w-3.5 h-3.5" />
                                                        <span>{formatIndoDate(album.event_date)}</span>
                                                    </div>
                                                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                                                        {album.title}
                                                    </h3>
                                                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                                                        {album.description || 'Tidak ada deskripsi tambahan.'}
                                                    </p>
                                                </div>

                                                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedAlbumId(album.id)}
                                                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#3A86FF] hover:bg-[#1d74f5] text-white text-xs font-semibold transition-colors cursor-pointer"
                                                    >
                                                        <Upload className="w-3.5 h-3.5" />
                                                        <span>Kelola &amp; Unggah Foto</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditAlbumModal(album)}
                                                        title="Edit Album"
                                                        className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#3A86FF] hover:border-blue-200 transition-colors cursor-pointer"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingAlbum(album)}
                                                        title="Hapus Album"
                                                        className="p-2 rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                                <Images className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                <h3 className="text-base font-bold text-slate-900">
                                    {searchQuery
                                        ? 'Tidak ada album yang sesuai pencarian'
                                        : 'Belum ada album kegiatan'}
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
                                    {searchQuery
                                        ? 'Coba kata kunci judul atau deskripsi kegiatan lainnya.'
                                        : 'Mulai buat album dokumentasi kegiatan PPGT pertama dan unggah foto secara aman ke private storage.'}
                                </p>
                                {!searchQuery && (
                                    <div className="mt-4 inline-block">
                                        <Button
                                            type="button"
                                            color="primer"
                                            onClick={openCreateAlbumModal}
                                        >
                                            <Plus className="w-4 h-4" />
                                            <span>Buat Album Baru</span>
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                ) : (
                    /* ================= WORKSPACE DETAIL ALBUM & MULTIPLE UPLOAD ================= */
                    <div className="space-y-6">
                        {/* Back & Album Header */}
                        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => {
                                        revokeQueueUrls(uploadQueue);
                                        setUploadQueue([]);
                                        setUploadClientError(null);
                                        setSelectedAlbumId(null);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Kembali ke Daftar Album</span>
                                </button>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => openEditAlbumModal(selectedAlbum)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-xs font-semibold text-[#3A86FF] cursor-pointer"
                                    >
                                        <Pencil className="w-3.5 h-3.5" />
                                        <span>Edit Album</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeletingAlbum(selectedAlbum)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-600 cursor-pointer"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Hapus Album</span>
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row items-start gap-4">
                                <div className="w-full sm:w-44 aspect-[16/10] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                                    {selectedAlbum.cover_url ? (
                                        <img
                                            src={selectedAlbum.cover_url}
                                            alt={selectedAlbum.title}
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
                                            <span>{formatIndoDate(selectedAlbum.event_date)}</span>
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                                            <Lock className="w-3 h-3" />
                                            <span>Private Storage</span>
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                                            {selectedPhotos.length} Foto
                                        </span>
                                    </div>
                                    <h2 className="text-xl font-extrabold text-slate-900">
                                        {selectedAlbum.title}
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                        {selectedAlbum.description || 'Belum ada deskripsi kegiatan.'}
                                    </p>
                                </div>
                            </div>
                        </section>

                        {/* MULTIPLE UPLOAD DROPZONE */}
                        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                        <ImagePlus className="w-5 h-5 text-[#3A86FF]" />
                                        <span>Unggah Banyak Foto Sekaligus</span>
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Format JPG, JPEG, PNG, atau WebP • Maksimal 5 MB per foto • Hingga 20 foto per unggahan.
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleUploadPhotos} className="space-y-4">
                                <div
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragging(true);
                                    }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={handleDropFiles}
                                    onClick={() => fileInputRef.current?.click()}
                                    className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                                        isDragging
                                            ? 'border-[#3A86FF] bg-blue-50/70'
                                            : 'border-slate-300 bg-slate-50/60 hover:border-[#3A86FF] hover:bg-blue-50/30'
                                    }`}
                                >
                                    <Upload className="w-8 h-8 text-[#3A86FF] mx-auto mb-2" />
                                    <p className="text-sm font-bold text-slate-800">
                                        Tarik &amp; lepas foto ke sini, atau klik untuk memilih file
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        File otomatis disimpan ke disk privat dan hanya dapat dibuka oleh anggota yang login.
                                    </p>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleQueueInputChange}
                                        className="hidden"
                                    />
                                </div>

                                {(uploadClientError ||
                                    photoUploadForm.errors.photos ||
                                    Object.entries(photoUploadForm.errors).find(([k]) =>
                                        k.startsWith('photos.')
                                    )?.[1]) && (
                                    <InputError
                                        message={
                                            uploadClientError ||
                                            photoUploadForm.errors.photos ||
                                            Object.entries(photoUploadForm.errors).find(([k]) =>
                                                k.startsWith('photos.')
                                            )?.[1]
                                        }
                                    />
                                )}

                                {uploadQueue.length > 0 && (
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                                            <span>{uploadQueue.length} foto siap diunggah</span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    revokeQueueUrls(uploadQueue);
                                                    setUploadQueue([]);
                                                }}
                                                className="text-rose-600 hover:underline cursor-pointer"
                                            >
                                                Kosongkan Antrean
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {uploadQueue.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex items-start gap-3"
                                                >
                                                    <img
                                                        src={item.previewUrl}
                                                        alt={item.file.name}
                                                        className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                                                    />
                                                    <div className="min-w-0 flex-1 space-y-1.5">
                                                        <div className="flex items-start justify-between gap-1">
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-bold text-slate-800 truncate">
                                                                    {item.file.name}
                                                                </p>
                                                                <p className="text-[11px] text-slate-400">
                                                                    {formatBytes(item.file.size)}
                                                                </p>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => removeQueuedItem(item.id)}
                                                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                                            >
                                                                <X className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            value={item.caption}
                                                            onChange={(e) =>
                                                                updateQueuedCaption(item.id, e.target.value)
                                                            }
                                                            placeholder="Keterangan foto (opsional)"
                                                            className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white focus:border-[#3A86FF] outline-none"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {photoUploadForm.progress && (
                                            <div className="space-y-1">
                                                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                                                    <span>Mengunggah ke private storage...</span>
                                                    <span>{photoUploadForm.progress.percentage}%</span>
                                                </div>
                                                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                                    <div
                                                        className="h-full bg-[#3A86FF] transition-all duration-200"
                                                        style={{
                                                            width: `${photoUploadForm.progress.percentage}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex justify-end">
                                            <div className="w-full sm:w-auto">
                                                <Button
                                                    type="submit"
                                                    color="primer"
                                                    disabled={photoUploadForm.processing}
                                                >
                                                    {photoUploadForm.processing ? (
                                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <Upload className="w-4 h-4" />
                                                    )}
                                                    <span>
                                                        {photoUploadForm.processing
                                                            ? 'Mengunggah...'
                                                            : `Unggah ${uploadQueue.length} Foto`}
                                                    </span>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </form>
                        </section>

                        {/* DAFTAR FOTO DALAM ALBUM */}
                        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-bold text-slate-900">
                                    Foto Tersimpan ({selectedPhotos.length})
                                </h3>
                                <span className="text-xs text-slate-500">
                                    Disajikan melalui endpoint terproteksi <code>auth</code>
                                </span>
                            </div>

                            {selectedPhotos.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                    {selectedPhotos.map((photo, index) => (
                                        <div
                                            key={photo.id}
                                            className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col group hover:border-blue-200 transition-colors"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setLightboxIndex(index)}
                                                className="relative aspect-square bg-slate-100 overflow-hidden cursor-pointer"
                                            >
                                                <img
                                                    src={photo.url}
                                                    alt={photo.caption || selectedAlbum.title}
                                                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                                />
                                            </button>
                                            <div className="p-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                                                <p className="text-xs text-slate-700 truncate flex-1 font-medium">
                                                    {photo.caption || `Foto #${photo.id}`}
                                                </p>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => setLightboxIndex(index)}
                                                        title="Lihat Ukuran Penuh"
                                                        className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#3A86FF] cursor-pointer"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                    </button>
                                                    <a
                                                        href={photo.download_url}
                                                        title="Unduh Foto"
                                                        className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                                    >
                                                        <Download className="w-3.5 h-3.5" />
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingPhoto(photo)}
                                                        title="Hapus Foto"
                                                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
                                    <Images className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                    <p className="text-sm font-bold text-slate-800">
                                        Album ini belum memiliki foto
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Gunakan area unggah di atas untuk menambahkan satu atau banyak foto sekaligus.
                                    </p>
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </div>

            {/* ================= MODAL TAMBAH / EDIT ALBUM ================= */}
            {isAlbumModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <div className="fixed inset-0" onClick={closeAlbumModal} />
                    <div className="relative z-10 bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                    <Images className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                        {editingAlbum ? 'Edit Album Kegiatan' : 'Buat Album Kegiatan Baru'}
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Foto dan sampul disimpan aman ke penyimpanan privat
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closeAlbumModal}
                                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleAlbumSubmit} className="mt-5 space-y-4">
                            <Input
                                id="album-title"
                                name="title"
                                label="Judul Kegiatan"
                                required
                                value={albumForm.data.title}
                                onChange={(e) => albumForm.setData('title', e.target.value)}
                                placehoder="Contoh: Ret-Ret Pemuda PPGT Batakan 2026"
                                error={albumForm.errors.title}
                            />

                            <Input
                                id="album-date"
                                name="event_date"
                                label="Tanggal Kegiatan"
                                type="date"
                                required
                                value={albumForm.data.event_date}
                                onChange={(e) => albumForm.setData('event_date', e.target.value)}
                                error={albumForm.errors.event_date}
                            />

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="album-description"
                                    className="text-xs font-bold uppercase tracking-wider text-slate-700"
                                >
                                    Deskripsi Kegiatan
                                </label>
                                <textarea
                                    id="album-description"
                                    name="description"
                                    rows={3}
                                    value={albumForm.data.description}
                                    onChange={(e) => albumForm.setData('description', e.target.value)}
                                    placeholder="Ringkasan kegiatan, lokasi, atau momen kebersamaan..."
                                    className="w-full py-2.5 px-4 border border-[#3A86FF] bg-white text-sm text-slate-800 placeholder-slate-400 rounded-xl outline-none focus:ring-2 focus:ring-[#3A86FF]/25 focus:border-[#3A86FF] transition-all duration-200"
                                />
                                <InputError message={albumForm.errors.description} />
                            </div>

                            {/* Optional Cover Upload */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                                    Foto Sampul Album (Opsional)
                                </label>
                                <div className="flex items-center gap-3">
                                    {coverPreviewUrl && !albumForm.data.remove_cover && (
                                        <div className="relative w-24 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                                            <img
                                                src={coverPreviewUrl}
                                                alt="Preview sampul"
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    )}
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" />
                                            <span>{coverPreviewUrl ? 'Ganti Sampul' : 'Pilih Sampul'}</span>
                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={handleCoverFileChange}
                                                className="hidden"
                                            />
                                        </label>
                                        {editingAlbum && coverPreviewUrl && !albumForm.data.remove_cover && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    albumForm.setData('cover_photo', null);
                                                    albumForm.setData('remove_cover', true);
                                                    setCoverPreviewUrl(null);
                                                }}
                                                className="px-3 py-2 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                                            >
                                                Hapus Sampul
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <InputError message={albumForm.errors.cover_photo} />
                            </div>

                            {/* Optional initial multiple upload when creating new album */}
                            {!editingAlbum && (
                                <div className="space-y-2 pt-1">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                                        Langsung Unggah Foto Kegiatan (Opsional, Multiple)
                                    </label>
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleInitialPhotosChange}
                                        className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
                                    />
                                    {albumInitialPhotos.length > 0 && (
                                        <p className="text-xs text-[#3A86FF] font-semibold">
                                            {albumInitialPhotos.length} foto dipilih untuk langsung diunggah.
                                        </p>
                                    )}
                                    <InputError
                                        message={
                                            albumForm.errors.photos ||
                                            Object.entries(albumForm.errors).find(([k]) =>
                                                k.startsWith('photos.')
                                            )?.[1]
                                        }
                                    />
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                                <div className="w-auto">
                                    <Button
                                        type="button"
                                        color="sekunder"
                                        disabled={albumForm.processing}
                                        onClick={closeAlbumModal}
                                        className="!py-2.5 !px-4 !text-xs"
                                    >
                                        Batal
                                    </Button>
                                </div>
                                <div className="w-auto">
                                    <Button
                                        type="submit"
                                        color="primer"
                                        disabled={albumForm.processing}
                                        className="!py-2.5 !px-5 !text-xs"
                                    >
                                        {albumForm.processing && (
                                            <RefreshCw className="w-4 h-4 animate-spin" />
                                        )}
                                        <span>
                                            {albumForm.processing
                                                ? 'Menyimpan...'
                                                : editingAlbum
                                                ? 'Simpan Perubahan'
                                                : 'Simpan Album'}
                                        </span>
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ================= MODAL KONFIRMASI HAPUS FOTO SATUAN ================= */}
            {deletingPhoto && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div
                        className="fixed inset-0"
                        onClick={() => !isDeleting && setDeletingPhoto(null)}
                    />
                    <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                    Hapus Foto Kegiatan
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    File fisik di penyimpanan privat juga akan dihapus
                                </p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5" />
                            </div>
                        </div>

                        <p className="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Apakah Anda yakin ingin menghapus foto{' '}
                            <strong className="text-slate-900">
                                {deletingPhoto.caption || `#${deletingPhoto.id}`}
                            </strong>
                            ? Tindakan ini menghapus file dari server secara permanen.
                        </p>

                        <div className="mt-6 flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeletingPhoto(null)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDeletePhoto}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Foto'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ================= MODAL KONFIRMASI HAPUS ALBUM ================= */}
            {deletingAlbum && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div
                        className="fixed inset-0"
                        onClick={() => !isDeleting && setDeletingAlbum(null)}
                    />
                    <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                    Hapus Album Kegiatan
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Seluruh foto dan file fisik di dalamnya ikut dihapus
                                </p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5" />
                            </div>
                        </div>

                        <p className="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Apakah Anda yakin ingin menghapus album{' '}
                            <strong className="text-slate-900">{deletingAlbum.title}</strong> beserta{' '}
                            <strong className="text-slate-900">
                                {deletingAlbum.activity_photos_count ??
                                    deletingAlbum.activity_photos?.length ??
                                    0}{' '}
                                foto
                            </strong>{' '}
                            di dalamnya secara permanen?
                        </p>

                        <div className="mt-6 flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeletingAlbum(null)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDeleteAlbum}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Album'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ================= LIGHTBOX PRATINJAU FOTO ================= */}
            {activeLightboxPhoto && lightboxIndex !== null && (
                <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="fixed inset-0" onClick={() => setLightboxIndex(null)} />
                    <div className="relative z-10 max-w-4xl w-full flex flex-col gap-3">
                        <div className="flex items-center justify-between text-white">
                            <div className="min-w-0">
                                <p className="text-sm font-bold truncate">
                                    {activeLightboxPhoto.caption || selectedAlbum?.title}
                                </p>
                                <p className="text-xs text-slate-300">
                                    Foto {lightboxIndex + 1} dari {selectedPhotos.length}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href={activeLightboxPhoto.download_url}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                                >
                                    <Download className="w-4 h-4" />
                                    <span>Unduh</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setLightboxIndex(null)}
                                    className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        <div className="relative bg-slate-900 rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center max-h-[78vh]">
                            <img
                                src={activeLightboxPhoto.url}
                                alt={activeLightboxPhoto.caption || selectedAlbum?.title || 'Foto'}
                                className="max-h-[78vh] w-auto object-contain"
                            />

                            {selectedPhotos.length > 1 && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLightboxIndex(
                                                (lightboxIndex - 1 + selectedPhotos.length) %
                                                    selectedPhotos.length
                                            )
                                        }
                                        className="absolute left-3 p-2.5 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white cursor-pointer"
                                    >
                                        <ArrowLeft className="w-5 h-5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLightboxIndex(
                                                (lightboxIndex + 1) % selectedPhotos.length
                                            )
                                        }
                                        className="absolute right-3 p-2.5 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white cursor-pointer"
                                    >
                                        <ArrowRight className="w-5 h-5" />
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ================= FLOATING TOAST (desain.md 8.3) ================= */}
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
