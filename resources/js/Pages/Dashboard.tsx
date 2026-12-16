import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import MemberLayout from '@/Layouts/MemberLayout';
import Button from '@/Components/ui/Button/Button';
import Input from '@/Components/ui/Input/Input';
import DeclineDutyModal from '@/Components/DeclineDutyModal';
import { IUser, PpgtProfile } from '@/types/user';
import { formatRupiah } from '@/lib/financeHelpers';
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
    AlertCircle,
    ArrowRight,
    BadgeCheck,
    Bell,
    BookOpen,
    Calendar,
    CalendarDays,
    CheckCircle2,
    ChevronRight,
    Download,
    Eye,
    HeartHandshake,
    Images,
    MapPin,
    Megaphone,
    Search,
    Sparkles,
    Star,
    User,
    UserCheck,
    Users,
    UsersRound,
    Video,
    Wallet,
    XCircle,
} from 'lucide-react';

interface IndexProps {
    user?: IUser;
    profile: PpgtProfile | null;
    count_user: number;
    upcomingDuties?: ScheduleRosterItem[];
    upcomingSchedules?: WorshipScheduleRecord[];
    latestDevotional?: {
        id: number;
        title: string;
        bible_verse: string;
        content: string;
        preacher_name: string;
        youtube_url?: string | null;
        published_at?: string | null;
    } | null;
    financeSummary?: {
        ending_balance: number;
        period_label: string;
        period_income: number;
        period_expense: number;
        latest_income_amount: number;
    };
    stats: {
        lokal_ppgt: number;
        perantau_ppgt: number;
        new_member: number;
    };
}

export default function Dashboard(props: IndexProps) {
    const {
        profile,
        count_user,
        stats,
        user,
        upcomingDuties = [],
        upcomingSchedules = [],
    } = props;
    const { auth } = usePage().props as unknown as { auth: { user: IUser } };
    const currentUser =
        props.user && typeof props.user === 'object' && props.user.name
            ? props.user
            : auth?.user || {
                id: 0,
                name: "Samuel Tandilangi'",
                email: 'samuel@example.com',
                phone_number: '08123456789',
                role: 'ppgt_member',
            };

    const [confirmingDutyId, setConfirmingDutyId] = useState<number | null>(null);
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

    const handleConfirmDuty = (roster: ScheduleRosterItem) => {
        setConfirmingDutyId(roster.id);
        router.patch(
            route('member.roster.confirm', roster.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    showToast('Terima kasih! Kehadiran tugas pelayanan Anda telah dikonfirmasi.');
                },
                onFinish: () => setConfirmingDutyId(null),
            }
        );
    };

    const primaryDuty = upcomingDuties.length > 0 ? upcomingDuties[0] : null;

    // Format tanggal dan waktu saat ini (WITA / Waktu Sekarang)
    const now = new Date();
    const currentDateFull = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(now);

    const currentDateShort = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
    }).format(now);

    const currentMonthYear = new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
    }).format(now);

    const currentYear = now.getFullYear();

    const currentTime = new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(now).replace('.', ':');

    const statusSensus = () => {
        if (profile?.verification_status === 'pending') {
            return (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#3A68FF] border border-blue-100">
                    Status: Sensus verifikasi belum di setujui
                </span>
            )
        }  else if (profile?.verification_status === 'approved') {
            return (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Status: Sensus Terverifikasi
                </span>
            )
        } else if (profile?.verification_status === 'rejected') {
            return (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-600 border border-red-400">
                    Status: Sensus Di Tolak
                </span>
            )
        } else if (!profile?.verification_status) {
            return (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#3A68FF] border border-blue-100">
                    Silahkan isi sensus profile
                </span>
            )
        }
        return null;
    }

    // Memicu animasi reveal saat masuk halaman dan saat di-scroll
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                    } else {
                        entry.target.classList.remove('revealed');
                    }
                });
            },
            {
                threshold: 0.1,
                rootMargin: '0px 0px -30px 0px',
            }
        );

        const elements = document.querySelectorAll(
            '.reveal-on-scroll, .reveal-from-left, .reveal-from-right'
        );
        elements.forEach((el) => observer.observe(el));

        // Memicu elemen yang sudah berada di dalam layar saat pertama kali dibuka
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
    }, [upcomingDuties.length, upcomingSchedules.length]);

    // Header Navbar Atas (TopNavBar)
    const TopNavBar = (
        <header className="flex items-center justify-between w-full px-4 lg:px-8 h-16 bg-white border-b border-slate-200 shadow-xs">
            {/* Indikator Breadcrumb Brand Sisi Kiri */}
            <div className="flex items-center gap-3">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-[#3A86FF] uppercase tracking-wider">
                            Portal Pemuda
                        </span>
                        <span className="text-slate-400 text-xs">/</span>
                        <span className="text-[11px] text-slate-500 font-medium">Beranda</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                        <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                            PPGT Jemaat Batakan
                        </h1>
                    </div>
                </div>
            </div>

            {/* Search bar menggunakan Komponen UI Input */}
            <div className="relative hidden sm:block w-64 lg:w-80">
                <Input
                    id="dashboard-search"
                    name="search"
                    placehoder="Cari warta, jadwal ibadah, ayat..."
                    icon={<Search className="w-4 h-4 text-slate-400" />}
                    className="!py-2 !text-xs bg-white focus:!border-[#3A86FF]"
                />
            </div>

            {/* Kluster Kanan: Search bar, Aksi Ikon & Status Profil */}
            <div className="flex items-center gap-3">
                {/* Tombol Notifikasi */}
                <button
                    aria-label="Notifikasi"
                    className="relative p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors duration-150 active:scale-95 cursor-pointer"
                    type="button"
                >
                    <Bell className="w-5 h-5" />
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
                </button>

                {/* Badge Status Verifikasi Sensus */}
                {profile?.verification_status === 'approved' ? (
                    <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                        <BadgeCheck className="w-4 h-4 text-emerald-600" />
                        <span>Verifikasi Disetujui</span>
                    </div>
                ) : profile?.verification_status === 'rejected' ? (
                    <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
                        <AlertCircle className="w-4 h-4 text-rose-600" />
                        <span>Perlu Revisi Sensus</span>
                    </div>
                ) : profile?.verification_status === 'pending' ? (
                    <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold">
                        <BadgeCheck className="w-4 h-4 text-blue-600" />
                        <span>Verifikasi Menunggu</span>
                    </div>
                ) : (
                    <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold">
                        <BadgeCheck className="w-4 h-4 text-slate-500" />
                        <span>Belum Mengisi Sensus</span>
                    </div>
                )}

                {/* User Profile Pill */}
                <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
                    {currentUser?.profile_photo_url ? (
                        <img
                            src={currentUser.profile_photo_url}
                            alt={currentUser.name}
                            className="w-9 h-9 rounded-xl object-cover shadow-xs ring-2 ring-blue-100"
                        />
                    ) : (
                        <div
                            className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center text-xs shadow-xs"
                            title="Belum Ada Foto Profil"
                        >
                            <User className="w-5 h-5 text-slate-400" />
                        </div>
                    )}
                    <div className="hidden xl:block text-left">
                        <p className="text-xs font-extrabold text-slate-800 leading-tight truncate max-w-[140px]">
                            {currentUser?.name || "Samuel Tandilangi'"}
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
        <MemberLayout activeMenu="beranda" header={TopNavBar}>
            <Head title="Dashboard Anggota - PPGT Jemaat Batakan" />

            <style>{`
                .toraja-pattern {
                    background-color: #f8f9ff;
                }

                html, body {
                    overflow-x: clip;
                    max-width: 100vw;
                }

                /* ==============================================================
                   1. ANIMASI DARI BAWAH KE ATAS (VERTICAL / Y-AXIS)
                   ============================================================== */
                .reveal-on-scroll {
                    opacity: 0;
                    transform: translateY(30px);
                    transition: opacity 0.5s ease-out, transform 0.5s ease-out;
                    will-change: opacity, transform;
                }
                .reveal-on-scroll.revealed {
                    opacity: 1;
                    transform: translateY(0);
                    transition: opacity 1.2s cubic-bezier(0.16, 1, 0.3, 1), transform 1.2s cubic-bezier(0.16, 1, 0.3, 1);
                }

                /* ==============================================================
                   2. ANIMASI HALUS ELEMEN KIRI
                   ============================================================== */
                .reveal-from-left {
                    opacity: 0;
                    transform: translateY(25px);
                    transition: opacity 0.5s ease-out, transform 0.5s ease-out;
                    will-change: opacity, transform;
                }
                .reveal-from-left.revealed {
                    opacity: 1;
                    transform: translateY(0);
                    transition: opacity 1.2s cubic-bezier(0.16, 1, 0.3, 1), transform 1.2s cubic-bezier(0.16, 1, 0.3, 1);
                }

                /* ==============================================================
                   3. ANIMASI HALUS ELEMEN KANAN
                   ============================================================== */
                .reveal-from-right {
                    opacity: 0;
                    transform: translateY(25px);
                    transition: opacity 0.5s ease-out, transform 0.5s ease-out;
                    will-change: opacity, transform;
                }
                .reveal-from-right.revealed {
                    opacity: 1;
                    transform: translateY(0);
                    transition: opacity 1.2s cubic-bezier(0.16, 1, 0.3, 1), transform 1.2s cubic-bezier(0.16, 1, 0.3, 1);
                }

                /* ==============================================================
                   4. DELAY STAGGER (JEDA WAKTU MUNCUL BERGANTIAN)
                   ============================================================== */
                .reveal-delay-100.revealed {
                    transition-delay: 150ms;
                }
                .reveal-delay-200.revealed {
                    transition-delay: 300ms;
                }
                .reveal-delay-300.revealed {
                    transition-delay: 450ms;
                }
                .reveal-delay-400.revealed {
                    transition-delay: 600ms;
                }

                /* ==============================================================
                   5. AKSESIBILITAS: REDUCED MOTION
                   ============================================================== */
                @media (prefers-reduced-motion: reduce) {
                    .reveal-on-scroll,
                    .reveal-from-left,
                    .reveal-from-right {
                        opacity: 1 !important;
                        transform: none !important;
                        transition: none !important;
                    }
                }
            `}</style>

            <div className="space-y-6 pb-10 w-full overflow-x-clip">
                {/* 0. BANNER PENOLAKAN / PERMINTAAN REVISI SENSUS (FR-10) */}
                {profile?.verification_status === 'rejected' && (
                    <div
                        role="alert"
                        className="rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                        <div className="flex items-start gap-3.5">
                            <div className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/20">
                                <AlertCircle className="w-5 h-5" />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-600 text-white tracking-wide uppercase">
                                        Sensus Perlu Revisi
                                    </span>
                                    <span className="text-xs font-semibold text-rose-700">
                                        Data sensus Anda ditolak oleh Pengurus BPH
                                    </span>
                                </div>
                                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                                    Silakan perbaiki data sensus Anda untuk verifikasi ulang
                                </h2>
                                <div className="rounded-xl bg-white/90 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-900">
                                    <span className="font-bold block text-[11px] uppercase tracking-wider text-rose-600 mb-0.5">
                                        Catatan Alasan Penolakan:
                                    </span>
                                    <p className="leading-relaxed">
                                        {profile.rejection_note || 'Mohon periksa dan lengkapi kembali data sensus Anda.'}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="shrink-0">
                            <Link
                                href={route('sensus')}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors whitespace-nowrap"
                            >
                                <UserCheck className="w-4 h-4" />
                                <span>Perbaiki Data Sensus</span>
                            </Link>
                        </div>
                    </div>
                )}

                {/* 1. BANNER PENGINGAT TUGAS PELAYANAN (tampil hanya jika user terdaftar di ibadah mendatang) */}
                {primaryDuty && primaryDuty.worship_schedule && (() => {
                    const schedule = primaryDuty.worship_schedule;
                    const dateMeta = parseScheduleDate(schedule.event_date);
                    const confirmMeta = getConfirmationMeta(primaryDuty.confirmation_status);
                    const countdown = getCountdownLabel(schedule.event_date);
                    const isConfirmed = primaryDuty.confirmation_status === 'confirmed';
                    const isDeclined = primaryDuty.confirmation_status === 'declined';

                    return (
                        <div className="rounded-2xl border border-blue-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="flex items-start gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                                    <Megaphone className="w-5 h-5" />
                                </div>
                                <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#3A86FF] text-white tracking-wide uppercase">
                                            Pengingat Tugas Pelayanan
                                        </span>
                                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                            {countdown}
                                        </span>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${confirmMeta.badgeClasses}`}
                                        >
                                            <span className={`w-1.5 h-1.5 rounded-full ${confirmMeta.dotClass}`} />
                                            <span>{confirmMeta.label}</span>
                                        </span>
                                    </div>
                                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                                        Anda Bertugas sebagai {getRoleLabel(primaryDuty.role_name)} — {schedule.title}
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-2">
                                        <span>
                                            {dateMeta.fullDate} • {formatTimeShort(schedule.start_time)} WITA
                                        </span>
                                        <span className="w-1 h-1 rounded-full bg-slate-300" />
                                        <span>{schedule.location}</span>
                                        {schedule.sector && (
                                            <>
                                                <span className="w-1 h-1 rounded-full bg-slate-300" />
                                                <span className="font-semibold text-[#3A86FF]">{schedule.sector}</span>
                                            </>
                                        )}
                                        {schedule.bible_reading && (
                                            <>
                                                <span className="w-1 h-1 rounded-full bg-slate-300" />
                                                <span className="italic text-slate-600">
                                                    Bacaan: {schedule.bible_reading}
                                                </span>
                                            </>
                                        )}
                                    </p>
                                    {isDeclined && primaryDuty.notes && (
                                        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5 mt-1">
                                            <strong>Alasan Berhalangan:</strong> {primaryDuty.notes}
                                        </p>
                                    )}
                                    {upcomingDuties.length > 1 && (
                                        <Link
                                            href={route('member.schedules.index')}
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#3A86FF] hover:underline pt-0.5"
                                        >
                                            <span>Lihat +{upcomingDuties.length - 1} tugas mendatang lainnya</span>
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </Link>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                                <div className="w-full sm:w-auto">
                                    <Button
                                        color="primer"
                                        type="button"
                                        disabled={confirmingDutyId === primaryDuty.id || isConfirmed}
                                        onClick={() => handleConfirmDuty(primaryDuty)}
                                        className={`!py-2.5 !px-4 !text-xs !font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                                            isConfirmed
                                                ? '!bg-emerald-600 !opacity-90'
                                                : 'shadow-sm shadow-blue-500/20'
                                        }`}
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>
                                            {confirmingDutyId === primaryDuty.id
                                                ? 'Menyimpan...'
                                                : isConfirmed
                                                ? 'Sudah Siap Hadir'
                                                : 'Siap Hadir'}
                                        </span>
                                    </Button>
                                </div>
                                <div className="w-full sm:w-auto">
                                    <Button
                                        color="sekunder"
                                        type="button"
                                        onClick={() => setDeclineTarget(primaryDuty)}
                                        className="!py-2.5 !px-4 !text-xs !font-semibold !bg-white hover:!bg-rose-50 flex items-center justify-center gap-1.5 whitespace-nowrap !border-rose-300 !text-rose-700"
                                    >
                                        <XCircle className="w-4 h-4 text-rose-600" />
                                        <span>{isDeclined ? 'Ubah Alasan' : 'Berhalangan'}</span>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* 2. WELCOME BANNER RINGKAS */}
                <div className="reveal-on-scroll reveal-delay-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 bg-white p-5 rounded-xl shadow-[0px_0px_4px_rgba(0,0,0,0.2)]">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#3A86FF] border border-blue-100">
                                WITA: {currentDateFull}
                            </span>
                            {statusSensus()}
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                            Shalom, {currentUser?.name || "Samuel Tandilangi'"}!
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                            Selamat datang di portal pelayanan pemuda PPGT Jemaat Batakan, Klasis Walenrang Timur.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="w-auto">
                            <Link href={route('sensus')}>
                                <Button
                                    color="sekunder"
                                    type="button"
                                    className="!py-2 !px-3.5 !text-xs !font-semibold !bg-white hover:!bg-blue-50/50 flex items-center gap-1.5 !border-blue-200 !text-[#3A86FF]"
                                >
                                    <UserCheck className="w-4 h-4" />
                                    <span>Perbarui Sensus</span>
                                </Button>
                            </Link>
                        </div>
                        <div className="w-auto">
                            <Button
                                color="sekunder"
                                type="button"
                                className="!py-2 !px-3.5 !text-xs !font-semibold !bg-white hover:!bg-blue-50/50 flex items-center gap-1.5 !border-blue-200 !text-[#3A86FF]"
                            >
                                <Download className="w-4 h-4" />
                                <span>Warta PDF</span>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* 3. 4 KARTU METRIK RINGKAS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Card 1: Tugas Terdekat */}
                    <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs hover:border-blue-300 hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Tugas Terdekat</span>
                            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-[#3A86FF]">
                                <CalendarDays className="w-4 h-4" />
                            </div>
                        </div>
                        {primaryDuty && primaryDuty.worship_schedule ? (
                            <>
                                <p className="text-lg sm:text-xl font-bold text-slate-900">
                                    {parseScheduleDate(primaryDuty.worship_schedule.event_date).shortDate}
                                </p>
                                <p className="text-xs font-semibold text-[#3A86FF] truncate mt-0.5">
                                    {getRoleLabel(primaryDuty.role_name)} • {primaryDuty.worship_schedule.title}
                                </p>
                                <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between gap-2">
                                    <span>Pukul {formatTimeShort(primaryDuty.worship_schedule.start_time)} WITA</span>
                                    <span className="text-[#3A86FF] font-semibold truncate">
                                        {primaryDuty.worship_schedule.location}
                                    </span>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="text-lg sm:text-xl font-bold text-slate-900">Belum Ada Tugas</p>
                                <p className="text-xs font-medium text-slate-500 truncate mt-0.5">
                                    Anda belum terjadwal melayani
                                </p>
                                <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
                                    <span>Pantau jadwal mingguan</span>
                                    <Link
                                        href={route('member.schedules.index')}
                                        className="text-[#3A86FF] font-semibold hover:underline"
                                    >
                                        Lihat Roster
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Card 2: Tugas Terlaksana */}
                    <div className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs hover:border-amber-300 hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Tugas Terlaksana</span>
                            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500">
                                <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                            </div>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                            <p className="text-lg sm:text-xl font-bold text-slate-900">
                                {currentUser?.duty_count ? `(${currentUser.duty_count}x)` : '(0x)'} Tahun {currentYear}
                            </p>
                        </div>
                        <p className="text-xs font-semibold text-emerald-600 mt-0.5">Riwayat Penugasan</p>
                        <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                            <span>Terakhir: {user?.last_duty_at === null ? (
                                'Belum ada riwayat'
                            ) : (
                                `${user?.last_duty_at}`
                            )}</span>
                            <BadgeCheck className="w-4 h-4 text-amber-500" />
                        </div>
                    </div>

                    {/* Card 3: Transparansi Kas Pemuda */}
                    <Link
                        href={route('member.finance.index')}
                        className="reveal-on-scroll reveal-delay-300 block bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs hover:border-emerald-300 hover:-translate-y-1 hover:shadow-md transition-all duration-300 group"
                    >
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Transparansi Kas</span>
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
                                <Wallet className="w-4 h-4" />
                            </div>
                        </div>
                        <p className="text-lg sm:text-xl font-bold text-slate-900">
                            {formatRupiah(props.financeSummary?.ending_balance ?? 0)}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Saldo Kas Aktif ({props.financeSummary?.period_label || currentMonthYear})
                        </p>
                        <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-[#3A86FF] flex items-center justify-between">
                            <span className="font-semibold text-emerald-600">
                                +
                                {formatRupiah(props.financeSummary?.period_income ?? 0)} masuk periode ini
                            </span>
                            <Eye className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#3A86FF] transition-colors" />
                        </div>
                    </Link>

                    {/* Card 4: Sensus Terdata */}
                    <div className="reveal-on-scroll reveal-delay-400 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs hover:border-blue-300 hover:-translate-y-1 hover:shadow-md transition-all duration-300">
                        <div className="flex items-center justify-between text-slate-400 mb-2">
                            <span className="text-xs font-semibold text-slate-500">Sensus Terdata</span>
                            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-[#3A86FF]">
                                <Users className="w-4 h-4" />
                            </div>
                        </div>
                        <p className="text-lg sm:text-xl font-bold text-slate-900">{`${count_user} Pemuda`}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{`${stats.lokal_ppgt} Lokal • ${stats.perantau_ppgt} Perantau`}</p>
                        {stats.new_member > 0 ? (
                            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-[#3A86FF] flex items-center justify-between">
                                <span className="font-semibold text-[#3A86FF]">+{stats.new_member} Anggota baru</span>
                                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                        ) : (
                            <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-[#3A86FF] flex items-center justify-between">
                                <span className="font-semibold text-[#3A86FF]">Belum Ada Anggota Baru</span>
                                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. DUA KOLOM UTAMA YANG BERSIH & TERSTRUKTUR (65% / 35%) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Kolom Kiri: Jadwal & Pengumuman (Col 7 / ~65%) */}
                    <div className="lg:col-span-7 space-y-6">
                        {/* Card: Jadwal & Penugasan Ibadah Terdekat */}
                        <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 hover:shadow-md transition-all duration-300">
                            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                                        <Calendar className="w-5 h-5 text-[#3A86FF]" />
                                        Jadwal &amp; Penugasan Ibadah Terdekat
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Roster ibadah pemuda dan persekutuan sektor
                                    </p>
                                </div>
                                <Link
                                    href={route('member.schedules.index')}
                                    className="text-xs font-semibold text-[#3A86FF] hover:underline inline-flex items-center gap-1"
                                >
                                    <span>Lihat Semua Roster</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            {/* Schedule Items */}
                            <div className="mt-5 space-y-4">
                                {upcomingSchedules.length > 0 ? (
                                    upcomingSchedules.map((schedule) => {
                                        const dateMeta = parseScheduleDate(schedule.event_date);
                                        const categoryMeta = getCategoryMeta(schedule.category);
                                        const rosters = schedule.schedule_rosters || [];

                                        return (
                                            <div
                                                key={schedule.id}
                                                className="p-4 rounded-xl border border-slate-200 bg-blue-50/20 hover:border-blue-300 hover:shadow-xs transition-all duration-200"
                                            >
                                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${categoryMeta.classes}`}>
                                                            {categoryMeta.label}
                                                        </span>
                                                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                                                            {dateMeta.fullDate} • {formatTimeShort(schedule.start_time)} WITA
                                                        </span>
                                                    </div>
                                                    <span className="text-xs text-slate-500 flex items-center gap-1">
                                                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                                        {schedule.location}
                                                    </span>
                                                </div>

                                                <p className="text-sm font-bold text-slate-900">{schedule.title}</p>

                                                {rosters.length > 0 ? (
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
                                                        {rosters.map((roster) => {
                                                            const isMine = roster.user_id === currentUser?.id;
                                                            const confirmMeta = getConfirmationMeta(roster.confirmation_status);
                                                            const personName = roster.user?.name || roster.custom_name || 'Belum ditentukan';

                                                            return (
                                                                <div
                                                                    key={roster.id}
                                                                    className={`p-2.5 rounded-xl border ${
                                                                        isMine
                                                                            ? 'bg-blue-50 border-blue-200'
                                                                            : 'bg-white border-slate-200'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center justify-between gap-1">
                                                                        <span
                                                                            className={`text-[11px] font-semibold block ${
                                                                                isMine ? 'text-[#3A86FF] font-bold' : 'text-slate-400'
                                                                            }`}
                                                                        >
                                                                            {getRoleLabel(roster.role_name)}
                                                                            {isMine ? ' (Anda)' : ''}
                                                                        </span>
                                                                        <span
                                                                            title={confirmMeta.label}
                                                                            className={`w-2 h-2 rounded-full shrink-0 ${confirmMeta.dotClass}`}
                                                                        />
                                                                    </div>
                                                                    <span
                                                                        className={`font-medium truncate block mt-0.5 ${
                                                                            isMine ? 'text-[#3A86FF] font-bold' : 'text-slate-800'
                                                                        }`}
                                                                    >
                                                                        {personName}
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-slate-400 italic mt-2 pt-2 border-t border-slate-100">
                                                        Petugas roster untuk jadwal ini belum ditetapkan.
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="p-6 rounded-xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                                        Belum ada jadwal ibadah mendatang yang terdaftar.
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Card: Warta & Pengumuman Pemuda */}
                        <div className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 hover:shadow-md transition-all duration-300">
                            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <Megaphone className="w-5 h-5 text-[#3A86FF]" />
                                    Warta &amp; Pengumuman Pemuda
                                </h3>
                                <span className="text-[11px] font-bold bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-200">
                                    Warta Terkini
                                </span>
                            </div>
                            <div className="mt-4 space-y-3">
                                {/* Announcement 1 */}
                                <div className="reveal-on-scroll reveal-delay-100 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50/70 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-200 flex gap-3.5 items-start">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center shrink-0">
                                        <UsersRound className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 text-xs text-slate-400">
                                            <span>Hari ini • {currentTime} WITA</span>
                                            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                            <span className="text-[#3A86FF] font-semibold">Komisi Minat &amp; Bakat</span>
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                                            Latihan Paduan Suara Persiapan Paskah 2025
                                        </h4>
                                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                            Dihimbau kepada seluruh anggota PPGT hadir tepat waktu pada latihan hari Sabtu pkl 18:30 WITA di Pastori.
                                        </p>
                                    </div>
                                </div>

                                {/* Announcement 2 */}
                                <div className="reveal-on-scroll reveal-delay-200 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50/70 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-200 flex gap-3.5 items-start">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                        <HeartHandshake className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 text-xs text-slate-400">
                                            <span>Kemarin • 16:45 WITA</span>
                                            <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                            <span className="text-emerald-700 font-semibold">Komisi Diakonia</span>
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                                            Aksi Kasih &amp; Gotong Royong Kebersihan Gereja
                                        </h4>
                                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                            Terima kasih atas partisipasi 34 rekan pemuda yang telah membersihkan pelataran gereja dan gedung serbaguna.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Kolom Kanan: Ayat Emas & Akses Cepat Rohani (Col 5 / ~35%) */}
                    <div className="lg:col-span-5 space-y-6">
                        {/* a) Ayat Emas Hari Ini */}
                        <div className="reveal-from-right reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 hover:shadow-md transition-all duration-300">
                            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                                <div className="flex items-center gap-2 text-[#3A86FF]">
                                    <BookOpen className="w-5 h-5" />
                                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                                        Ayat Emas Hari Ini
                                    </h3>
                                </div>
                                <span className="text-[11px] bg-blue-50 text-[#3A86FF] px-2.5 py-0.5 rounded-full font-bold border border-blue-100 truncate max-w-[160px]">
                                    {props.latestDevotional?.bible_verse || '1 Korintus 3:11'}
                                </span>
                            </div>
                            <blockquote className="text-sm italic text-slate-800 leading-relaxed border-l-4 border-[#3A86FF] pl-4 py-2 bg-blue-50/40 rounded-r-xl">
                                {props.latestDevotional
                                    ? props.latestDevotional.title
                                    : '“Karena tidak ada seorang pun yang dapat meletakkan dasar lain dari pada dasar yang telah diletakkan, yaitu Yesus Kristus.”'}
                            </blockquote>
                            <div className="mt-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                <p className="text-xs text-[#3A86FF] font-bold mb-1">Renungan Hari Ini:</p>
                                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                                    {props.latestDevotional?.content ||
                                        'Fondasi persekutuan pemuda Batakan berakar teguh di dalam Kristus di tengah dinamika zaman dan perantauan.'}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                                {props.latestDevotional?.youtube_url ? (
                                    <a
                                        className="inline-flex items-center gap-1.5 text-xs text-[#3A86FF] hover:underline font-semibold"
                                        href={props.latestDevotional.youtube_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <Video className="w-4 h-4" />
                                        <span>YouTube Renungan</span>
                                    </a>
                                ) : (
                                    <Link
                                        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#3A86FF] font-semibold"
                                        href={route('member.devotionals.index')}
                                    >
                                        <BookOpen className="w-4 h-4" />
                                        <span>Arsip Renungan</span>
                                    </Link>
                                )}
                                <Link
                                    className="inline-flex items-center gap-1 text-xs text-[#3A86FF] font-semibold hover:underline"
                                    href={route('member.devotionals.index')}
                                >
                                    <span>Renungan Lengkap</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>

                        {/* b) Akses Cepat Rohani & Galeri */}
                        <div className="reveal-from-right reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 hover:shadow-md transition-all duration-300">
                            <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-[#3A86FF]" />
                                Akses Cepat Rohani &amp; Galeri
                            </h3>
                            <div className="mt-4 space-y-2.5">
                                {/* Shortcut 1: Asisten Rohani AI */}
                                <Link
                                    href="#ai"
                                    className="reveal-on-scroll reveal-delay-100 flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-blue-50/30 hover:border-blue-200 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-200 group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                            <Sparkles className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-900 group-hover:text-[#3A86FF] transition-colors">
                                                Konsultasi AI Rohani
                                            </p>
                                            <p className="text-[11px] text-slate-400">
                                                Tanya renungan &amp; wawasan alkitabiah
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#3A86FF] transition-colors" />
                                </Link>

                                {/* Shortcut 2: Galeri Kegiatan */}
                                <Link
                                    href={route('member.gallery.index')}
                                    className="reveal-on-scroll reveal-delay-200 flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-emerald-50/30 hover:border-emerald-200 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-200 group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                            <Images className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                                                Galeri Ret-Ret 2025
                                            </p>
                                            <p className="text-[11px] text-slate-400">
                                                Dokumentasi &amp; foto persekutuan
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-colors" />
                                </Link>

                                {/* Shortcut 3: Kirim Pokok Doa */}
                                <Link
                                    href="#doa"
                                    className="reveal-on-scroll reveal-delay-300 flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-amber-50/30 hover:border-amber-200 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-200 group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center">
                                            <HeartHandshake className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-900 group-hover:text-amber-800 transition-colors">
                                                Kirim Pokok Doa
                                            </p>
                                            <p className="text-[11px] text-slate-400">
                                                Dukungan doa tim BPH &amp; jemaat
                                            </p>
                                        </div>
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-800 transition-colors" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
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