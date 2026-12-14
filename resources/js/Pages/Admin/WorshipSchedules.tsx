import { FormEventHandler, useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage, usePoll } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import Button from '@/Components/ui/Button/Button';
import Input from '@/Components/ui/Input/Input';
import InputError from '@/Components/InputError';
import {
    ALL_ROSTER_ROLES,
    ScheduleRosterItem,
    getConfirmationMeta,
    getRoleLabel,
} from '@/lib/scheduleHelpers';
import {
    AlertTriangle,
    Bell,
    BookOpen,
    Calendar,
    CalendarCheck2,
    CalendarDays,
    CheckCircle2,
    Clock,
    History,
    Home,
    MapPin,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Shuffle,
    Trash2,
    User,
    Users,
    X,
} from 'lucide-react';

export interface WorshipScheduleItem {
    id: number;
    title: string;
    category: 'ibadah_ppgt' | 'gabungan' | 'khusus';
    event_date: string;
    start_time: string;
    location: string;
    sector: string | null;
    preacher_name: string | null;
    bible_reading: string | null;
    description: string | null;
    created_by: number;
    schedule_rosters_count?: number;
    schedule_rosters?: ScheduleRosterItem[];
    creator?: {
        id: number;
        name: string;
    };
}

interface ScheduleStats {
    upcoming: number;
    past: number;
    total: number;
}

interface ScheduleFilters {
    category?: string;
    sector?: string;
    search?: string;
}

interface MemberOption {
    id: number;
    name: string;
    is_eligible_for_duty: boolean;
    duty_count: number;
    assigned_rosters_count?: number;
}

interface WorshipSchedulesProps {
    upcomingSchedules: WorshipScheduleItem[];
    pastSchedules: WorshipScheduleItem[];
    members?: MemberOption[];
    stats: ScheduleStats;
    filters?: ScheduleFilters;
}

type ViewTab = 'all' | 'upcoming' | 'past';

const CATEGORY_OPTIONS = [
    { value: 'ibadah_ppgt', label: 'Ibadah PPGT' },
    { value: 'gabungan', label: 'Ibadah Gabungan' },
    { value: 'khusus', label: 'Ibadah Khusus' },
] as const;

const SECTOR_OPTIONS = [
    'Sektor 1',
    'Sektor 2',
    'Sektor 3',
    'Semua Sektor',
    'Luar Sektor',
] as const;

const getCategoryBadge = (category: WorshipScheduleItem['category']) => {
    if (category === 'gabungan') {
        return {
            label: 'Ibadah Gabungan',
            classes: 'bg-amber-50 text-amber-800 border border-amber-200',
        };
    }
    if (category === 'khusus') {
        return {
            label: 'Ibadah Khusus',
            classes: 'bg-sky-50 text-sky-800 border border-sky-200',
        };
    }
    return {
        label: 'Ibadah PPGT',
        classes: 'bg-blue-50 text-[#3A86FF] border border-blue-200',
    };
};

const normalizeDateInput = (rawDate: string): string => {
    if (!rawDate) return '';
    return rawDate.substring(0, 10);
};

const normalizeTimeInput = (rawTime: string): string => {
    if (!rawTime) return '17:00';
    return rawTime.substring(0, 5);
};

const parseScheduleDateParts = (rawDate: string) => {
    const isoDate = normalizeDateInput(rawDate);
    const [yearStr, monthStr, dayStr] = isoDate.split('-');
    const dateObj = new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr));

    if (Number.isNaN(dateObj.getTime())) {
        return {
            day: '--',
            monthShort: '---',
            weekday: '-',
            fullDate: rawDate,
        };
    }

    return {
        day: dayStr,
        monthShort: dateObj.toLocaleDateString('id-ID', { month: 'short' }).toUpperCase(),
        weekday: dateObj.toLocaleDateString('id-ID', { weekday: 'long' }),
        fullDate: dateObj.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }),
    };
};

export default function WorshipSchedules({
    upcomingSchedules = [],
    pastSchedules = [],
    members = [],
    stats,
    filters,
}: WorshipSchedulesProps) {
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

    // Real-time polling status konfirmasi pelayan tanpa reload penuh
    usePoll(5000, {
        only: ['upcomingSchedules', 'pastSchedules', 'stats'],
    });

    const [activeTab, setActiveTab] = useState<ViewTab>('all');
    const [categoryFilter, setCategoryFilter] = useState<string>(filters?.category || 'all');
    const [sectorFilter, setSectorFilter] = useState<string>(filters?.sector || 'all');
    const [searchQuery, setSearchQuery] = useState<string>(filters?.search || '');

    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [editingSchedule, setEditingSchedule] = useState<WorshipScheduleItem | null>(null);
    const [deletingSchedule, setDeletingSchedule] = useState<WorshipScheduleItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // State Modal Atur Petugas Roster & Fair-Shuffle
    const [rosterSchedule, setRosterSchedule] = useState<WorshipScheduleItem | null>(null);
    const [rosterSlots, setRosterSlots] = useState<
        Record<
            ScheduleRosterItem['role_name'],
            { mode: 'member' | 'custom'; user_id: string; custom_name: string; is_auto_assigned: boolean }
        >
    >({
        pelayan_firman: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
        liturgis: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
        penghimpun: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
        pemusik: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
        mc: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
    });
    const [savingRosters, setSavingRosters] = useState(false);
    const [shufflingRosters, setShufflingRosters] = useState(false);
    const [shuffleWarning, setShuffleWarning] = useState<string | null>(null);
    const [rosterError, setRosterError] = useState<string | null>(null);
    const [reshufflingSlotId, setReshufflingSlotId] = useState<number | null>(null);

    const openRosterModal = (schedule: WorshipScheduleItem) => {
        const nextSlots: Record<
            ScheduleRosterItem['role_name'],
            { mode: 'member' | 'custom'; user_id: string; custom_name: string; is_auto_assigned: boolean }
        > = {
            pelayan_firman: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
            liturgis: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
            penghimpun: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
            pemusik: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
            mc: { mode: 'member', user_id: '', custom_name: '', is_auto_assigned: false },
        };

        (schedule.schedule_rosters || []).forEach((r) => {
            if (r.role_name in nextSlots) {
                nextSlots[r.role_name] = r.user_id
                    ? {
                          mode: 'member',
                          user_id: String(r.user_id),
                          custom_name: '',
                          is_auto_assigned: Boolean(r.is_auto_assigned),
                      }
                    : {
                          mode: 'custom',
                          user_id: '',
                          custom_name: r.custom_name || '',
                          is_auto_assigned: false,
                      };
            }
        });

        setShuffleWarning(null);
        setRosterError(null);
        setRosterSlots(nextSlots);
        setRosterSchedule(schedule);
    };

    const handleFairShufflePreview = async () => {
        if (!rosterSchedule) return;

        setShufflingRosters(true);
        setShuffleWarning(null);
        setRosterError(null);

        try {
            const response = await (window as any).axios.post(
                route('admin.schedules.fair-shuffle', rosterSchedule.id),
                { roles: ALL_ROSTER_ROLES },
                { headers: { Accept: 'application/json' } }
            );

            const assignments: Array<{
                role_name: ScheduleRosterItem['role_name'];
                user_id: number | null;
                user_name: string | null;
            }> = response.data?.assignments || [];
            const unfilledRoles: string[] = response.data?.unfilled_roles || [];

            setRosterSlots((prev) => {
                const updated = { ...prev };
                assignments.forEach((item) => {
                    if (item.role_name in updated) {
                        updated[item.role_name] = {
                            mode: 'member',
                            user_id: item.user_id ? String(item.user_id) : '',
                            custom_name: '',
                            is_auto_assigned: item.user_id !== null,
                        };
                    }
                });
                return updated;
            });

            if (unfilledRoles.length > 0) {
                setShuffleWarning(
                    `Sebagian peran (${unfilledRoles.map(getRoleLabel).join(', ')}) belum terisi karena jumlah anggota siap tugas (is_eligible_for_duty = true) kurang dari 5. Anda dapat mengisi manual melalui Nama Manual / Tamu.`
                );
            } else {
                showToast('Kandidat pelayan berhasil diacak adil! Tinjau lalu klik Simpan Daftar Petugas.');
            }
        } catch {
            setRosterError('Gagal menjalankan algoritma Fair-Shuffle. Silakan coba kembali.');
        } finally {
            setShufflingRosters(false);
        }
    };

    const handleReshuffleSingleSlot = (scheduleId: number, rosterId: number) => {
        setReshufflingSlotId(rosterId);
        router.patch(
            route('admin.schedules.rosters.reshuffle', {
                worshipSchedule: scheduleId,
                scheduleRoster: rosterId,
            }),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRosterSchedule(null);
                    showToast('1 slot petugas berhalangan berhasil diacak ulang tanpa mengubah petugas lain.');
                },
                onError: (err) => {
                    showToast(
                        err.reshuffle || 'Tidak ada kandidat anggota siap tugas lain yang tersedia.'
                    );
                },
                onFinish: () => setReshufflingSlotId(null),
            }
        );
    };

    const handleSaveRosters: FormEventHandler = (e) => {
        e.preventDefault();
        if (!rosterSchedule) return;

        const chosenMemberIds = ALL_ROSTER_ROLES.map((role) =>
            rosterSlots[role].mode === 'member' ? rosterSlots[role].user_id : ''
        ).filter(Boolean);
        if (new Set(chosenMemberIds).size !== chosenMemberIds.length) {
            setRosterError('Satu anggota tidak boleh dipilih pada dua peran berbeda dalam satu jadwal.');
            return;
        }

        setRosterError(null);
        setSavingRosters(true);
        const payload = ALL_ROSTER_ROLES.map((role) => {
            const slot = rosterSlots[role];
            if (slot.mode === 'member') {
                return {
                    role_name: role,
                    user_id: slot.user_id ? Number(slot.user_id) : null,
                    custom_name: null,
                    is_auto_assigned: slot.is_auto_assigned,
                };
            }
            return {
                role_name: role,
                user_id: null,
                custom_name: slot.custom_name.trim() || null,
                is_auto_assigned: false,
            };
        });

        router.put(
            route('admin.schedules.rosters.sync', rosterSchedule.id),
            { rosters: payload },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRosterSchedule(null);
                    showToast('Daftar petugas roster berhasil disimpan.');
                },
                onError: (err) => {
                    setRosterError(err.rosters || 'Gagal menyimpan daftar petugas.');
                },
                onFinish: () => setSavingRosters(false),
            }
        );
    };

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

    const {
        data,
        setData,
        post,
        put,
        processing,
        errors,
        reset,
        clearErrors,
    } = useForm<{
        title: string;
        category: 'ibadah_ppgt' | 'gabungan' | 'khusus';
        event_date: string;
        start_time: string;
        location: string;
        sector: string;
        bible_reading: string;
        preacher_name: string;
        description: string;
    }>({
        title: '',
        category: 'ibadah_ppgt',
        event_date: '',
        start_time: '17:00',
        location: '',
        sector: 'Sektor 1',
        bible_reading: '',
        preacher_name: '',
        description: '',
    });

    // Sync local filter state when props.filters updates
    useEffect(() => {
        setCategoryFilter(filters?.category || 'all');
        setSectorFilter(filters?.sector || 'all');
        setSearchQuery(filters?.search || '');
    }, [filters?.category, filters?.sector, filters?.search]);

    const applyServerFilters = (nextCategory: string, nextSector: string, nextSearch: string) => {
        const params: Record<string, string> = {};
        if (nextCategory && nextCategory !== 'all') params.category = nextCategory;
        if (nextSector && nextSector !== 'all') params.sector = nextSector;
        if (nextSearch.trim() !== '') params.search = nextSearch.trim();

        router.get(route('admin.schedules.index'), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const isFirstRender = useRef(true);
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        const timer = setTimeout(() => {
            if ((filters?.search || '') !== searchQuery) {
                applyServerFilters(categoryFilter, sectorFilter, searchQuery);
            }
        }, 350);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const openCreateModal = () => {
        setEditingSchedule(null);
        clearErrors();
        reset();
        setData({
            title: '',
            category: 'ibadah_ppgt',
            event_date: new Date().toISOString().slice(0, 10),
            start_time: '17:00',
            location: '',
            sector: 'Sektor 1',
            bible_reading: '',
            preacher_name: '',
            description: '',
        });
        setIsFormModalOpen(true);
    };

    const openEditModal = (schedule: WorshipScheduleItem) => {
        setEditingSchedule(schedule);
        clearErrors();
        setData({
            title: schedule.title || '',
            category: schedule.category || 'ibadah_ppgt',
            event_date: normalizeDateInput(schedule.event_date),
            start_time: normalizeTimeInput(schedule.start_time),
            location: schedule.location || '',
            sector: schedule.sector || 'Sektor 1',
            bible_reading: schedule.bible_reading || '',
            preacher_name: schedule.preacher_name || '',
            description: schedule.description || '',
        });
        setIsFormModalOpen(true);
    };

    const closeFormModal = () => {
        setIsFormModalOpen(false);
        setEditingSchedule(null);
        clearErrors();
    };

    const handleSubmit: FormEventHandler = (e) => {
        e.preventDefault();

        if (editingSchedule) {
            put(route('admin.schedules.update', editingSchedule.id), {
                preserveScroll: true,
                onSuccess: () => {
                    closeFormModal();
                    showToast('Jadwal ibadah berhasil diperbarui.');
                },
            });
            return;
        }

        post(route('admin.schedules.store'), {
            preserveScroll: true,
            onSuccess: () => {
                closeFormModal();
                showToast('Jadwal ibadah baru berhasil ditambahkan.');
            },
        });
    };

    const handleConfirmDelete = () => {
        if (!deletingSchedule) return;
        setIsDeleting(true);

        router.delete(route('admin.schedules.destroy', deletingSchedule.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingSchedule(null);
                showToast('Jadwal ibadah berhasil dihapus.');
            },
            onFinish: () => setIsDeleting(false),
        });
    };

    // ESC shortcut to close modals
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (isFormModalOpen) closeFormModal();
                if (deletingSchedule) setDeletingSchedule(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isFormModalOpen, deletingSchedule]);

    // Reveal-on-scroll animation (desain.md Bab 9)
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                    }
                });
            },
            { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
        );

        const elements = document.querySelectorAll('.reveal-on-scroll, .reveal-from-left');
        elements.forEach((el) => observer.observe(el));

        const timer = setTimeout(() => {
            elements.forEach((el) => {
                const rect = el.getBoundingClientRect();
                if (rect.top < window.innerHeight) {
                    el.classList.add('revealed');
                }
            });
        }, 50);

        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, [upcomingSchedules.length, pastSchedules.length, activeTab]);

    const hasActiveFilters =
        categoryFilter !== 'all' || sectorFilter !== 'all' || searchQuery.trim() !== '';

    const resetFilters = () => {
        setCategoryFilter('all');
        setSectorFilter('all');
        setSearchQuery('');
        applyServerFilters('all', 'all', '');
    };

    const nextUpcomingId = useMemo(
        () => (upcomingSchedules.length > 0 ? upcomingSchedules[0].id : null),
        [upcomingSchedules]
    );

    // TopNavBar (desain.md Bab 4.3)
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
                            Jadwal Ibadah
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
            </div>

            <div className="relative hidden sm:block w-64 lg:w-80">
                <Input
                    id="schedule-search"
                    name="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placehoder="Cari judul, lokasi, sektor, ayat..."
                    icon={<Search className="w-4 h-4 text-slate-400" />}
                    className="!py-2 !text-xs bg-white focus:!border-[#3A86FF]"
                />
            </div>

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

    const renderScheduleCard = (schedule: WorshipScheduleItem, isUpcoming: boolean) => {
        const dateParts = parseScheduleDateParts(schedule.event_date);
        const categoryMeta = getCategoryBadge(schedule.category);
        const timeFormatted = normalizeTimeInput(schedule.start_time);
        const isNearest = isUpcoming && schedule.id === nextUpcomingId;

        return (
            <article
                key={schedule.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs transition-all duration-200 hover:shadow-md ${
                    isNearest
                        ? 'border-blue-200 ring-1 ring-[#3A86FF]/15'
                        : isUpcoming
                        ? 'border-slate-200 hover:border-blue-200'
                        : 'border-slate-200 bg-slate-50/40'
                }`}
            >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Kiri: Blok Tanggal + Detail Jadwal */}
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                        {/* Date Block */}
                        <div
                            className={`w-16 rounded-xl border p-2 text-center shrink-0 ${
                                isNearest
                                    ? 'bg-[#3A86FF] text-white border-[#3A86FF] shadow-sm'
                                    : isUpcoming
                                    ? 'bg-blue-50 text-[#3A86FF] border-blue-100'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                        >
                            <span
                                className={`block text-[10px] font-bold uppercase tracking-wider ${
                                    isNearest ? 'text-blue-100' : 'text-slate-500'
                                }`}
                            >
                                {dateParts.monthShort}
                            </span>
                            <span className="block text-xl font-extrabold leading-tight mt-0.5">
                                {dateParts.day}
                            </span>
                        </div>

                        {/* Detail Konten Ibadah */}
                        <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${categoryMeta.classes}`}
                                >
                                    {categoryMeta.label}
                                </span>
                                {schedule.sector && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#3A86FF] text-white">
                                        {schedule.sector}
                                    </span>
                                )}
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#3A86FF] border border-blue-100 inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    <span>{timeFormatted} WITA</span>
                                </span>
                                {isNearest && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                        Ibadah Terdekat
                                    </span>
                                )}
                                {!isUpcoming && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Terlaksana</span>
                                    </span>
                                )}
                            </div>

                            <div>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                    {schedule.title}
                                </h3>
                                <p className="text-xs text-slate-500 font-medium mt-0.5">
                                    {dateParts.fullDate}
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1 text-xs text-slate-600">
                                <div className="flex items-start gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                                    <MapPin className="w-4 h-4 text-[#3A86FF] shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                            Lokasi / Tuan Rumah
                                        </span>
                                        <span className="font-semibold text-slate-800 break-words">
                                            {schedule.location}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-start gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                                    <BookOpen className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                            Bacaan Alkitab
                                        </span>
                                        <span className="font-semibold text-slate-800 break-words">
                                            {schedule.bible_reading || 'Belum ditentukan'}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-start gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                                    <User className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                            Pelayan Firman
                                        </span>
                                        <span className="font-semibold text-slate-800 break-words">
                                            {schedule.preacher_name || 'Menunggu konfirmasi'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {schedule.description && (
                                <p className="text-xs text-slate-600 leading-relaxed pt-1 border-t border-slate-100">
                                    {schedule.description}
                                </p>
                            )}

                            {/* Indikator Status Konfirmasi Roster Real-Time */}
                            {(() => {
                                const rosters = schedule.schedule_rosters || [];
                                const confirmedCount = rosters.filter((r) => r.confirmation_status === 'confirmed').length;
                                const pendingCount = rosters.filter((r) => r.confirmation_status === 'pending').length;
                                const declinedCount = rosters.filter((r) => r.confirmation_status === 'declined').length;
                                const unassignedRoles = isUpcoming
                                    ? ALL_ROSTER_ROLES.filter(
                                          (role) => !rosters.some((r) => r.role_name === role)
                                      )
                                    : [];

                                return (
                                    <div className="pt-3 mt-1 border-t border-slate-100 space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                                <Users className="w-3.5 h-3.5 text-[#3A86FF]" />
                                                <span>
                                                    Status Konfirmasi Petugas ({rosters.length}/{ALL_ROSTER_ROLES.length})
                                                </span>
                                            </span>
                                            {rosters.length > 0 ? (
                                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                        <span>{confirmedCount} Siap</span>
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                                        <span>{pendingCount} Menunggu</span>
                                                    </span>
                                                    {declinedCount > 0 && (
                                                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                                                            <AlertTriangle className="w-3 h-3 text-rose-600" />
                                                            <span>{declinedCount} Berhalangan</span>
                                                        </span>
                                                    )}
                                                    {unassignedRoles.length > 0 && (
                                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 inline-flex items-center gap-1">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                                            <span>{unassignedRoles.length} Kursi Kosong</span>
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                    Belum ada petugas ditetapkan
                                                </span>
                                            )}
                                        </div>

                                        {(rosters.length > 0 || unassignedRoles.length > 0) && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                                {rosters.map((roster) => {
                                                    const meta = getConfirmationMeta(roster.confirmation_status);
                                                    const personName = roster.user?.name || roster.custom_name || 'Kursi Kosong';

                                                    return (
                                                        <div
                                                            key={roster.id}
                                                            className={`rounded-xl border px-3 py-2 text-xs ${meta.cardClasses}`}
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-bold text-slate-700 truncate">
                                                                    {getRoleLabel(roster.role_name)}
                                                                </span>
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${meta.badgeClasses}`}
                                                                >
                                                                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                                                                    <span>{meta.label}</span>
                                                                </span>
                                                            </div>
                                                            <p className="font-semibold text-slate-900 truncate mt-0.5">
                                                                {personName}
                                                            </p>
                                                            {roster.confirmation_status === 'declined' && (
                                                                <div className="mt-1.5 space-y-1.5">
                                                                    {roster.notes && (
                                                                        <p className="text-[11px] text-rose-700 leading-snug">
                                                                            Alasan: {roster.notes}
                                                                        </p>
                                                                    )}
                                                                    {isUpcoming && (
                                                                        <button
                                                                            type="button"
                                                                            disabled={reshufflingSlotId === roster.id}
                                                                            onClick={() =>
                                                                                handleReshuffleSingleSlot(schedule.id, roster.id)
                                                                            }
                                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[10px] font-bold transition-colors cursor-pointer"
                                                                        >
                                                                            <Shuffle className="w-3 h-3" />
                                                                            <span>
                                                                                {reshufflingSlotId === roster.id
                                                                                    ? 'Mengacak...'
                                                                                    : 'Acak Ulang 1 Slot'}
                                                                            </span>
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                                {rosters.length > 0 &&
                                                    unassignedRoles.map((emptyRole) => (
                                                        <div
                                                            key={`empty-${emptyRole}`}
                                                            className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2 text-xs flex flex-col justify-between"
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-bold text-slate-600 truncate">
                                                                    {getRoleLabel(emptyRole)}
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                                                                    Kursi Kosong
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-400 italic mt-0.5">
                                                                Belum ada petugas ditugaskan
                                                            </p>
                                                        </div>
                                                    ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>
                    </div>

                    {/* Kanan: Aksi Atur Petugas, Edit & Hapus */}
                    <div className="flex sm:flex-row md:flex-col items-center md:items-end justify-end gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                        <button
                            type="button"
                            onClick={() => openRosterModal(schedule)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3A86FF] hover:bg-[#1d74f5] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                        >
                            <Users className="w-3.5 h-3.5" />
                            <span>Atur Petugas</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => openEditModal(schedule)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-[#3A86FF] text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setDeletingSchedule(schedule)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                        </button>
                    </div>
                </div>
            </article>
        );
    };

    return (
        <AdminLayout activeMenu="jadwal" header={TopNavBar}>
            <Head title="Jadwal Ibadah Mingguan - PPGT Jemaat Batakan" />

            <style>{`
                .reveal-on-scroll {
                    opacity: 0;
                    transform: translateY(20px);
                    transition: opacity 0.5s ease-out, transform 0.5s ease-out;
                }
                .reveal-on-scroll.revealed {
                    opacity: 1;
                    transform: translateY(0);
                }
                .reveal-from-left {
                    opacity: 0;
                    transform: translateY(16px);
                    transition: opacity 0.5s ease-out, transform 0.5s ease-out;
                }
                .reveal-from-left.revealed {
                    opacity: 1;
                    transform: translateY(0);
                }
                @media (prefers-reduced-motion: reduce) {
                    .reveal-on-scroll, .reveal-from-left {
                        opacity: 1 !important;
                        transform: none !important;
                        transition: none !important;
                    }
                }
            `}</style>

            <div className="space-y-6 max-w-7xl mx-auto pb-8">
                {/* 1. HEADER HALAMAN & TOMBOL TAMBAH */}
                <section className="reveal-from-left bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                            <CalendarDays className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Jadwal Ibadah Mingguan
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                Kelola jadwal ibadah pemuda PPGT Jemaat Batakan, lokasi tuan rumah, sektor, dan bacaan Alkitab.
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                                <span className="px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-[#3A86FF] border border-blue-100">
                                    {stats.upcoming} Ibadah Mendatang
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {stats.past} Sudah Terlaksana
                                </span>
                                <span className="text-slate-400 font-medium">
                                    Total {stats.total} jadwal tercatat
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="shrink-0">
                        <Button
                            type="button"
                            color="primer"
                            onClick={openCreateModal}
                            className="w-full sm:w-auto"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Jadwal Ibadah</span>
                        </Button>
                    </div>
                </section>

                {/* Mobile Search */}
                <div className="sm:hidden bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                    <Input
                        id="schedule-search-mobile"
                        name="search_mobile"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placehoder="Cari judul, lokasi, sektor, ayat..."
                        icon={<Search className="w-4 h-4 text-slate-400" />}
                        className="!py-2 !text-xs"
                    />
                </div>

                {/* 2. TAB TAMPILAN & FILTER */}
                <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* View Tabs */}
                    <div
                        className="inline-flex flex-wrap items-center gap-1.5 bg-[#f8f9ff] p-1 rounded-xl border border-slate-200/80"
                        role="tablist"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'all'}
                            onClick={() => setActiveTab('all')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                activeTab === 'all'
                                    ? 'bg-white text-[#3A86FF] font-bold shadow-xs border border-slate-200'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Semua ({upcomingSchedules.length + pastSchedules.length})
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'upcoming'}
                            onClick={() => setActiveTab('upcoming')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                activeTab === 'upcoming'
                                    ? 'bg-white text-[#3A86FF] font-bold shadow-xs border border-slate-200'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <CalendarCheck2 className="w-3.5 h-3.5" />
                            <span>Mendatang ({upcomingSchedules.length})</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'past'}
                            onClick={() => setActiveTab('past')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                activeTab === 'past'
                                    ? 'bg-white text-emerald-700 font-bold shadow-xs border border-slate-200'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <History className="w-3.5 h-3.5" />
                            <span>Riwayat Terlaksana ({pastSchedules.length})</span>
                        </button>
                    </div>

                    {/* Category & Sector Filters */}
                    <div className="flex flex-wrap items-center gap-2.5">
                        <select
                            aria-label="Filter kategori ibadah"
                            value={categoryFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setCategoryFilter(val);
                                applyServerFilters(val, sectorFilter, searchQuery);
                            }}
                            className="py-2 pl-3 pr-8 rounded-xl border border-slate-200 bg-[#f8f9ff] text-xs font-semibold text-slate-700 focus:border-[#3A86FF] focus:ring-2 focus:ring-[#3A86FF]/20 outline-none cursor-pointer"
                        >
                            <option value="all">Semua Kategori</option>
                            {CATEGORY_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter sektor"
                            value={sectorFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setSectorFilter(val);
                                applyServerFilters(categoryFilter, val, searchQuery);
                            }}
                            className="py-2 pl-3 pr-8 rounded-xl border border-slate-200 bg-[#f8f9ff] text-xs font-semibold text-slate-700 focus:border-[#3A86FF] focus:ring-2 focus:ring-[#3A86FF]/20 outline-none cursor-pointer"
                        >
                            <option value="all">Semua Sektor</option>
                            {SECTOR_OPTIONS.map((sec) => (
                                <option key={sec} value={sec}>
                                    {sec}
                                </option>
                            ))}
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </section>

                {/* 3. DAFTAR JADWAL IBADAH MENDATANG (UPCOMING) */}
                {(activeTab === 'all' || activeTab === 'upcoming') && (
                    <section className="space-y-3.5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                    <Calendar className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                        Jadwal Ibadah Mendatang
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Diurutkan dari jadwal terdekat yang akan dilaksanakan
                                    </p>
                                </div>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#3A86FF] border border-blue-100">
                                {upcomingSchedules.length} Jadwal
                            </span>
                        </div>

                        {upcomingSchedules.length > 0 ? (
                            <div className="space-y-3">
                                {upcomingSchedules.map((schedule) =>
                                    renderScheduleCard(schedule, true)
                                )}
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                                <CalendarDays className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                <p className="text-sm font-bold text-slate-800">
                                    {hasActiveFilters
                                        ? 'Tidak ada jadwal mendatang yang sesuai filter'
                                        : 'Belum ada jadwal ibadah mendatang'}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    {hasActiveFilters
                                        ? 'Coba ubah kategori, sektor, atau kata kunci pencarian.'
                                        : 'Klik tombol "Tambah Jadwal Ibadah" untuk menjadwalkan ibadah berikutnya.'}
                                </p>
                            </div>
                        )}
                    </section>
                )}

                {/* 4. RIWAYAT IBADAH YANG SUDAH TERLAKSANA */}
                {(activeTab === 'all' || activeTab === 'past') && (
                    <section className="space-y-3.5 pt-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                    <History className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                        Riwayat Ibadah Terlaksana
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Arsip ibadah pemuda yang telah berlangsung sebelumnya
                                    </p>
                                </div>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {pastSchedules.length} Arsip
                            </span>
                        </div>

                        {pastSchedules.length > 0 ? (
                            <div className="space-y-3">
                                {pastSchedules.map((schedule) =>
                                    renderScheduleCard(schedule, false)
                                )}
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                                <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                <p className="text-sm font-bold text-slate-800">
                                    {hasActiveFilters
                                        ? 'Tidak ada riwayat ibadah yang sesuai filter'
                                        : 'Belum ada riwayat ibadah yang terlaksana'}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    Jadwal yang tanggal dan waktunya telah lewat otomatis masuk ke daftar riwayat ini.
                                </p>
                            </div>
                        )}
                    </section>
                )}
            </div>

            {/* ================= MODAL TAMBAH / EDIT JADWAL IBADAH ================= */}
            {isFormModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <div
                        className="fixed inset-0"
                        onClick={closeFormModal}
                    />
                    <div className="relative z-10 bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                    <CalendarDays className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                        {editingSchedule
                                            ? 'Edit Jadwal Ibadah'
                                            : 'Tambah Jadwal Ibadah Baru'}
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Lengkapi informasi jadwal ibadah PPGT Jemaat Batakan
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closeFormModal}
                                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Judul Ibadah */}
                                <div className="sm:col-span-2">
                                    <Input
                                        id="schedule-title"
                                        name="title"
                                        label="Judul Ibadah"
                                        required
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        placehoder="Contoh: Ibadah Rutin Pemuda PPGT Sektor I"
                                        error={errors.title}
                                    />
                                </div>

                                {/* Kategori Ibadah */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="schedule-category"
                                        className="text-xs font-bold uppercase tracking-wider text-slate-700"
                                    >
                                        Kategori Ibadah <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        id="schedule-category"
                                        name="category"
                                        value={data.category}
                                        onChange={(e) =>
                                            setData(
                                                'category',
                                                e.target.value as 'ibadah_ppgt' | 'gabungan' | 'khusus'
                                            )
                                        }
                                        className="w-full py-3 px-4 border border-[#3A86FF] bg-white text-sm text-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-[#3A86FF]/25 focus:border-[#3A86FF] transition-all duration-200"
                                    >
                                        {CATEGORY_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                    <InputError message={errors.category} />
                                </div>

                                {/* Sektor */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="schedule-sector"
                                        className="text-xs font-bold uppercase tracking-wider text-slate-700"
                                    >
                                        Sektor <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        id="schedule-sector"
                                        name="sector"
                                        value={data.sector}
                                        onChange={(e) => setData('sector', e.target.value)}
                                        className="w-full py-3 px-4 border border-[#3A86FF] bg-white text-sm text-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-[#3A86FF]/25 focus:border-[#3A86FF] transition-all duration-200"
                                    >
                                        {SECTOR_OPTIONS.map((sec) => (
                                            <option key={sec} value={sec}>
                                                {sec}
                                            </option>
                                        ))}
                                    </select>
                                    <InputError message={errors.sector} />
                                </div>

                                {/* Tanggal Ibadah */}
                                <div>
                                    <Input
                                        id="schedule-date"
                                        name="event_date"
                                        label="Tanggal Ibadah"
                                        type="date"
                                        required
                                        value={data.event_date}
                                        onChange={(e) => setData('event_date', e.target.value)}
                                        error={errors.event_date}
                                    />
                                </div>

                                {/* Waktu Mulai (WITA) */}
                                <div>
                                    <Input
                                        id="schedule-time"
                                        name="start_time"
                                        label="Waktu Mulai (WITA)"
                                        type="time"
                                        required
                                        value={data.start_time}
                                        onChange={(e) => setData('start_time', e.target.value)}
                                        error={errors.start_time}
                                    />
                                </div>

                                {/* Lokasi / Tuan Rumah */}
                                <div className="sm:col-span-2">
                                    <Input
                                        id="schedule-location"
                                        name="location"
                                        label="Lokasi / Tuan Rumah"
                                        required
                                        icon={<MapPin className="w-4 h-4 text-slate-400" />}
                                        value={data.location}
                                        onChange={(e) => setData('location', e.target.value)}
                                        placehoder="Contoh: Kel. Bpk. Markus Salempang / Gedung Gereja Batakan"
                                        error={errors.location}
                                    />
                                </div>

                                {/* Bacaan Alkitab */}
                                <div>
                                    <Input
                                        id="schedule-bible"
                                        name="bible_reading"
                                        label="Bacaan Alkitab"
                                        required
                                        icon={<BookOpen className="w-4 h-4 text-slate-400" />}
                                        value={data.bible_reading}
                                        onChange={(e) => setData('bible_reading', e.target.value)}
                                        placehoder="Contoh: 1 Korintus 3:11"
                                        error={errors.bible_reading}
                                    />
                                </div>

                                {/* Pelayan Firman / Pengkhotbah */}
                                <div>
                                    <Input
                                        id="schedule-preacher"
                                        name="preacher_name"
                                        label="Pelayan Firman / Pengkhotbah"
                                        icon={<User className="w-4 h-4 text-slate-400" />}
                                        value={data.preacher_name}
                                        onChange={(e) => setData('preacher_name', e.target.value)}
                                        placehoder="Opsional (misal: Pdt. Y. Salu)"
                                        error={errors.preacher_name}
                                    />
                                </div>

                                {/* Catatan Tambahan */}
                                <div className="sm:col-span-2 flex flex-col gap-1.5">
                                    <label
                                        htmlFor="schedule-description"
                                        className="text-xs font-bold uppercase tracking-wider text-slate-700"
                                    >
                                        Catatan / Tema Ibadah (Opsional)
                                    </label>
                                    <textarea
                                        id="schedule-description"
                                        name="description"
                                        rows={2}
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        placeholder="Catatan perlengkapan, dresscode, atau tema ibadah..."
                                        className="w-full py-2.5 px-4 border border-slate-200 bg-white text-sm text-slate-800 placeholder-slate-400 rounded-xl outline-none focus:ring-2 focus:ring-[#3A86FF]/25 focus:border-[#3A86FF] transition-all duration-200"
                                    />
                                    <InputError message={errors.description} />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                                <div className="w-auto">
                                    <Button
                                        type="button"
                                        color="sekunder"
                                        onClick={closeFormModal}
                                        disabled={processing}
                                        className="!py-2.5 !px-4 !text-xs"
                                    >
                                        Batal
                                    </Button>
                                </div>
                                <div className="w-auto">
                                    <Button
                                        type="submit"
                                        color="primer"
                                        disabled={processing}
                                        className="!py-2.5 !px-5 !text-xs"
                                    >
                                        {processing && <RefreshCw className="w-4 h-4 animate-spin" />}
                                        <span>
                                            {processing
                                                ? 'Menyimpan...'
                                                : editingSchedule
                                                ? 'Simpan Perubahan'
                                                : 'Simpan Jadwal'}
                                        </span>
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ================= MODAL ATUR PETUGAS ROSTER ================= */}
            {rosterSchedule && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <div
                        className="fixed inset-0"
                        onClick={() => !savingRosters && setRosterSchedule(null)}
                    />
                    <div className="relative z-10 bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                    <Users className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                        Atur Petugas Roster Ibadah
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        {rosterSchedule.title} • {parseScheduleDateParts(rosterSchedule.event_date).fullDate}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={savingRosters}
                                onClick={() => setRosterSchedule(null)}
                                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveRosters} className="mt-5 space-y-3.5">
                            {/* Toolbar Fair-Shuffle */}
                            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-xs text-slate-700">
                                    <p className="font-bold text-[#3A86FF]">
                                        Algoritma Acak Pelayan Adil (Fair-Shuffle)
                                    </p>
                                    <p className="text-[11px] text-slate-600 mt-0.5">
                                        Memilih anggota siap tugas dengan frekuensi tugas tersedikit tanpa duplikasi peran.
                                    </p>
                                </div>
                                <div className="w-full sm:w-auto shrink-0">
                                    <Button
                                        type="button"
                                        color="primer"
                                        disabled={shufflingRosters || savingRosters}
                                        onClick={handleFairShufflePreview}
                                        className="!py-2 !px-3.5 !text-xs w-full sm:w-auto whitespace-nowrap"
                                    >
                                        {shufflingRosters ? (
                                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Shuffle className="w-3.5 h-3.5" />
                                        )}
                                        <span>
                                            {shufflingRosters ? 'Mengacak...' : 'Acak Pelayan Otomatis'}
                                        </span>
                                    </Button>
                                </div>
                            </div>

                            {shuffleWarning && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                                    {shuffleWarning}
                                </div>
                            )}

                            {rosterError && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                                    {rosterError}
                                </div>
                            )}

                            {ALL_ROSTER_ROLES.map((role) => {
                                const slot = rosterSlots[role];
                                const existingRoster = (rosterSchedule.schedule_rosters || []).find(
                                    (r) => r.role_name === role
                                );
                                const selectedElsewhere = new Set(
                                    ALL_ROSTER_ROLES.filter((r) => r !== role)
                                        .map((r) =>
                                            rosterSlots[r].mode === 'member'
                                                ? rosterSlots[r].user_id
                                                : ''
                                        )
                                        .filter(Boolean)
                                );

                                return (
                                    <div
                                        key={role}
                                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                                    {getRoleLabel(role)}
                                                </label>
                                                {slot.is_auto_assigned && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#3A86FF] border border-blue-200">
                                                        Fair-Shuffle
                                                    </span>
                                                )}
                                                {existingRoster?.confirmation_status === 'declined' && (
                                                    <button
                                                        type="button"
                                                        disabled={reshufflingSlotId === existingRoster.id}
                                                        onClick={() =>
                                                            handleReshuffleSingleSlot(
                                                                rosterSchedule.id,
                                                                existingRoster.id
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                                                    >
                                                        <Shuffle className="w-3 h-3" />
                                                        <span>Acak Ulang 1 Slot</span>
                                                    </button>
                                                )}
                                            </div>
                                            <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-[11px] font-semibold">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setRosterSlots((prev) => ({
                                                            ...prev,
                                                            [role]: {
                                                                ...prev[role],
                                                                mode: 'member',
                                                                is_auto_assigned: false,
                                                            },
                                                        }))
                                                    }
                                                    className={`px-2 py-0.5 rounded-md cursor-pointer ${
                                                        slot.mode === 'member'
                                                            ? 'bg-[#3A86FF] text-white'
                                                            : 'text-slate-600'
                                                    }`}
                                                >
                                                    Anggota PPGT
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setRosterSlots((prev) => ({
                                                            ...prev,
                                                            [role]: {
                                                                ...prev[role],
                                                                mode: 'custom',
                                                                is_auto_assigned: false,
                                                            },
                                                        }))
                                                    }
                                                    className={`px-2 py-0.5 rounded-md cursor-pointer ${
                                                        slot.mode === 'custom'
                                                            ? 'bg-[#3A86FF] text-white'
                                                            : 'text-slate-600'
                                                    }`}
                                                >
                                                    Nama Manual / Tamu
                                                </button>
                                            </div>
                                        </div>

                                        {slot.mode === 'member' ? (
                                            <select
                                                value={slot.user_id}
                                                onChange={(e) => {
                                                    setRosterError(null);
                                                    setRosterSlots((prev) => ({
                                                        ...prev,
                                                        [role]: {
                                                            ...prev[role],
                                                            user_id: e.target.value,
                                                            is_auto_assigned: false,
                                                        },
                                                    }));
                                                }}
                                                className="w-full py-2.5 px-3 border border-[#3A86FF] bg-white text-xs sm:text-sm text-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-[#3A86FF]/25"
                                            >
                                                <option value="">-- Belum Ditugaskan (Kosong) --</option>
                                                {members.map((m) => {
                                                    const isTakenElsewhere = selectedElsewhere.has(
                                                        String(m.id)
                                                    );
                                                    return (
                                                        <option
                                                            key={m.id}
                                                            value={m.id}
                                                            disabled={isTakenElsewhere}
                                                        >
                                                            {m.name}{' '}
                                                            {m.is_eligible_for_duty
                                                                ? '• Siap Tugas'
                                                                : '• Non-Aktif'}{' '}
                                                            ({m.assigned_rosters_count ?? m.duty_count}x)
                                                            {isTakenElsewhere
                                                                ? ' [Sudah dipilih di peran lain]'
                                                                : ''}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                        ) : (
                                            <input
                                                type="text"
                                                value={slot.custom_name}
                                                onChange={(e) =>
                                                    setRosterSlots((prev) => ({
                                                        ...prev,
                                                        [role]: {
                                                            ...prev[role],
                                                            custom_name: e.target.value,
                                                            is_auto_assigned: false,
                                                        },
                                                    }))
                                                }
                                                placeholder="Ketik nama pelayan luar / Majelis / Pendeta tamu..."
                                                className="w-full py-2.5 px-3 border border-[#3A86FF] bg-white text-xs sm:text-sm text-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-[#3A86FF]/25"
                                            />
                                        )}
                                    </div>
                                );
                            })}

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                                <div className="w-auto">
                                    <Button
                                        type="button"
                                        color="sekunder"
                                        disabled={savingRosters}
                                        onClick={() => setRosterSchedule(null)}
                                        className="!py-2.5 !px-4 !text-xs"
                                    >
                                        Batal
                                    </Button>
                                </div>
                                <div className="w-auto">
                                    <Button
                                        type="submit"
                                        color="primer"
                                        disabled={savingRosters}
                                        className="!py-2.5 !px-5 !text-xs"
                                    >
                                        {savingRosters && <RefreshCw className="w-4 h-4 animate-spin" />}
                                        <span>{savingRosters ? 'Menyimpan...' : 'Simpan Daftar Petugas'}</span>
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ================= MODAL KONFIRMASI HAPUS JADWAL ================= */}
            {deletingSchedule && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div
                        className="fixed inset-0"
                        onClick={() => !isDeleting && setDeletingSchedule(null)}
                    />
                    <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                    Hapus Jadwal Ibadah
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Tindakan ini tidak dapat dibatalkan
                                </p>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                <Trash2 className="w-5 h-5" />
                            </div>
                        </div>

                        <p className="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Apakah Anda yakin ingin menghapus jadwal{' '}
                            <strong className="text-slate-900">{deletingSchedule.title}</strong> pada{' '}
                            <strong className="text-slate-900">
                                {parseScheduleDateParts(deletingSchedule.event_date).fullDate}
                            </strong>
                            ?
                            {(deletingSchedule.schedule_rosters_count ?? 0) > 0 && (
                                <span className="block mt-2 text-rose-600 font-semibold">
                                    Catatan: {deletingSchedule.schedule_rosters_count} data roster pada jadwal ini juga akan ikut terhapus.
                                </span>
                            )}
                        </p>

                        <div className="mt-6 flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeletingSchedule(null)}
                                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDelete}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Jadwal'}
                            </button>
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
