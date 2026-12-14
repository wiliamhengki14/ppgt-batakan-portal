import { useState, useEffect, useMemo, useRef } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import Button from '@/Components/ui/Button/Button';
import {
    Users,
    PieChart,
    Hourglass,
    Search,
    Bell,
    ShieldCheck,
    Check,
    Eye,
    CheckCircle2,
    AlertCircle,
    UserCheck,
    FileSpreadsheet,
    Printer,
    Phone,
    MapPin,
    Home,
    Music,
    Send,
    X,
    ArrowLeft,
    ArrowRight,
    BadgeCheck,
    RotateCcw,
    Cake,
    Sparkles,
    Mail,
    PlaneTakeoff,
    Building2,
    Church,
    Calendar,
    RefreshCw,
} from 'lucide-react';

export interface CensusMemberItem {
    id: number;
    userId: number;
    name: string;
    email: string;
    regId: string;
    age: string;
    gender: 'Laki-laki' | 'Perempuan';
    genderCode: 'L' | 'P';
    birthDateFormatted: string;
    phone: string;
    domisiliType: 'Lokal Batakan' | 'Perantau (Diaspora)';
    categoryType: 'lokal' | 'perantau';
    sector: string;
    parents: string;
    address: string;
    overseasCity: string | null;
    overseasAddress: string | null;
    overseasPurpose: string | null;
    churchAtOverseas: string | null;
    returnPlan: string | null;
    talents: string[];
    status: 'PENDING' | 'APPROVED' | 'REVISION';
    isEligibleForDuty: boolean;
    dutyCount: number;
    submittedAt: string;
    verifiedAt: string | null;
    verifierName: string | null;
    rejectionReason?: string;
    avatar: string | null;
}

interface CensusStats {
    pending?: number;
    approved?: number;
    revision?: number;
    lokal?: number;
    perantau?: number;
    total?: number;
}

interface CensusFilters {
    status?: string;
    residence_type?: string;
    search?: string;
}

interface CensusVerificationProps {
    profiles?: any[];
    stats?: CensusStats;
    filters?: CensusFilters;
    pendingCensusCount?: number;
}

type StatusFilterKey = 'ALL' | 'PENDING' | 'REVISION' | 'APPROVED';
type DomisiliFilterKey = 'ALL' | 'LOKAL' | 'PERANTAU';

const mapBackendStatusToUi = (status?: string): StatusFilterKey => {
    if (status === 'pending') return 'PENDING';
    if (status === 'approved') return 'APPROVED';
    if (status === 'rejected') return 'REVISION';
    return 'ALL';
};

const mapUiStatusToBackend = (status: StatusFilterKey): string | undefined => {
    if (status === 'PENDING') return 'pending';
    if (status === 'APPROVED') return 'approved';
    if (status === 'REVISION') return 'rejected';
    return undefined;
};

const mapBackendResidenceToUi = (residence?: string): DomisiliFilterKey => {
    if (residence === 'lokal_batakan') return 'LOKAL';
    if (residence === 'perantau') return 'PERANTAU';
    return 'ALL';
};

const mapUiResidenceToBackend = (residence: DomisiliFilterKey): string | undefined => {
    if (residence === 'LOKAL') return 'lokal_batakan';
    if (residence === 'PERANTAU') return 'perantau';
    return undefined;
};

const formatPurpose = (purpose?: string | null): string => {
    if (purpose === 'pendidikan' || purpose === 'kuliah') return 'Pendidikan / Kuliah';
    if (purpose === 'kerja') return 'Bekerja / Karir';
    if (purpose === 'lainnya') return 'Lainnya';
    return '-';
};

const formatReturnPlan = (plan?: string | null): string => {
    if (plan === 'natal') return 'Libur Natal & Tahun Baru (Des - Jan)';
    if (plan === 'paskah') return 'Libur Pekan Paskah & Sidang Sinode';
    if (plan === 'libur-semester') return 'Libur Semester Kuliah (Jul - Agu)';
    if (plan === 'belum-tentu') return 'Belum Ada Rencana Pulang Dekat';
    return plan || '-';
};

const formatWhatsappLink = (phone: string): string | null => {
    const digits = phone.replace(/\D/g, '');
    if (!digits) return null;
    if (digits.startsWith('0')) return `https://wa.me/62${digits.slice(1)}`;
    if (digits.startsWith('62')) return `https://wa.me/${digits}`;
    return `https://wa.me/${digits}`;
};

export default function CensusVerification(props: CensusVerificationProps) {
    const { auth } = usePage().props as unknown as {
        auth: {
            user?: {
                id: number;
                name: string;
                email: string;
                role?: string;
            };
        };
    };

    const currentUser = auth?.user || {
        name: 'Pengurus BPH',
        email: 'admin@batakan.ppgt.id',
        role: 'admin',
    };

    // Map real profiles from backend controller
    const members: CensusMemberItem[] = useMemo(() => {
        if (!props.profiles || !Array.isArray(props.profiles)) {
            return [];
        }

        return props.profiles.map((p) => {
            const birthDate = p.birth_date ? new Date(p.birth_date) : null;
            const ageNum = birthDate && !Number.isNaN(birthDate.getTime())
                ? Math.max(0, Math.floor((Date.now() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000)))
                : null;
            const birthDateFormatted = birthDate && !Number.isNaN(birthDate.getTime())
                ? birthDate.toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                  })
                : '-';

            const createdYear = p.created_at ? new Date(p.created_at).getFullYear() : new Date().getFullYear();
            const isPerantau = p.residence_type === 'perantau';

            return {
                id: p.id,
                userId: p.user_id,
                name: p.user?.name || `Anggota #${p.user_id}`,
                email: p.user?.email || '-',
                regId: `PPGT-BTK-${createdYear}-${String(p.user_id || p.id).padStart(3, '0')}`,
                age: ageNum !== null ? `${ageNum} Tahun` : '-',
                gender: p.gender === 'P' ? 'Perempuan' : 'Laki-laki',
                genderCode: p.gender === 'P' ? 'P' : 'L',
                birthDateFormatted,
                phone: p.user?.phone_number || '-',
                domisiliType: isPerantau ? 'Perantau (Diaspora)' : 'Lokal Batakan',
                categoryType: isPerantau ? 'perantau' : 'lokal',
                sector: p.sector_in_batakan || 'Belum diisi',
                parents: p.parent_names || '-',
                address: p.batakan_home_address || '-',
                overseasCity: p.overseas_city || null,
                overseasAddress: p.overseas_address || null,
                overseasPurpose: p.overseas_purpose || null,
                churchAtOverseas: p.church_at_overseas || null,
                returnPlan: p.return_plan || null,
                talents: Array.isArray(p.talents) ? p.talents : [],
                status:
                    p.verification_status === 'approved'
                        ? 'APPROVED'
                        : p.verification_status === 'rejected'
                        ? 'REVISION'
                        : 'PENDING',
                isEligibleForDuty: Boolean(p.user?.is_eligible_for_duty),
                dutyCount: Number(p.user?.duty_count ?? 0),
                submittedAt: p.updated_at || p.created_at
                    ? new Date(p.updated_at || p.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                      })
                    : 'Baru saja',
                verifiedAt: p.verified_at
                    ? new Date(p.verified_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                      })
                    : null,
                verifierName: p.verifier?.name || null,
                rejectionReason: p.rejection_note || undefined,
                avatar: p.user?.profile_photo_url || null,
            };
        });
    }, [props.profiles]);

    const [searchQuery, setSearchQuery] = useState(props.filters?.search ?? '');
    const [statusFilter, setStatusFilter] = useState<StatusFilterKey>(() =>
        mapBackendStatusToUi(props.filters?.status)
    );
    const [domisiliFilter, setDomisiliFilter] = useState<DomisiliFilterKey>(() =>
        mapBackendResidenceToUi(props.filters?.residence_type)
    );
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const [currentPage, setCurrentPage] = useState(1);
    const perPage = 10;

    // Sync local filter UI if props.filters updates from Inertia navigation
    useEffect(() => {
        setStatusFilter(mapBackendStatusToUi(props.filters?.status));
        setDomisiliFilter(mapBackendResidenceToUi(props.filters?.residence_type));
        setSearchQuery(props.filters?.search ?? '');
    }, [props.filters?.status, props.filters?.residence_type, props.filters?.search]);

    // State Modal Review & Keputusan
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [activeMemberId, setActiveMemberId] = useState<number | null>(null);
    const [modalDutySwitch, setModalDutySwitch] = useState(true);
    const [rejectionReasonInput, setRejectionReasonInput] = useState('');
    const [rejectionError, setRejectionError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // State Toast Notification
    const [toast, setToast] = useState<{
        show: boolean;
        title: string;
        message: string;
        type: 'emerald' | 'rose' | 'blue';
    }>({
        show: false,
        title: '',
        message: '',
        type: 'emerald',
    });

    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const showToast = (title: string, message: string, type: 'emerald' | 'rose' | 'blue' = 'emerald') => {
        if (toastTimerRef.current) {
            clearTimeout(toastTimerRef.current);
        }
        setToast({ show: true, title, message, type });
        toastTimerRef.current = setTimeout(() => {
            setToast((prev) => ({ ...prev, show: false }));
        }, 4000);
    };

    const triggerServerFilter = (
        nextStatus: StatusFilterKey,
        nextDomisili: DomisiliFilterKey,
        nextSearch: string
    ) => {
        const params: Record<string, string> = {};
        const backendStatus = mapUiStatusToBackend(nextStatus);
        const backendResidence = mapUiResidenceToBackend(nextDomisili);
        const trimmedSearch = nextSearch.trim();

        if (backendStatus) params.status = backendStatus;
        if (backendResidence) params.residence_type = backendResidence;
        if (trimmedSearch) params.search = trimmedSearch;

        setCurrentPage(1);
        setSelectedIds(new Set());

        router.get(route('admin.sensus'), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleStatusFilterChange = (nextStatus: StatusFilterKey) => {
        setStatusFilter(nextStatus);
        triggerServerFilter(nextStatus, domisiliFilter, searchQuery);
    };

    const handleDomisiliFilterChange = (nextDomisili: DomisiliFilterKey) => {
        setDomisiliFilter(nextDomisili);
        triggerServerFilter(statusFilter, nextDomisili, searchQuery);
    };

    // Debounced search sync with backend
    const isFirstRender = useRef(true);
    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        const timer = setTimeout(() => {
            if ((props.filters?.search ?? '') !== searchQuery) {
                triggerServerFilter(statusFilter, domisiliFilter, searchQuery);
            }
        }, 350);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Paginated items
    const totalPages = Math.max(1, Math.ceil(members.length / perPage));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedMembers = useMemo(() => {
        const start = (safePage - 1) * perPage;
        return members.slice(start, start + perPage);
    }, [members, safePage]);

    // Dynamic Counts from backend stats
    const counts = useMemo(() => {
        const pending = props.stats?.pending ?? 0;
        const approved = props.stats?.approved ?? 0;
        const revision = props.stats?.revision ?? 0;
        const lokal = props.stats?.lokal ?? 0;
        const perantau = props.stats?.perantau ?? 0;
        const total = props.stats?.total ?? pending + approved + revision;

        const totalResidence = lokal + perantau;
        const lokalPercent = totalResidence > 0 ? Math.round((lokal / totalResidence) * 100) : 0;
        const perantauPercent = totalResidence > 0 ? 100 - lokalPercent : 0;

        return {
            pending,
            approved,
            revision,
            total,
            lokal,
            perantau,
            lokalPercent,
            perantauPercent,
        };
    }, [props.stats]);

    // Active member data in modal
    const activeMember = useMemo(() => {
        if (activeMemberId === null) return null;
        return members.find((m) => m.id === activeMemberId) || null;
    }, [members, activeMemberId]);

    const activeMemberIndex = useMemo(() => {
        if (!activeMember) return -1;
        return members.findIndex((m) => m.id === activeMember.id);
    }, [members, activeMember]);

    // Handle Open Modal
    const openMemberModal = (id: number) => {
        const found = members.find((m) => m.id === id);
        if (found) {
            setActiveMemberId(id);
            setModalDutySwitch(found.categoryType === 'lokal');
            setRejectionReasonInput(found.rejectionReason || '');
            setRejectionError(null);
            setIsModalOpen(true);
        }
    };

    // Modal navigation
    const navQueue = (direction: -1 | 1) => {
        if (members.length === 0 || activeMemberIndex < 0) return;
        let newIdx = activeMemberIndex + direction;
        if (newIdx < 0) newIdx = members.length - 1;
        if (newIdx >= members.length) newIdx = 0;
        const nextMember = members[newIdx];
        if (nextMember) {
            setActiveMemberId(nextMember.id);
            setModalDutySwitch(nextMember.categoryType === 'lokal');
            setRejectionReasonInput(nextMember.rejectionReason || '');
            setRejectionError(null);
        }
    };

    // Decision Handlers (Persisted to Backend)
    const handleApprove = (member: CensusMemberItem, dutyEligible: boolean) => {
        setIsSubmitting(true);
        const effectiveDuty = member.categoryType === 'lokal' ? dutyEligible : false;

        router.patch(
            route('admin.sensus.approve', member.id),
            { is_eligible_for_duty: effectiveDuty },
            {
                preserveScroll: true,
                onSuccess: () => {
                    showToast(
                        'Berkas Sensus Disetujui!',
                        member.categoryType === 'lokal' && effectiveDuty
                            ? `${member.name} disetujui dan kesiapan melayani (is_eligible_for_duty) otomatis diaktifkan.`
                            : `${member.name} berhasil disetujui.`,
                        'emerald'
                    );
                    setIsModalOpen(false);
                },
                onError: () => {
                    showToast(
                        'Gagal Menyetujui Berkas',
                        'Terjadi kesalahan saat menyimpan status verifikasi ke server.',
                        'rose'
                    );
                },
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    const handleReject = (member: CensusMemberItem, reason: string) => {
        const trimmed = reason.trim();
        if (trimmed.length < 5) {
            setRejectionError('Catatan alasan penolakan wajib diisi minimal 5 karakter.');
            return;
        }

        setRejectionError(null);
        setIsSubmitting(true);

        router.patch(
            route('admin.sensus.reject', member.id),
            { rejection_note: trimmed },
            {
                preserveScroll: true,
                onSuccess: () => {
                    showToast(
                        'Permintaan Revisi Terkirim',
                        `Catatan koreksi telah disimpan dan akan tampil di dashboard ${member.name}.`,
                        'rose'
                    );
                    setIsModalOpen(false);
                },
                onError: (errors) => {
                    const serverErr = errors.rejection_note || 'Gagal mengirim penolakan sensus.';
                    setRejectionError(serverErr);
                    showToast('Validasi Gagal', serverErr, 'rose');
                },
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    // Checkbox bulk actions
    const handleToggleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedIds(new Set(paginatedMembers.map((m) => m.id)));
        } else {
            setSelectedIds(new Set());
        }
    };

    const handleToggleRow = (id: number) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const handleBulkApprove = () => {
        if (selectedIds.size === 0) return;

        setIsSubmitting(true);
        const ids = Array.from(selectedIds);

        router.patch(
            route('admin.sensus.bulk-approve'),
            { ids },
            {
                preserveScroll: true,
                onSuccess: () => {
                    showToast(
                        'Aksi Massal Berhasil',
                        `${ids.length} berkas sensus terpilih berhasil disetujui.`,
                        'emerald'
                    );
                    setSelectedIds(new Set());
                },
                onError: () => {
                    showToast(
                        'Gagal Memproses Aksi Massal',
                        'Sebagian atau seluruh berkas gagal disetujui.',
                        'rose'
                    );
                },
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    const handleExportCsv = () => {
        if (members.length === 0) {
            showToast('Tidak Ada Data', 'Tidak ada data sensus untuk diekspor.', 'rose');
            return;
        }

        const headers = [
            'ID Registrasi',
            'Nama Lengkap',
            'Email',
            'No WhatsApp',
            'Jenis Kelamin',
            'Tanggal Lahir',
            'Domisili',
            'Sektor Batakan',
            'Kota Rantau',
            'Status Verifikasi',
            'Siap Bertugas',
            'Catatan Penolakan',
        ];

        const escapeCsv = (val: unknown): string => {
            const str = String(val ?? '');
            return `"${str.replace(/"/g, '""')}"`;
        };

        const rows = members.map((m) => [
            m.regId,
            m.name,
            m.email,
            m.phone,
            m.gender,
            m.birthDateFormatted,
            m.domisiliType,
            m.sector,
            m.overseasCity || '-',
            m.status,
            m.isEligibleForDuty ? 'Ya' : 'Tidak',
            m.rejectionReason || '',
        ]);

        const csvContent =
            '\uFEFF' +
            [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sensus-ppgt-batakan-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        showToast('Ekspor Berhasil', `${members.length} data sensus berhasil diunduh sebagai CSV.`, 'blue');
    };

    // Keyboard shortcut ESC to close modal
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isModalOpen) {
                setIsModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isModalOpen]);

    // IntersectionObserver untuk Efek Reveal On Scroll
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
                threshold: 0.08,
                rootMargin: '0px 0px -25px 0px',
            }
        );

        const elements = document.querySelectorAll(
            '.reveal-on-scroll, .reveal-from-left, .reveal-from-right'
        );
        elements.forEach((el) => observer.observe(el));

        const timer = setTimeout(() => {
            elements.forEach((el) => {
                const rect = el.getBoundingClientRect();
                if (rect.top < window.innerHeight && rect.bottom > 0) {
                    el.classList.add('revealed');
                }
            });
        }, 50);

        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, [paginatedMembers.length]);

    const headerContent = (
        <header className="h-16 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
                    <span className="text-slate-400 uppercase tracking-wider text-[11px] font-bold">
                        PANEL PENGURUS
                    </span>
                    <span className="text-slate-300">/</span>
                    <Link
                        href={route('admin.dashboard')}
                        className="text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1.5"
                    >
                        <Home className="size-4" />
                        <span>Dashboard</span>
                    </Link>
                    <span className="text-slate-300">/</span>
                    <span className="text-[#0058bd] font-semibold flex items-center gap-1.5">
                        <UserCheck className="size-4" />
                        <span>Verifikasi Sensus</span>
                    </span>
                </div>
            </div>

            <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
                <div className="relative w-full">
                    <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama anggota, nomor WA, sektor, kota rantau..."
                        className="w-full pl-9 pr-4 py-1.5 bg-[#f8f9ff] rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0058bd] focus:border-transparent transition-all"
                    />
                </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Realtime Sync</span>
                </div>

                <button
                    type="button"
                    onClick={() => handleStatusFilterChange('PENDING')}
                    title={counts.pending > 0 ? `${counts.pending} sensus menunggu verifikasi` : 'Tidak ada antrean pending'}
                    className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                    <Bell className="size-5" />
                    {counts.pending > 0 && (
                        <span className="absolute top-1.5 right-1.5 size-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
                    )}
                </button>

                <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 text-[#0058bd] text-xs font-semibold border border-blue-100">
                    <ShieldCheck className="size-4" />
                    <span>BPH & Administrator</span>
                </div>

                <div className="h-6 w-[1px] bg-slate-200 mx-1 hidden sm:block"></div>

                <div className="flex items-center gap-2 pl-1 cursor-default shrink-0">
                    <div className="size-8 rounded-full bg-[#0058bd] text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs shrink-0">
                        {currentUser.name ? currentUser.name.slice(0, 2) : 'AD'}
                    </div>
                    <span className="hidden sm:inline text-xs font-semibold text-slate-800 truncate max-w-[120px]">
                        {currentUser.name}
                    </span>
                </div>
            </div>
        </header>
    );

    return (
        <AdminLayout activeMenu="sensus" header={headerContent}>
            <Head title="Verifikasi Sensus Anggota - Panel BPH PPGT Jemaat Batakan" />

            <style>{`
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

                .reveal-delay-100.revealed { transition-delay: 150ms; }
                .reveal-delay-200.revealed { transition-delay: 300ms; }
                .reveal-delay-300.revealed { transition-delay: 450ms; }
                .reveal-delay-400.revealed { transition-delay: 600ms; }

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

            {toast.show && (
                <div
                    className={`fixed top-5 right-5 z-[9999] transition-all duration-300 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-white font-semibold text-xs sm:text-sm max-w-md animate-in slide-in-from-top-4 ${
                        toast.type === 'emerald'
                            ? 'bg-emerald-600 border-emerald-500'
                            : toast.type === 'rose'
                            ? 'bg-rose-600 border-rose-500'
                            : 'bg-[#0058bd] border-blue-500'
                    }`}
                >
                    {toast.type === 'emerald' ? (
                        <CheckCircle2 className="size-5 shrink-0" />
                    ) : toast.type === 'rose' ? (
                        <AlertCircle className="size-5 shrink-0" />
                    ) : (
                        <BadgeCheck className="size-5 shrink-0" />
                    )}
                    <div className="flex-1">
                        <p className="font-bold">{toast.title}</p>
                        <p className="text-xs opacity-90 mt-0.5">{toast.message}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setToast((prev) => ({ ...prev, show: false }))}
                        className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
                    >
                        <X className="size-4" />
                    </button>
                </div>
            )}

            <div className="space-y-6 max-w-7xl mx-auto">
                {/* 1. TOP HEADER BANNER TITLE */}
                <div className="reveal-from-left flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="flex items-center gap-3.5">
                        <div className="p-3 rounded-2xl bg-blue-50 text-[#0058bd] border border-blue-100 flex items-center justify-center shrink-0">
                            <UserCheck className="size-6 text-[#0058bd]" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                    Verifikasi Sensus Anggota PPGT
                                </h1>
                                <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#0058bd] border border-blue-200">
                                    BPH Panel
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                Tinjau berkas sensus anggota, setujui keanggotaan (aktifasi otomatis roster lokal), atau minta revisi.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 print:hidden">
                        <button
                            type="button"
                            onClick={handleExportCsv}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        >
                            <FileSpreadsheet className="size-4 text-emerald-600" />
                            <span>Unduh CSV</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        >
                            <Printer className="size-4 text-[#0058bd]" />
                            <span>Cetak Rekap</span>
                        </button>
                    </div>
                </div>

                {/* 2. FOUR CORE STATISTICAL METRIC CARDS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="reveal-on-scroll reveal-delay-100 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-300 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 relative overflow-hidden">
                        
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Menunggu Verifikasi
                            </span>
                            <span className="size-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center">
                                <Hourglass className="size-4.5" />
                            </span>
                        </div>
                        <div className="space-y-1">
                            <div className="text-3xl font-extrabold text-slate-800 tracking-tight">
                                {counts.pending}{' '}
                                <span className="text-sm font-medium text-slate-500">Berkas</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-amber-700 font-semibold border-t border-slate-100 pt-2">
                                {counts.pending > 0 ? (
                                    <>
                                        <span className="size-2 rounded-full bg-amber-500 animate-ping"></span>
                                        <span>Butuh review BPH segera</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="size-3.5 text-emerald-600" />
                                        <span className="text-emerald-600">Antrean pending kosong</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-200 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 relative overflow-hidden">
                       
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Telah Disetujui
                            </span>
                            <span className="size-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center">
                                <CheckCircle2 className="size-4.5" />
                            </span>
                        </div>
                        <div className="space-y-1">
                            <div className="text-3xl font-extrabold text-slate-800 tracking-tight">
                                {counts.approved}{' '}
                                <span className="text-sm font-medium text-slate-500">Pemuda</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold border-t border-slate-100 pt-2">
                                <Check className="size-3.5" />
                                <span>Terverifikasi resmi BPH</span>
                            </div>
                        </div>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-300 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-rose-300 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 relative overflow-hidden">
                        
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Perlu Revisi
                            </span>
                            <span className="size-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/60 flex items-center justify-center">
                                <AlertCircle className="size-4.5" />
                            </span>
                        </div>
                        <div className="space-y-1">
                            <div className="text-3xl font-extrabold text-slate-800 tracking-tight">
                                {counts.revision}{' '}
                                <span className="text-sm font-medium text-slate-500">Berkas</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-rose-600 font-semibold border-t border-slate-100 pt-2">
                                <RotateCcw className="size-3.5" />
                                <span>Catatan koreksi terkirim</span>
                            </div>
                        </div>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-400 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 relative overflow-hidden">
                        
                        <div className="flex items-center justify-between pb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Rasio Domisili
                            </span>
                            <span className="size-9 rounded-xl bg-blue-50 text-[#0058bd] border border-blue-200/60 flex items-center justify-center">
                                <PieChart className="size-4.5" />
                            </span>
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-baseline gap-2">
                                <span className="text-2xl font-extrabold text-[#0058bd]">
                                    {counts.lokalPercent}% <span className="text-xs font-semibold text-slate-500">Lokal</span>
                                </span>
                                <span className="text-slate-300">/</span>
                                <span className="text-2xl font-extrabold text-amber-600">
                                    {counts.perantauPercent}% <span className="text-xs font-semibold text-slate-500">Rantau</span>
                                </span>
                            </div>
                            <div className="text-xs text-slate-500 border-t border-slate-100 pt-2 truncate">
                                {counts.lokal} Lokal Batakan • {counts.perantau} Diaspora
                            </div>
                        </div>
                    </div>
                </div>

                {/* Mobile Search Input */}
                <div className="md:hidden bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="relative w-full">
                        <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari nama, WA, sektor, kota rantau..."
                            className="w-full pl-9 pr-4 py-1.5 bg-[#f8f9ff] rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0058bd]"
                        />
                    </div>
                </div>

                {/* 3. FILTER CONTROLS & MASS ACTIONS */}
                <div className="reveal-on-scroll reveal-delay-100 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
                    <div className="flex flex-wrap items-center gap-1.5 bg-[#f8f9ff] p-1 rounded-xl border border-slate-200/70">
                        <button
                            type="button"
                            onClick={() => handleStatusFilterChange('ALL')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                statusFilter === 'ALL'
                                    ? 'bg-white text-[#0058bd] shadow-xs font-bold border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Semua Status <span className="ml-1 text-[11px] opacity-75">({counts.total})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleStatusFilterChange('PENDING')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                                statusFilter === 'PENDING'
                                    ? 'bg-white text-amber-700 shadow-xs font-bold border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <span>Menunggu</span>
                            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                {counts.pending}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleStatusFilterChange('REVISION')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                statusFilter === 'REVISION'
                                    ? 'bg-white text-rose-700 shadow-xs font-bold border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Perlu Revisi <span className="ml-1 text-[11px] opacity-75">({counts.revision})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleStatusFilterChange('APPROVED')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                statusFilter === 'APPROVED'
                                    ? 'bg-white text-emerald-700 shadow-xs font-bold border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Telah Disetujui <span className="ml-1 text-[11px] opacity-75">({counts.approved})</span>
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-[#f8f9ff] text-xs font-medium text-slate-700">
                            <MapPin className="size-3.5 text-slate-400 shrink-0" />
                            <select
                                aria-label="Filter kategori domisili"
                                value={domisiliFilter}
                                onChange={(e) => handleDomisiliFilterChange(e.target.value as DomisiliFilterKey)}
                                className="bg-transparent border-0 text-xs font-semibold text-slate-800 focus:ring-0 p-0 pr-6 cursor-pointer"
                            >
                                <option value="ALL">Semua Domisili</option>
                                <option value="LOKAL">Lokal Batakan</option>
                                <option value="PERANTAU">Perantau (Diaspora)</option>
                            </select>
                        </div>

                        {selectedIds.size > 0 && (
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleBulkApprove}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                            >
                                <CheckCircle2 className="size-3.5" />
                                <span>Setujui {selectedIds.size} Terpilih</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* 4. VERIFICATION QUEUE TABLE */}
                <div className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-white">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-blue-50 text-[#0058bd]">
                                <Users className="size-5" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-base sm:text-lg font-bold text-slate-900">
                                        Daftar Antrean Berkas Sensus
                                    </h2>
                                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#0058bd] border border-blue-100">
                                        {members.length} Tampil
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500">
                                    Klik nama anggota atau tombol Review Detail untuk memeriksa profil lengkap & mengambil keputusan.
                                </p>
                            </div>
                        </div>

                        {selectedIds.size > 0 && (
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                {selectedIds.size} Berkas Tercentang
                            </span>
                        )}
                    </div>

                    <div className="overflow-x-auto w-full">
                        <table className="w-full text-left text-sm min-w-[850px]">
                            <thead className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="p-4 w-12 text-center whitespace-nowrap print:hidden">
                                        <input
                                            type="checkbox"
                                            checked={
                                                paginatedMembers.length > 0 &&
                                                paginatedMembers.every((m) => selectedIds.has(m.id))
                                            }
                                            onChange={(e) => handleToggleSelectAll(e.target.checked)}
                                            className="rounded border-slate-300 text-[#0058bd] focus:ring-[#0058bd] size-4 cursor-pointer"
                                            title="Pilih Semua"
                                        />
                                    </th>
                                    <th className="px-4 py-3 whitespace-nowrap">Data Anggota Pemuda</th>
                                    <th className="px-4 py-3 whitespace-nowrap">Kategori & Domisili</th>
                                    <th className="px-4 py-3 whitespace-nowrap">Kontak WhatsApp</th>
                                    <th className="px-4 py-3 whitespace-nowrap">Minat & Talenta</th>
                                    <th className="px-4 py-3 whitespace-nowrap">Status Verifikasi</th>
                                    <th className="px-5 py-3 text-right whitespace-nowrap print:hidden">Aksi Keputusan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {paginatedMembers.length > 0 ? (
                                    paginatedMembers.map((item) => {
                                        const isSelected = selectedIds.has(item.id);

                                        return (
                                            <tr
                                                key={item.id}
                                                className={`hover:bg-slate-50/70 transition-colors ${
                                                    isSelected ? 'bg-blue-50/30' : ''
                                                }`}
                                            >
                                                <td className="p-4 text-center whitespace-nowrap print:hidden">
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => handleToggleRow(item.id)}
                                                        className="rounded border-slate-300 text-[#0058bd] focus:ring-[#0058bd] size-4 cursor-pointer"
                                                    />
                                                </td>

                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <div className="flex items-center gap-3">
                                                        {item.avatar ? (
                                                            <img
                                                                src={item.avatar}
                                                                alt={item.name}
                                                                className="size-10 rounded-full object-cover border border-slate-200 shrink-0"
                                                            />
                                                        ) : (
                                                            <div
                                                                className={`size-10 rounded-full font-bold text-xs flex items-center justify-center shrink-0 border ${
                                                                    item.categoryType === 'lokal'
                                                                        ? 'bg-blue-100 text-[#0058bd] border-blue-200'
                                                                        : 'bg-amber-100 text-amber-800 border-amber-200'
                                                                }`}
                                                            >
                                                                {item.name
                                                                    .split(' ')
                                                                    .map((n) => n[0])
                                                                    .join('')
                                                                    .slice(0, 2)
                                                                    .toUpperCase()}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => openMemberModal(item.id)}
                                                                className="font-bold text-slate-900 text-sm hover:text-[#0058bd] transition-colors text-left cursor-pointer whitespace-nowrap block"
                                                            >
                                                                {item.name}
                                                            </button>
                                                            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 whitespace-nowrap">
                                                                <span>{item.regId}</span>
                                                                <span>•</span>
                                                                <span>
                                                                    {item.age} ({item.genderCode})
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap border shrink-0 w-max ${
                                                                item.categoryType === 'lokal'
                                                                    ? 'bg-[#f0fdf4] text-[#166534] border-[#bbf7d0]'
                                                                    : 'bg-[#f0f9ff] text-[#075985] border-[#bae6fd]'
                                                            }`}
                                                        >
                                                            <span
                                                                className={`size-1.5 rounded-full shrink-0 ${
                                                                    item.categoryType === 'lokal'
                                                                        ? 'bg-emerald-600'
                                                                        : 'bg-sky-600'
                                                                }`}
                                                            ></span>
                                                            <span>{item.domisiliType}</span>
                                                        </span>
                                                        <span className="text-[11px] text-slate-500 font-medium">
                                                            {item.categoryType === 'lokal'
                                                                ? item.sector
                                                                : `${item.overseasCity || 'Luar Kota'} (${item.sector})`}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs">
                                                    <div className="flex items-center gap-1.5 text-slate-800 font-semibold">
                                                        <Phone className="size-3 text-emerald-600 shrink-0" />
                                                        <span>{item.phone}</span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-400 font-sans truncate max-w-[170px] mt-0.5">
                                                        {item.email}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <div className="flex flex-wrap gap-1 max-w-xs">
                                                        {item.talents.length > 0 ? (
                                                            <>
                                                                {item.talents.slice(0, 2).map((t, idx) => (
                                                                    <span
                                                                        key={idx}
                                                                        className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-[#0058bd] border border-blue-100 whitespace-nowrap"
                                                                    >
                                                                        {t}
                                                                    </span>
                                                                ))}
                                                                {item.talents.length > 2 && (
                                                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                                                                        +{item.talents.length - 2}
                                                                    </span>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 italic">
                                                                Belum memilih talenta
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    {item.status === 'PENDING' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap shrink-0">
                                                            <span className="size-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                                            <span>Menunggu Review</span>
                                                        </span>
                                                    ) : item.status === 'APPROVED' ? (
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0 w-max">
                                                                <Check className="size-3 text-emerald-600" />
                                                                <span>Disetujui</span>
                                                            </span>
                                                            {item.isEligibleForDuty && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 w-max">
                                                                    <Sparkles className="size-3 text-purple-600" />
                                                                    <span>Siap Tugas Roster</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap shrink-0 w-max">
                                                                <AlertCircle className="size-3 text-rose-600" />
                                                                <span>Perlu Revisi</span>
                                                            </span>
                                                            {item.rejectionReason && (
                                                                <span
                                                                    title={item.rejectionReason}
                                                                    className="text-[10px] text-rose-600 italic truncate max-w-[160px]"
                                                                >
                                                                    "{item.rejectionReason}"
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-5 py-3.5 text-right whitespace-nowrap print:hidden">
                                                    <div className="inline-flex items-center justify-end gap-1.5 shrink-0">
                                                        {item.status !== 'APPROVED' && (
                                                            <button
                                                                type="button"
                                                                disabled={isSubmitting}
                                                                onClick={() =>
                                                                    handleApprove(item, item.categoryType === 'lokal')
                                                                }
                                                                title="Setujui cepat"
                                                                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                                            >
                                                                <Check className="size-3.5 shrink-0" />
                                                                <span>Approve</span>
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => openMemberModal(item.id)}
                                                            className="px-3 py-1.5 rounded-xl bg-[#0058bd] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                                        >
                                                            <Eye className="size-3.5 shrink-0" />
                                                            <span>Review Detail</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-slate-500 text-xs">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <CheckCircle2 className="size-10 text-emerald-500" />
                                                <p className="font-bold text-slate-800 text-sm">
                                                    {searchQuery || statusFilter !== 'ALL' || domisiliFilter !== 'ALL'
                                                        ? 'Tidak ada data yang sesuai filter'
                                                        : 'Belum ada data sensus anggota'}
                                                </p>
                                                <p className="text-slate-400">
                                                    {searchQuery || statusFilter !== 'ALL' || domisiliFilter !== 'ALL'
                                                        ? 'Coba ubah filter status, domisili, atau kata kunci pencarian.'
                                                        : 'Data sensus yang diisi oleh anggota PPGT akan muncul di sini untuk diverifikasi.'}
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Table Pagination & Summary */}
                    <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 bg-white print:hidden">
                        <div>
                            Menampilkan{' '}
                            <span className="font-bold text-slate-800">{paginatedMembers.length}</span> dari{' '}
                            <span className="font-bold text-slate-800">{members.length}</span> berkas terfilter (total{' '}
                            {counts.total} berkas)
                        </div>
                        {totalPages > 1 && (
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    Sebelumnya
                                </button>
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                                    <button
                                        key={page}
                                        type="button"
                                        onClick={() => setCurrentPage(page)}
                                        className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                                            safePage === page
                                                ? 'bg-[#0058bd] text-white'
                                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        {page}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    disabled={safePage >= totalPages}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:bg-slate-50 disabled:text-slate-400 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    Selanjutnya
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Minimal Admin Footer */}
                <footer className="reveal-on-scroll mt-8 py-4 px-6 border-t border-slate-200/80 bg-white rounded-2xl text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 shadow-xs">
                    <div>
                        © {new Date().getFullYear()} PPGT Jemaat Batakan • Klasis Walenrang Timur. Dilindungi Hak Cipta.
                    </div>
                    <div className="flex items-center gap-4 text-[11px]">
                        <span>Panduan Verifikasi Sensus</span>
                        <span>•</span>
                        <span>Standar Audit e-KTA</span>
                        <span>•</span>
                        <span className="text-emerald-600 font-semibold">Server: Terhubung</span>
                    </div>
                </footer>
            </div>

            {/* ================= MODAL REVIEW & KEPUTUSAN BPH ================= */}
            {isModalOpen && activeMember && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
                        onClick={() => setIsModalOpen(false)}
                    />

                    <div className="relative z-10 bg-white max-w-5xl w-full rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in duration-200 my-auto">
                        {/* Modal Header */}
                        <div className="px-6 py-4 bg-gradient-to-r from-[#0058bd] to-[#004494] text-white flex items-center justify-between flex-shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-white/15 text-white flex items-center justify-center border border-white/20">
                                    <UserCheck className="size-5" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-lg font-bold text-white tracking-tight">
                                            {activeMember.name}
                                        </h2>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                activeMember.status === 'PENDING'
                                                    ? 'bg-amber-400 text-slate-900'
                                                    : activeMember.status === 'APPROVED'
                                                    ? 'bg-emerald-400 text-slate-900'
                                                    : 'bg-rose-400 text-white'
                                            }`}
                                        >
                                            {activeMember.status === 'PENDING'
                                                ? 'Menunggu Review'
                                                : activeMember.status === 'APPROVED'
                                                ? 'Telah Disetujui'
                                                : 'Perlu Revisi'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-blue-100 font-mono mt-0.5">
                                        {activeMember.regId} • Diperbarui {activeMember.submittedAt}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                                title="Tutup Modal (Esc)"
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#f8f9ff]">
                            {/* Left Column: Detail Lengkap Profil Anggota */}
                            <div className="lg:col-span-7 space-y-4">
                                {/* Profil Utama */}
                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start gap-4">
                                    {activeMember.avatar ? (
                                        <img
                                            src={activeMember.avatar}
                                            alt={activeMember.name}
                                            className="size-24 rounded-2xl object-cover border border-slate-200 shrink-0 shadow-xs"
                                        />
                                    ) : (
                                        <div
                                            className={`size-24 rounded-2xl font-bold text-2xl flex items-center justify-center shrink-0 border ${
                                                activeMember.categoryType === 'lokal'
                                                    ? 'bg-blue-100 text-[#0058bd] border-blue-200'
                                                    : 'bg-amber-100 text-amber-800 border-amber-200'
                                            }`}
                                        >
                                            {activeMember.name
                                                .split(' ')
                                                .map((n) => n[0])
                                                .join('')
                                                .slice(0, 2)
                                                .toUpperCase()}
                                        </div>
                                    )}
                                    <div className="flex-1 space-y-1.5 min-w-0 w-full">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                                    activeMember.categoryType === 'lokal'
                                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                        : 'bg-sky-50 text-sky-800 border-sky-200'
                                                }`}
                                            >
                                                {activeMember.domisiliType}
                                            </span>
                                            <span className="text-xs font-mono text-slate-500 font-semibold">
                                                Usia: <strong>{activeMember.age}</strong> ({activeMember.gender})
                                            </span>
                                        </div>
                                        <h3 className="font-extrabold text-slate-900 text-base sm:text-lg pt-0.5 truncate">
                                            {activeMember.name}
                                        </h3>
                                        <p className="text-xs text-slate-600 flex items-center gap-1.5">
                                            <Cake className="size-3.5 text-slate-400 shrink-0" />
                                            <span>Tanggal Lahir: {activeMember.birthDateFormatted}</span>
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                                            <span className="text-[#0058bd] font-mono font-bold flex items-center gap-1.5">
                                                <Phone className="size-3.5 text-emerald-600 shrink-0" />
                                                <span>{activeMember.phone}</span>
                                            </span>
                                            {formatWhatsappLink(activeMember.phone) && (
                                                <a
                                                    href={formatWhatsappLink(activeMember.phone) || '#'}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-[11px] font-semibold text-emerald-700 hover:underline bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200"
                                                >
                                                    Hubungi WA
                                                </a>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                                            <Mail className="size-3.5 text-slate-400 shrink-0" />
                                            <span className="truncate">{activeMember.email}</span>
                                        </p>
                                    </div>
                                </div>

                                {/* Status Penolakan Sebelumnya jika ada */}
                                {activeMember.status === 'REVISION' && activeMember.rejectionReason && (
                                    <div className="bg-rose-50 p-4 rounded-2xl border border-rose-200 flex items-start gap-3">
                                        <AlertCircle className="size-5 text-rose-600 shrink-0 mt-0.5" />
                                        <div className="text-xs text-rose-800">
                                            <p className="font-bold">Catatan Penolakan Saat Ini:</p>
                                            <p className="mt-0.5 leading-relaxed">{activeMember.rejectionReason}</p>
                                        </div>
                                    </div>
                                )}

                                {/* Domisili Batakan & Keluarga */}
                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2 border-b border-slate-100 pb-2">
                                        <MapPin className="size-4 text-[#0058bd]" />
                                        <span>Data Domisili Batakan &amp; Keluarga</span>
                                    </h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        <div>
                                            <span className="text-slate-400 block font-medium">Wilayah Sektor Batakan:</span>
                                            <span className="font-bold text-slate-900">{activeMember.sector}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block font-medium">Nama Orang Tua (Ayah &amp; Ibu):</span>
                                            <span className="font-bold text-slate-900">{activeMember.parents}</span>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <span className="text-slate-400 block font-medium">Alamat Rumah di Batakan:</span>
                                            <span className="text-slate-700 font-medium">{activeMember.address}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Data Khusus Perantau jika categoryType === 'perantau' */}
                                {activeMember.categoryType === 'perantau' && (
                                    <div className="bg-white p-5 rounded-2xl border border-sky-200 shadow-xs space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-sky-800 flex items-center gap-2 border-b border-sky-100 pb-2">
                                            <PlaneTakeoff className="size-4 text-sky-600" />
                                            <span>Informasi Perantauan (Diaspora)</span>
                                        </h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                            <div>
                                                <span className="text-slate-400 block font-medium">Kota Rantau:</span>
                                                <span className="font-bold text-slate-900 flex items-center gap-1 mt-0.5">
                                                    <Building2 className="size-3.5 text-sky-600" />
                                                    <span>{activeMember.overseasCity || '-'}</span>
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-400 block font-medium">Tujuan Merantau:</span>
                                                <span className="font-bold text-slate-900">
                                                    {formatPurpose(activeMember.overseasPurpose)}
                                                </span>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <span className="text-slate-400 block font-medium">Alamat Kos / Domisili Rantau:</span>
                                                <span className="text-slate-700 font-medium">
                                                    {activeMember.overseasAddress || '-'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-400 block font-medium">Gereja di Perantauan:</span>
                                                <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                                                    <Church className="size-3.5 text-slate-400" />
                                                    <span>{activeMember.churchAtOverseas || '-'}</span>
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-400 block font-medium">Rencana Kepulangan:</span>
                                                <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                                                    <Calendar className="size-3.5 text-slate-400" />
                                                    <span>{formatReturnPlan(activeMember.returnPlan)}</span>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Bakat & Kesediaan Pelayanan */}
                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2 border-b border-slate-100 pb-2">
                                        <Music className="size-4 text-[#0058bd]" />
                                        <span>Minat Bakat &amp; Status Pelayanan</span>
                                    </h4>
                                    <div>
                                        <span className="text-xs text-slate-400 block mb-1.5 font-medium">
                                            Talenta Liturgi yang Didaftarkan:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {activeMember.talents.length > 0 ? (
                                                activeMember.talents.map((t, idx) => (
                                                    <span
                                                        key={idx}
                                                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#0058bd] text-xs font-bold border border-blue-200"
                                                    >
                                                        {t}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-xs text-slate-400 italic">
                                                    Belum ada talenta yang dipilih anggota.
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                                        <div>
                                            <span className="text-slate-400 block font-medium">Status Roster Saat Ini:</span>
                                            <span className="font-bold text-slate-800">
                                                {activeMember.isEligibleForDuty ? 'Aktif (Siap Tugas)' : 'Tidak Aktif'}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block font-medium">Total Tugas Terlaksana:</span>
                                            <span className="font-bold text-slate-800">{activeMember.dutyCount} Kali</span>
                                        </div>
                                    </div>
                                    {activeMember.verifiedAt && (
                                        <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                                            Terakhir diproses pada <strong>{activeMember.verifiedAt}</strong>
                                            {activeMember.verifierName && (
                                                <> oleh <strong>{activeMember.verifierName}</strong></>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Right Column: Panel Keputusan BPH */}
                            <div className="lg:col-span-5 space-y-4">
                                {/* CARD AKSI 1: APPROVE */}
                                <div className="bg-white p-5 rounded-2xl border-2 border-emerald-500/50 shadow-xs space-y-4">
                                    <div className="flex items-center gap-2.5 text-emerald-800">
                                        <div className="size-9 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                                            <CheckCircle2 className="size-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-slate-900">
                                                Setujui Berkas (Approve)
                                            </h4>
                                            <p className="text-[11px] text-slate-500">
                                                Ubah status menjadi approved &amp; atur kesiapan roster
                                            </p>
                                        </div>
                                    </div>

                                    {activeMember.categoryType === 'lokal' ? (
                                        <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200/80 space-y-1">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex-1">
                                                    <label
                                                        htmlFor="dutySwitch"
                                                        className="text-xs font-bold text-emerald-950 cursor-pointer block"
                                                    >
                                                        Aktifkan Kesiapan Melayani
                                                    </label>
                                                    <p className="text-[11px] text-emerald-800 leading-snug mt-0.5">
                                                        (is_eligible_for_duty = true) Otomatis aktif untuk anggota lokal agar masuk Fair-Shuffle Roster.
                                                    </p>
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    id="dutySwitch"
                                                    checked={modalDutySwitch}
                                                    onChange={(e) => setModalDutySwitch(e.target.checked)}
                                                    className="rounded text-[#0058bd] focus:ring-[#0058bd] size-5 mt-0.5 cursor-pointer"
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="p-3.5 bg-sky-50 rounded-xl border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
                                            <strong>Mode Perantau:</strong> Anggota perantau tetap nonaktif dari roster tugas ibadah lokal (<code>is_eligible_for_duty = false</code>) selama berada di perantauan.
                                        </div>
                                    )}

                                    <Button
                                        type="button"
                                        color="primer"
                                        disabled={isSubmitting}
                                        onClick={() => handleApprove(activeMember, modalDutySwitch)}
                                        className="w-full !bg-emerald-600 hover:!bg-emerald-700 shadow-md shadow-emerald-600/20"
                                    >
                                        {isSubmitting ? (
                                            <RefreshCw className="size-4 animate-spin" />
                                        ) : (
                                            <Check className="size-4" />
                                        )}
                                        <span>
                                            {isSubmitting ? 'Memproses...' : 'Setujui Berkas Sensus'}
                                        </span>
                                    </Button>
                                </div>

                                {/* CARD AKSI 2: TOLAK / MINTA REVISI */}
                                <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-xs space-y-3.5">
                                    <div className="flex items-center gap-2.5 text-rose-800">
                                        <div className="size-9 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700 shrink-0">
                                            <AlertCircle className="size-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-bold text-slate-900">
                                                Tolak / Minta Revisi (Reject)
                                            </h4>
                                            <p className="text-[11px] text-slate-500">
                                                Catatan alasan penolakan akan tampil di dashboard anggota
                                            </p>
                                        </div>
                                    </div>

                                    <div>
                                        <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                                            Pilihan Cepat Alasan Penolakan:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[
                                                'Foto profil kurang jelas / bukan pas foto',
                                                'Alamat lengkap Batakan belum sesuai',
                                                'Nama orang tua belum lengkap',
                                                'Data kota/alamat perantauan belum lengkap',
                                            ].map((reason, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => {
                                                        setRejectionReasonInput(reason);
                                                        setRejectionError(null);
                                                    }}
                                                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                                                >
                                                    {reason}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="rejectionReasonInput"
                                            className="text-xs font-bold text-slate-700 block mb-1"
                                        >
                                            Catatan Alasan Penolakan{' '}
                                            <span className="text-rose-500">*</span>
                                        </label>
                                        <textarea
                                            id="rejectionReasonInput"
                                            value={rejectionReasonInput}
                                            onChange={(e) => {
                                                setRejectionReasonInput(e.target.value);
                                                if (rejectionError) setRejectionError(null);
                                            }}
                                            rows={3}
                                            placeholder="Tulis instruksi perbaikan yang jelas agar anggota dapat memperbarui sensus..."
                                            className={`w-full text-xs p-3 rounded-xl border focus:ring-2 focus:ring-rose-500 focus:border-transparent text-slate-800 placeholder:text-slate-400 outline-none transition-all ${
                                                rejectionError
                                                    ? 'border-rose-400 bg-rose-50/40'
                                                    : 'border-slate-200'
                                            }`}
                                        />
                                        {rejectionError && (
                                            <p className="text-[11px] text-rose-600 font-medium mt-1">
                                                {rejectionError}
                                            </p>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isSubmitting}
                                        onClick={() => handleReject(activeMember, rejectionReasonInput)}
                                        className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                                    >
                                        <Send className="size-3.5" />
                                        <span>{isSubmitting ? 'Mengirim...' : 'Tolak & Kirim Catatan Revisi'}</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
                            <div className="text-xs text-slate-500 flex items-center gap-2">
                                <span>Antrean Berkas Aktif:</span>
                                <span className="font-bold text-slate-800">
                                    Berkas {activeMemberIndex + 1} dari {members.length}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={members.length <= 1}
                                    onClick={() => navQueue(-1)}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                    <ArrowLeft className="size-3.5" />
                                    <span>Sebelumnya</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={members.length <= 1}
                                    onClick={() => navQueue(1)}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                    <span>Berikutnya</span>
                                    <ArrowRight className="size-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold ml-2 transition-colors cursor-pointer"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
