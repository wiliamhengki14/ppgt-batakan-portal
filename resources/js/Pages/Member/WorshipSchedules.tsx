import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MemberLayout from '@/Layouts/MemberLayout';
import Input from '@/Components/ui/Input/Input';
import DeclineDutyModal from '@/Components/DeclineDutyModal';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { IUser } from '@/types/user';
import {
    ScheduleRosterItem,
    WorshipScheduleRecord,
    formatTimeShort,
    getCategoryMeta,
    getConfirmationMeta,
    getCountdownLabel,
    getRoleLabel,
    parseScheduleDate,
} from '@/lib/scheduleHelpers';
import {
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
    Search,
    User,
    Users,
    XCircle,
} from 'lucide-react';

interface ScheduleFilters {
    category?: string;
    sector?: string;
    search?: string;
}

interface MemberWorshipSchedulesProps {
    upcomingSchedules: WorshipScheduleRecord[];
    pastSchedules: WorshipScheduleRecord[];
    filters?: ScheduleFilters;
}

type ViewTab = 'upcoming' | 'past' | 'all';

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

export default function MemberWorshipSchedules({
    upcomingSchedules = [],
    pastSchedules = [],
    filters,
}: MemberWorshipSchedulesProps) {
    const { auth } = usePage().props as unknown as {
        auth: { user: IUser };
    };
    const currentUser = auth?.user;

    const [activeTab, setActiveTab] = useState<ViewTab>('upcoming');
    const [categoryFilter, setCategoryFilter] = useState<string>(filters?.category || 'all');
    const [sectorFilter, setSectorFilter] = useState<string>(filters?.sector || 'all');
    const [searchQuery, setSearchQuery] = useState<string>(filters?.search || '');

    const [confirmingId, setConfirmingId] = useState<number | null>(null);
    const [declineTarget, setDeclineTarget] = useState<ScheduleRosterItem | null>(null);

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

        router.get(route('member.schedules.index'), params, {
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

    const handleConfirmRoster = (roster: ScheduleRosterItem) => {
        setConfirmingId(roster.id);
        router.patch(
            route('member.roster.confirm', roster.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    showToast('Konfirmasi Siap Hadir berhasil disimpan!');
                },
                onFinish: () => setConfirmingId(null),
            }
        );
    };

    const myUpcomingDuties = useMemo(() => {
        if (!currentUser?.id) return [];
        const duties: ScheduleRosterItem[] = [];
        upcomingSchedules.forEach((schedule) => {
            (schedule.schedule_rosters || []).forEach((roster) => {
                if (roster.user_id === currentUser.id) {
                    duties.push({
                        ...roster,
                        worship_schedule: schedule,
                    });
                }
            });
        });
        return duties;
    }, [upcomingSchedules, currentUser?.id]);

    const myUpcomingCount = myUpcomingDuties.length;

    const nextUpcomingId = upcomingSchedules.length > 0 ? upcomingSchedules[0].id : null;
    const hasActiveFilters =
        categoryFilter !== 'all' || sectorFilter !== 'all' || searchQuery.trim() !== '';

    const resetFilters = () => {
        setCategoryFilter('all');
        setSectorFilter('all');
        setSearchQuery('');
        applyServerFilters('all', 'all', '');
    };

    useScrollReveal([
        activeTab,
        categoryFilter,
        sectorFilter,
        searchQuery,
        upcomingSchedules.length,
        pastSchedules.length,
    ]);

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
                            Jadwal Ibadah &amp; Roster
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
            </div>

            <div className="relative hidden sm:block w-64 lg:w-80">
                <Input
                    id="member-schedule-search"
                    name="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placehoder="Cari jadwal, lokasi, sektor, bacaan..."
                    icon={<Search className="w-4 h-4 text-slate-400" />}
                    className="!py-2 !text-xs bg-white focus:!border-[#3A86FF]"
                />
            </div>

            <div className="flex items-center gap-3">
                <Link
                    href={route('dashboard')}
                    aria-label="Notifikasi Tugas"
                    className="relative p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                    <Bell className="w-5 h-5" />
                    {myUpcomingCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
                    )}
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
                        <p className="text-[11px] text-slate-500 font-medium">Anggota PPGT</p>
                    </div>
                </div>
            </div>
        </header>
    );

    const renderScheduleCard = (
        schedule: WorshipScheduleRecord,
        isUpcoming: boolean,
        index = 0,
    ) => {
        const dateMeta = parseScheduleDate(schedule.event_date);
        const categoryMeta = getCategoryMeta(schedule.category);
        const timeFormatted = formatTimeShort(schedule.start_time);
        const isNearest = isUpcoming && schedule.id === nextUpcomingId;
        const rosters = schedule.schedule_rosters || [];
        const delayClasses = ['reveal-delay-100', 'reveal-delay-200', 'reveal-delay-300'];
        const delayClass = delayClasses[index % delayClasses.length];

        return (
            <article
                key={schedule.id}
                className={`reveal-on-scroll ${delayClass} bg-white rounded-2xl border p-5 sm:p-6 shadow-xs transition-all duration-200 ${
                    isNearest
                        ? 'border-blue-200 ring-1 ring-[#3A86FF]/15'
                        : 'border-slate-200 hover:border-blue-200'
                }`}
            >
                {/* Header Jadwal */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex items-start gap-4">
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
                                {dateMeta.monthShort}
                            </span>
                            <span className="block text-xl font-extrabold leading-tight mt-0.5">
                                {dateMeta.day}
                            </span>
                        </div>

                        <div className="space-y-1.5">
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
                                {isUpcoming ? (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                        {getCountdownLabel(schedule.event_date)}
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        Terlaksana
                                    </span>
                                )}
                            </div>

                            <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                {schedule.title}
                            </h3>
                            <p className="text-xs text-slate-500 font-medium">
                                {dateMeta.fullDate}
                            </p>
                        </div>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1 sm:text-right shrink-0">
                        <div className="inline-flex sm:flex items-center sm:justify-end gap-1.5 font-semibold text-slate-800">
                            <MapPin className="w-3.5 h-3.5 text-[#3A86FF] shrink-0" />
                            <span>{schedule.location}</span>
                        </div>
                        {schedule.bible_reading && (
                            <div className="flex items-center sm:justify-end gap-1.5 text-slate-600">
                                <BookOpen className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>{schedule.bible_reading}</span>
                            </div>
                        )}
                        {schedule.preacher_name && (
                            <div className="flex items-center sm:justify-end gap-1.5 text-slate-500">
                                <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>PF: {schedule.preacher_name}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Daftar Lengkap Petugas Mingguan & Badge Status Konfirmasi */}
                <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-[#3A86FF]" />
                            <span>Daftar Petugas Ibadah ({rosters.length})</span>
                        </h4>
                    </div>

                    {rosters.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {rosters.map((roster) => {
                                const isMine = roster.user_id === currentUser?.id;
                                const confirmMeta = getConfirmationMeta(roster.confirmation_status);
                                const personName =
                                    roster.user?.name || roster.custom_name || 'Belum ditentukan';
                                const isConfirmed = roster.confirmation_status === 'confirmed';
                                const isDeclined = roster.confirmation_status === 'declined';

                                const rosterWithSchedule: ScheduleRosterItem = {
                                    ...roster,
                                    worship_schedule: schedule,
                                };

                                return (
                                    <div
                                        key={roster.id}
                                        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                                            isMine
                                                ? 'bg-blue-50 border-blue-200'
                                                : 'bg-slate-50/70 border-slate-200'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <span
                                                    className={`text-[11px] font-bold uppercase tracking-wider block ${
                                                        isMine ? 'text-[#3A86FF]' : 'text-slate-500'
                                                    }`}
                                                >
                                                    {getRoleLabel(roster.role_name)}
                                                    {isMine ? ' • Tugas Anda' : ''}
                                                </span>
                                                <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                                                    {personName}
                                                </p>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${confirmMeta.badgeClasses}`}
                                            >
                                                <span
                                                    className={`w-1.5 h-1.5 rounded-full ${confirmMeta.dotClass}`}
                                                />
                                                <span>{confirmMeta.label}</span>
                                            </span>
                                        </div>

                                        {isDeclined && roster.notes && (
                                            <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 leading-snug">
                                                Catatan: {roster.notes}
                                            </p>
                                        )}

                                        {isMine && isUpcoming && (
                                            <div className="flex items-center gap-2 pt-1 border-t border-blue-200/70">
                                                <button
                                                    type="button"
                                                    disabled={confirmingId === roster.id || isConfirmed}
                                                    onClick={() => handleConfirmRoster(roster)}
                                                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                                        isConfirmed
                                                            ? 'bg-emerald-600 text-white opacity-90 cursor-default'
                                                            : 'bg-[#3A86FF] hover:bg-[#1d74f5] text-white'
                                                    }`}
                                                >
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                    <span>
                                                        {confirmingId === roster.id
                                                            ? 'Menyimpan...'
                                                            : isConfirmed
                                                            ? 'Terkonfirmasi'
                                                            : 'Siap Hadir'}
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeclineTarget(rosterWithSchedule)
                                                    }
                                                    className="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                                >
                                                    <XCircle className="w-3.5 h-3.5" />
                                                    <span>Berhalangan</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                            Daftar petugas mingguan untuk ibadah ini belum ditetapkan oleh pengurus.
                        </div>
                    )}
                </div>
            </article>
        );
    };

    return (
        <MemberLayout activeMenu="jadwal" header={TopNavBar}>
            <Head title="Jadwal Ibadah & Roster - PPGT Jemaat Batakan" />

            <div className="space-y-6 pb-10 max-w-7xl mx-auto">
                {/* Header Ringkas */}
                <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                            <CalendarDays className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Jadwal Ibadah &amp; Roster Pelayan
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                Pantau jadwal ibadah PPGT Jemaat Batakan, daftar lengkap petugas, serta konfirmasikan kesiapan hadir Anda.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                        <span className="px-3 py-1 rounded-full font-bold bg-blue-50 text-[#3A86FF] border border-blue-100">
                            {upcomingSchedules.length} Ibadah Mendatang
                        </span>
                        {myUpcomingCount > 0 && (
                            <span className="px-3 py-1 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                {myUpcomingCount} Tugas Anda
                            </span>
                        )}
                    </div>
                </section>

                {/* Tugas Pelayanan Anda (Quick Confirmation) */}
                {myUpcomingDuties.length > 0 && (
                    <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-blue-200 shadow-xs p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                Konfirmasi Kehadiran Tugas Anda
                            </h3>
                            <span className="text-xs font-semibold text-[#3A86FF]">
                                {myUpcomingDuties.length} Jadwal Mendatang
                            </span>
                        </div>
                        <div className="space-y-2.5">
                            {myUpcomingDuties.map((duty) => {
                                const schedule = duty.worship_schedule;
                                const dateMeta = parseScheduleDate(schedule?.event_date);
                                const confirmMeta = getConfirmationMeta(duty.confirmation_status);
                                const isConfirmed = duty.confirmation_status === 'confirmed';
                                const isDeclined = duty.confirmation_status === 'declined';

                                return (
                                    <div
                                        key={duty.id}
                                        className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#3A86FF] text-white">
                                                    {getRoleLabel(duty.role_name)}
                                                </span>
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${confirmMeta.badgeClasses}`}
                                                >
                                                    <span className={`w-1.5 h-1.5 rounded-full ${confirmMeta.dotClass}`} />
                                                    <span>{confirmMeta.label}</span>
                                                </span>
                                            </div>
                                            <p className="text-sm font-bold text-slate-900">
                                                {schedule?.title}
                                            </p>
                                            <p className="text-xs text-slate-600">
                                                {dateMeta.fullDate} • {formatTimeShort(schedule?.start_time)} WITA •{' '}
                                                {schedule?.location}
                                            </p>
                                            {isDeclined && duty.notes && (
                                                <p className="text-xs text-rose-700">
                                                    Alasan berhalangan: <strong>{duty.notes}</strong>
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                disabled={confirmingId === duty.id || isConfirmed}
                                                onClick={() => handleConfirmRoster(duty)}
                                                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                                    isConfirmed
                                                        ? 'bg-emerald-600 text-white opacity-90 cursor-default'
                                                        : 'bg-[#3A86FF] hover:bg-[#1d74f5] text-white'
                                                }`}
                                            >
                                                <CheckCircle2 className="w-4 h-4" />
                                                <span>
                                                    {confirmingId === duty.id
                                                        ? 'Menyimpan...'
                                                        : isConfirmed
                                                        ? 'Sudah Siap Hadir'
                                                        : 'Siap Hadir'}
                                                </span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeclineTarget(duty)}
                                                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                            >
                                                <XCircle className="w-4 h-4" />
                                                <span>{isDeclined ? 'Ubah Alasan' : 'Berhalangan'}</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Mobile Search */}
                <div className="reveal-on-scroll reveal-delay-100 sm:hidden bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                    <Input
                        id="member-schedule-search-mobile"
                        name="search_mobile"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placehoder="Cari jadwal, lokasi, sektor, bacaan..."
                        icon={<Search className="w-4 h-4 text-slate-400" />}
                        className="!py-2 !text-xs"
                    />
                </div>

                {/* Tab & Filter */}
                <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div
                        className="inline-flex flex-wrap items-center gap-1.5 bg-[#f8f9ff] p-1 rounded-xl border border-slate-200/80"
                        role="tablist"
                    >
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
                    </div>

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

                {/* Upcoming Section */}
                {(activeTab === 'upcoming' || activeTab === 'all') && (
                    <section className="space-y-3.5">
                        <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-[#3A86FF]" />
                            <h3 className="text-base font-bold text-slate-900">
                                Jadwal Ibadah Mendatang
                            </h3>
                        </div>

                        {upcomingSchedules.length > 0 ? (
                            <div className="space-y-4">
                                {upcomingSchedules.map((schedule, index) =>
                                    renderScheduleCard(schedule, true, index)
                                )}
                            </div>
                        ) : (
                            <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 p-8 text-center">
                                <CalendarDays className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                <p className="text-sm font-bold text-slate-800">
                                    Belum ada jadwal ibadah mendatang
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    {hasActiveFilters
                                        ? 'Coba ubah filter atau kata kunci pencarian.'
                                        : 'Jadwal ibadah baru akan muncul di sini setelah dipublikasikan pengurus.'}
                                </p>
                            </div>
                        )}
                    </section>
                )}

                {/* Past Section */}
                {(activeTab === 'past' || activeTab === 'all') && (
                    <section className="space-y-3.5">
                        <div className="flex items-center gap-2">
                            <History className="w-4 h-4 text-emerald-600" />
                            <h3 className="text-base font-bold text-slate-900">
                                Riwayat Ibadah Terlaksana
                            </h3>
                        </div>

                        {pastSchedules.length > 0 ? (
                            <div className="space-y-4">
                                {pastSchedules.map((schedule, index) =>
                                    renderScheduleCard(schedule, false, index)
                                )}
                            </div>
                        ) : (
                            <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 p-8 text-center">
                                <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                <p className="text-sm font-bold text-slate-800">
                                    Belum ada riwayat ibadah terlaksana
                                </p>
                            </div>
                        )}
                    </section>
                )}
            </div>

            <DeclineDutyModal
                roster={declineTarget}
                onClose={() => setDeclineTarget(null)}
                onSuccess={(msg) => showToast(msg)}
            />

            <div
                className={`fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 transition-all duration-300 pointer-events-none ${
                    toast.show ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
                }`}
            >
                <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
            </div>
        </MemberLayout>
    );
}
