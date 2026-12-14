import { ChangeEvent, FormEventHandler, useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import Button from '@/Components/ui/Button/Button';
import Input from '@/Components/ui/Input/Input';
import InputError from '@/Components/InputError';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import {
    MONTH_OPTIONS,
    QUARTER_OPTIONS,
    formatFinanceDate,
    formatRupiah,
} from '@/lib/financeHelpers';
import {
    AlertTriangle,
    ArrowDownCircle,
    ArrowUpCircle,
    Bell,
    Calendar,
    CheckCircle2,
    FileImage,
    FileSpreadsheet,
    Filter,
    Home,
    Lock,
    Pencil,
    Plus,
    Printer,
    Receipt,
    RefreshCw,
    RotateCcw,
    Search,
    Trash2,
    Upload,
    Wallet,
    X,
} from 'lucide-react';

interface LedgerCreator {
    id: number;
    name: string;
}

interface FinancialLedgerItem {
    id: number;
    transaction_date: string;
    type: 'income' | 'expense';
    category: string;
    amount: string | number;
    description: string | null;
    receipt_path: string | null;
    receipt_url: string | null;
    creator?: LedgerCreator | null;
}

interface FinanceSummary {
    overall: {
        total_income: number;
        total_expense: number;
        ending_balance: number;
    };
    period: {
        total_income: number;
        total_expense: number;
        net_balance: number;
        transaction_count: number;
    };
}

interface FinanceFilters {
    month: string;
    quarter: string;
    year: string;
    start_date: string;
    end_date: string;
    type: string;
    category: string;
    search: string;
}

interface AdminFinanceProps {
    transactions: FinancialLedgerItem[];
    summary: FinanceSummary;
    availableYears: string[];
    categoryOptions: {
        income: string[];
        expense: string[];
    };
    allCategories: string[];
    filters: FinanceFilters;
}

export default function AdminFinance({
    transactions = [],
    summary,
    availableYears = [],
    categoryOptions,
    allCategories = [],
    filters,
}: AdminFinanceProps) {
    const { auth, pendingCensusCount } = usePage().props as unknown as {
        auth: { user?: { name?: string; email?: string; role?: string } };
        pendingCensusCount?: number;
    };
    const currentUser = auth?.user;

    const [monthFilter, setMonthFilter] = useState(filters.month || '');
    const [quarterFilter, setQuarterFilter] = useState(filters.quarter || '');
    const [yearFilter, setYearFilter] = useState(filters.year || '');
    const [startDateFilter, setStartDateFilter] = useState(filters.start_date || '');
    const [endDateFilter, setEndDateFilter] = useState(filters.end_date || '');
    const [typeFilter, setTypeFilter] = useState(filters.type || '');
    const [categoryFilter, setCategoryFilter] = useState(filters.category || '');
    const [searchQuery, setSearchQuery] = useState(filters.search || '');

    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isLpjModalOpen, setIsLpjModalOpen] = useState(false);
    const [lpjForm, setLpjForm] = useState({
        report_number: `LPJ-001/PPGT-BTK/${new Date().getFullYear()}`,
        report_title: 'LAPORAN PERTANGGUNGJAWABAN (LPJ) KEUANGAN',
        ketua_name: 'Ketua PPGT Jemaat Batakan',
        bendahara_name: currentUser?.name || 'Bendahara PPGT Jemaat Batakan',
        majelis_name: 'Majelis Gereja Jemaat Batakan',
        save_report: false,
    });
    const [editingItem, setEditingItem] = useState<FinancialLedgerItem | null>(null);
    const [deletingItem, setDeletingItem] = useState<FinancialLedgerItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [receiptPreviewModal, setReceiptPreviewModal] = useState<FinancialLedgerItem | null>(null);
    const [localReceiptPreviewUrl, setLocalReceiptPreviewUrl] = useState<string | null>(null);

    const [toast, setToast] = useState<{ show: boolean; message: string }>({
        show: false,
        message: '',
    });
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const isFirstRenderRef = useRef(true);

    const todayDate = new Date().toISOString().slice(0, 10);

    const form = useForm<{
        transaction_date: string;
        type: 'income' | 'expense';
        category: string;
        amount: string;
        description: string;
        receipt: File | null;
        remove_receipt: boolean;
    }>({
        transaction_date: todayDate,
        type: 'income',
        category: categoryOptions.income[0] || 'Kolekte Ibadah',
        amount: '',
        description: '',
        receipt: null,
        remove_receipt: false,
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
        setMonthFilter(filters.month || '');
        setQuarterFilter(filters.quarter || '');
        setYearFilter(filters.year || '');
        setStartDateFilter(filters.start_date || '');
        setEndDateFilter(filters.end_date || '');
        setTypeFilter(filters.type || '');
        setCategoryFilter(filters.category || '');
        setSearchQuery(filters.search || '');
    }, [
        filters.month,
        filters.quarter,
        filters.year,
        filters.start_date,
        filters.end_date,
        filters.type,
        filters.category,
        filters.search,
    ]);

    useScrollReveal([
        transactions.length,
        monthFilter,
        quarterFilter,
        yearFilter,
        startDateFilter,
        endDateFilter,
        typeFilter,
        categoryFilter,
        searchQuery,
    ]);

    const applyServerFilters = (next: Partial<FinanceFilters>) => {
        const merged: FinanceFilters = {
            month: next.month ?? monthFilter,
            quarter: next.quarter ?? quarterFilter,
            year: next.year ?? yearFilter,
            start_date: next.start_date ?? startDateFilter,
            end_date: next.end_date ?? endDateFilter,
            type: next.type ?? typeFilter,
            category: next.category ?? categoryFilter,
            search: next.search ?? searchQuery,
        };

        router.get(
            route('admin.finance.index'),
            {
                month: merged.month || undefined,
                quarter: merged.quarter || undefined,
                year: merged.year || undefined,
                start_date: merged.start_date || undefined,
                end_date: merged.end_date || undefined,
                type: merged.type || undefined,
                category: merged.category || undefined,
                search: merged.search.trim() || undefined,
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
                applyServerFilters({ search: searchQuery });
            }
        }, 320);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    useEffect(() => {
        return () => {
            if (localReceiptPreviewUrl) {
                URL.revokeObjectURL(localReceiptPreviewUrl);
            }
        };
    }, [localReceiptPreviewUrl]);

    const resetAllFilters = () => {
        setMonthFilter('');
        setQuarterFilter('');
        setYearFilter('');
        setStartDateFilter('');
        setEndDateFilter('');
        setTypeFilter('');
        setCategoryFilter('');
        setSearchQuery('');
        applyServerFilters({
            month: '',
            quarter: '',
            year: '',
            start_date: '',
            end_date: '',
            type: '',
            category: '',
            search: '',
        });
    };

    const hasActiveFilter = Boolean(
        monthFilter ||
            quarterFilter ||
            yearFilter ||
            startDateFilter ||
            endDateFilter ||
            typeFilter ||
            categoryFilter ||
            searchQuery.trim(),
    );

    const activeExportQueryParams = {
        month: monthFilter || undefined,
        quarter: quarterFilter || undefined,
        year: yearFilter || undefined,
        start_date: startDateFilter || undefined,
        end_date: endDateFilter || undefined,
        type: typeFilter || undefined,
        category: categoryFilter || undefined,
        search: searchQuery.trim() || undefined,
    };

    const excelExportUrl = route('admin.finance.export.excel', activeExportQueryParams);

    const handleDownloadLpjPdf: FormEventHandler = (e) => {
        e.preventDefault();
        const url = route('admin.finance.export.pdf', {
            ...activeExportQueryParams,
            report_number: lpjForm.report_number.trim() || undefined,
            report_title: lpjForm.report_title.trim() || undefined,
            ketua_name: lpjForm.ketua_name.trim() || undefined,
            bendahara_name: lpjForm.bendahara_name.trim() || undefined,
            majelis_name: lpjForm.majelis_name.trim() || undefined,
            save_report: lpjForm.save_report ? 1 : undefined,
        });
        window.open(url, '_blank', 'noopener');
        setIsLpjModalOpen(false);
        showToast('Surat LPJ Keuangan PDF sedang diunduh.');
    };

    const openCreateModal = () => {
        setEditingItem(null);
        if (localReceiptPreviewUrl) {
            URL.revokeObjectURL(localReceiptPreviewUrl);
            setLocalReceiptPreviewUrl(null);
        }
        form.clearErrors();
        form.setData({
            transaction_date: todayDate,
            type: 'income',
            category: categoryOptions.income[0] || 'Kolekte Ibadah',
            amount: '',
            description: '',
            receipt: null,
            remove_receipt: false,
        });
        setIsFormModalOpen(true);
    };

    const openEditModal = (item: FinancialLedgerItem) => {
        setEditingItem(item);
        if (localReceiptPreviewUrl) {
            URL.revokeObjectURL(localReceiptPreviewUrl);
            setLocalReceiptPreviewUrl(null);
        }
        form.clearErrors();
        form.setData({
            transaction_date: item.transaction_date.slice(0, 10),
            type: item.type,
            category: item.category,
            amount: String(parseFloat(String(item.amount))),
            description: item.description || '',
            receipt: null,
            remove_receipt: false,
        });
        setIsFormModalOpen(true);
    };

    const closeFormModal = () => {
        setIsFormModalOpen(false);
        setEditingItem(null);
        if (localReceiptPreviewUrl) {
            URL.revokeObjectURL(localReceiptPreviewUrl);
            setLocalReceiptPreviewUrl(null);
        }
        form.reset();
        form.clearErrors();
    };

    const handleTypeChangeInForm = (nextType: 'income' | 'expense') => {
        const list = nextType === 'income' ? categoryOptions.income : categoryOptions.expense;
        const shouldResetCategory = !list.includes(form.data.category);
        form.setData((prev) => ({
            ...prev,
            type: nextType,
            category: shouldResetCategory ? list[0] || '' : prev.category,
        }));
    };

    const handleReceiptFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (localReceiptPreviewUrl) {
            URL.revokeObjectURL(localReceiptPreviewUrl);
            setLocalReceiptPreviewUrl(null);
        }
        if (file) {
            setLocalReceiptPreviewUrl(URL.createObjectURL(file));
        }
        form.setData((prev) => ({
            ...prev,
            receipt: file,
            remove_receipt: false,
        }));
    };

    const handleSubmitForm: FormEventHandler = (e) => {
        e.preventDefault();

        if (editingItem) {
            form.transform((data) => ({
                ...data,
                _method: 'put',
                remove_receipt: data.remove_receipt ? 1 : 0,
            }));
            form.post(route('admin.finance.update', editingItem.id), {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    closeFormModal();
                    showToast('Transaksi kas berhasil diperbarui.');
                },
            });
            return;
        }

        form.transform((data) => data);
        form.post(route('admin.finance.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                closeFormModal();
                showToast('Transaksi kas baru berhasil dicatat.');
            },
        });
    };

    const handleConfirmDelete = () => {
        if (!deletingItem) {
            return;
        }
        setIsDeleting(true);
        router.delete(route('admin.finance.destroy', deletingItem.id), {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingItem(null);
                showToast('Transaksi kas dan bukti nota berhasil dihapus.');
            },
            onFinish: () => setIsDeleting(false),
        });
    };

    const activeCategoryList =
        form.data.type === 'income' ? categoryOptions.income : categoryOptions.expense;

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
                            Keuangan &amp; Kas
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
            </div>

            <div className="relative hidden sm:block w-64 lg:w-80">
                <Input
                    id="admin-finance-navbar-search"
                    name="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placehoder="Cari kategori atau keterangan transaksi..."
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
                        {currentUser?.name?.charAt(0)?.toUpperCase() || 'B'}
                    </div>
                    <div className="hidden xl:block text-left">
                        <p className="text-xs font-extrabold text-slate-800 leading-tight truncate max-w-[140px]">
                            {currentUser?.name || 'Bendahara / BPH'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">Admin &amp; Bendahara</p>
                    </div>
                </div>
            </div>
        </header>
    );

    return (
        <AdminLayout activeMenu="keuangan" header={TopNavBar}>
            <Head title="Buku Kas & Transaksi Keuangan - Panel BPH PPGT" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Header & Action */}
                <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#3A86FF] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                            <Wallet className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Buku Kas Digital PPGT
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                Pencatatan kolekte ibadah, iuran, donasi, dan pengeluaran organisasi beserta bukti nota terproteksi.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <a
                            href={excelExportUrl}
                            download
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors"
                        >
                            <FileSpreadsheet className="w-4 h-4" />
                            <span>Unduh Excel</span>
                        </a>
                        <button
                            type="button"
                            onClick={() => setIsLpjModalOpen(true)}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                        >
                            <Printer className="w-4 h-4" />
                            <span>Cetak LPJ PDF</span>
                        </button>
                        <div className="w-auto">
                            <Button type="button" color="primer" onClick={openCreateModal}>
                                <Plus className="w-4 h-4" />
                                <span>Catat Transaksi</span>
                            </Button>
                        </div>
                    </div>
                </section>

                {/* 3 Kartu Kalkulasi Saldo Otomatis */}
                <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2 hover:border-blue-300 transition-colors">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Saldo Kas Akhir
                            </span>
                            <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                <Wallet className="w-4 h-4" />
                            </span>
                        </div>
                        <p className="text-2xl font-extrabold text-slate-900 tracking-tight">
                            {formatRupiah(summary.overall.ending_balance)}
                        </p>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                            <span>Selisih periode filter:</span>
                            <span
                                className={`font-bold ${
                                    summary.period.net_balance >= 0
                                        ? 'text-emerald-600'
                                        : 'text-rose-600'
                                }`}
                            >
                                {summary.period.net_balance >= 0 ? '+' : ''}
                                {formatRupiah(summary.period.net_balance)}
                            </span>
                        </div>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2 hover:border-emerald-300 transition-colors">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Total Pemasukan
                            </span>
                            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                <ArrowDownCircle className="w-4 h-4" />
                            </span>
                        </div>
                        <p className="text-2xl font-extrabold text-emerald-700 tracking-tight">
                            {formatRupiah(summary.overall.total_income)}
                        </p>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                            <span>Pemasukan periode filter:</span>
                            <span className="font-bold text-emerald-700">
                                {formatRupiah(summary.period.total_income)}
                            </span>
                        </div>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-300 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2 hover:border-rose-300 transition-colors">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Total Pengeluaran
                            </span>
                            <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                <ArrowUpCircle className="w-4 h-4" />
                            </span>
                        </div>
                        <p className="text-2xl font-extrabold text-rose-700 tracking-tight">
                            {formatRupiah(summary.overall.total_expense)}
                        </p>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                            <span>Pengeluaran periode filter:</span>
                            <span className="font-bold text-rose-700">
                                {formatRupiah(summary.period.total_expense)}
                            </span>
                        </div>
                    </div>
                </section>

                {/* Filter Bar */}
                <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                    <div className="sm:hidden">
                        <Input
                            id="admin-finance-mobile-search"
                            name="search_mobile"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placehoder="Cari kategori atau keterangan..."
                            icon={<Search className="w-4 h-4 text-slate-400" />}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
                        <div>
                            <label
                                htmlFor="finance-month-filter"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Bulan
                            </label>
                            <select
                                id="finance-month-filter"
                                value={monthFilter}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setMonthFilter(val);
                                    setQuarterFilter('');
                                    setStartDateFilter('');
                                    setEndDateFilter('');
                                    applyServerFilters({
                                        month: val,
                                        quarter: '',
                                        start_date: '',
                                        end_date: '',
                                    });
                                }}
                                className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                            >
                                <option value="">Semua Bulan</option>
                                {MONTH_OPTIONS.map((m) => (
                                    <option key={m.value} value={m.value}>
                                        {m.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="finance-quarter-filter"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Triwulan
                            </label>
                            <select
                                id="finance-quarter-filter"
                                value={quarterFilter}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setQuarterFilter(val);
                                    setMonthFilter('');
                                    setStartDateFilter('');
                                    setEndDateFilter('');
                                    applyServerFilters({
                                        quarter: val,
                                        month: '',
                                        start_date: '',
                                        end_date: '',
                                    });
                                }}
                                className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                            >
                                <option value="">Semua Triwulan</option>
                                {QUARTER_OPTIONS.map((q) => (
                                    <option key={q.value} value={q.value}>
                                        {q.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="finance-year-filter"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Tahun
                            </label>
                            <select
                                id="finance-year-filter"
                                value={yearFilter}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setYearFilter(val);
                                    setStartDateFilter('');
                                    setEndDateFilter('');
                                    applyServerFilters({
                                        year: val,
                                        start_date: '',
                                        end_date: '',
                                    });
                                }}
                                className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                            >
                                <option value="">Semua Tahun</option>
                                {availableYears.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="finance-start-date"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Dari Tanggal
                            </label>
                            <input
                                id="finance-start-date"
                                type="date"
                                value={startDateFilter}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setStartDateFilter(val);
                                    setMonthFilter('');
                                    setQuarterFilter('');
                                    setYearFilter('');
                                    applyServerFilters({
                                        start_date: val,
                                        month: '',
                                        quarter: '',
                                        year: '',
                                    });
                                }}
                                className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="finance-end-date"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Sampai Tanggal
                            </label>
                            <input
                                id="finance-end-date"
                                type="date"
                                value={endDateFilter}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setEndDateFilter(val);
                                    setMonthFilter('');
                                    setQuarterFilter('');
                                    setYearFilter('');
                                    applyServerFilters({
                                        end_date: val,
                                        month: '',
                                        quarter: '',
                                        year: '',
                                    });
                                }}
                                className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="finance-type-filter"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Jenis Arus Kas
                            </label>
                            <select
                                id="finance-type-filter"
                                value={typeFilter}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setTypeFilter(val);
                                    applyServerFilters({ type: val });
                                }}
                                className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                            >
                                <option value="">Semua Jenis</option>
                                <option value="income">Pemasukan</option>
                                <option value="expense">Pengeluaran</option>
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="finance-category-filter"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Kategori
                            </label>
                            <div className="flex items-center gap-2">
                                <select
                                    id="finance-category-filter"
                                    value={categoryFilter}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setCategoryFilter(val);
                                        applyServerFilters({ category: val });
                                    }}
                                    className="w-full px-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 font-medium focus:outline-none focus:border-[#3A86FF]"
                                >
                                    <option value="">Semua Kategori</option>
                                    {allCategories.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                                {hasActiveFilter && (
                                    <button
                                        type="button"
                                        onClick={resetAllFilters}
                                        title="Reset semua filter"
                                        className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 shrink-0 cursor-pointer"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Tabel Transaksi Keuangan */}
                <section className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Filter className="w-4 h-4 text-[#3A86FF]" />
                            <h3 className="text-base font-bold text-slate-900">
                                Riwayat Transaksi Kas ({transactions.length})
                            </h3>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                            <Lock className="w-3.5 h-3.5 text-amber-500" />
                            Nota tersimpan di private storage
                        </span>
                    </div>

                    {transactions.length === 0 ? (
                        <div className="p-12 text-center space-y-2">
                            <Receipt className="w-11 h-11 text-slate-300 mx-auto" />
                            <p className="text-sm font-bold text-slate-800">
                                {hasActiveFilter
                                    ? 'Tidak ada transaksi yang sesuai filter'
                                    : 'Belum ada transaksi kas yang dicatat'}
                            </p>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                                {hasActiveFilter
                                    ? 'Ubah rentang tanggal, bulan, atau kategori untuk melihat catatan lainnya.'
                                    : 'Klik tombol "Catat Transaksi" untuk mulai mencatat pemasukan kolekte atau pengeluaran kegiatan.'}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                                    <tr>
                                        <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                                        <th className="px-4 py-3.5 whitespace-nowrap">Jenis</th>
                                        <th className="px-4 py-3.5 whitespace-nowrap">Kategori</th>
                                        <th className="px-4 py-3.5">Keterangan</th>
                                        <th className="px-4 py-3.5 whitespace-nowrap text-right">
                                            Nominal
                                        </th>
                                        <th className="px-4 py-3.5 whitespace-nowrap text-center">
                                            Bukti Nota
                                        </th>
                                        <th className="px-4 py-3.5 whitespace-nowrap text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {transactions.map((item) => {
                                        const isIncome = item.type === 'income';
                                        return (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-blue-50/30 transition-colors"
                                            >
                                                <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-slate-700">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                                        {formatFinanceDate(item.transaction_date)}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                                            isIncome
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                        }`}
                                                    >
                                                        {isIncome ? 'Pemasukan' : 'Pengeluaran'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-slate-800">
                                                    {item.category}
                                                </td>
                                                <td className="px-4 py-3.5 min-w-[200px] max-w-xs">
                                                    <p className="text-slate-700 font-medium line-clamp-2">
                                                        {item.description || '-'}
                                                    </p>
                                                    {item.creator?.name && (
                                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                                            Dicatat oleh: {item.creator.name}
                                                        </p>
                                                    )}
                                                </td>
                                                <td
                                                    className={`px-4 py-3.5 whitespace-nowrap text-right font-extrabold ${
                                                        isIncome
                                                            ? 'text-emerald-700'
                                                            : 'text-rose-700'
                                                    }`}
                                                >
                                                    {isIncome ? '+' : '-'}
                                                    {formatRupiah(item.amount)}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-center">
                                                    {item.receipt_url ? (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setReceiptPreviewModal(item)
                                                            }
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#3A86FF] font-semibold cursor-pointer transition-colors"
                                                        >
                                                            <FileImage className="w-3.5 h-3.5" />
                                                            <span>Lihat Nota</span>
                                                        </button>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400">
                                                            Tanpa nota
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            title="Edit transaksi"
                                                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#3A86FF] hover:border-blue-200 cursor-pointer transition-colors"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeletingItem(item)}
                                                            title="Hapus transaksi"
                                                            className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 cursor-pointer transition-colors"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>

            {/* Modal Tambah / Edit Transaksi */}
            {isFormModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    {editingItem
                                        ? 'Edit Transaksi Keuangan'
                                        : 'Catat Transaksi Kas Baru'}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Saldo akhir dihitung otomatis setelah transaksi disimpan.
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
                            {/* Jenis Pemasukan / Pengeluaran */}
                            <div>
                                <span className="block text-xs font-semibold text-slate-800 mb-1.5">
                                    Jenis Transaksi <span className="text-rose-500">*</span>
                                </span>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => handleTypeChangeInForm('income')}
                                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                                            form.data.type === 'income'
                                                ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <ArrowDownCircle className="w-4 h-4" />
                                        <span>Pemasukan</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleTypeChangeInForm('expense')}
                                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                                            form.data.type === 'expense'
                                                ? 'bg-rose-50 border-rose-400 text-rose-700'
                                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <ArrowUpCircle className="w-4 h-4" />
                                        <span>Pengeluaran</span>
                                    </button>
                                </div>
                                <InputError message={form.errors.type} className="mt-1" />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label
                                        htmlFor="tx-date"
                                        className="block text-xs font-semibold text-slate-800 mb-1.5"
                                    >
                                        Tanggal Transaksi <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        id="tx-date"
                                        type="date"
                                        required
                                        value={form.data.transaction_date}
                                        onChange={(e) =>
                                            form.setData('transaction_date', e.target.value)
                                        }
                                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#3A86FF]"
                                    />
                                    <InputError
                                        message={form.errors.transaction_date}
                                        className="mt-1"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="tx-category"
                                        className="block text-xs font-semibold text-slate-800 mb-1.5"
                                    >
                                        Kategori <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        id="tx-category"
                                        value={form.data.category}
                                        onChange={(e) => form.setData('category', e.target.value)}
                                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#3A86FF]"
                                    >
                                        {activeCategoryList.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                        {!activeCategoryList.includes(form.data.category) &&
                                            form.data.category && (
                                                <option value={form.data.category}>
                                                    {form.data.category}
                                                </option>
                                            )}
                                    </select>
                                    <InputError message={form.errors.category} className="mt-1" />
                                </div>
                            </div>

                            <div>
                                <Input
                                    id="tx-amount"
                                    type="number"
                                    min="1"
                                    step="1"
                                    required
                                    label="Nominal (Rp)"
                                    placehoder="Contoh: 250000"
                                    value={form.data.amount}
                                    onChange={(e) => form.setData('amount', e.target.value)}
                                    error={form.errors.amount}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="tx-description"
                                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                                >
                                    Keterangan Transaksi
                                </label>
                                <textarea
                                    id="tx-description"
                                    rows={3}
                                    value={form.data.description}
                                    onChange={(e) => form.setData('description', e.target.value)}
                                    placeholder="Contoh: Kolekte Ibadah Pemuda Sektor 2 atau Pembelian konsumsi rapat..."
                                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#3A86FF]"
                                />
                                <InputError message={form.errors.description} className="mt-1" />
                            </div>

                            {/* Upload Foto Nota / Struk */}
                            <div className="space-y-2">
                                <label className="block text-xs font-semibold text-slate-800">
                                    Foto Nota / Struk (Opsional, Private Storage)
                                </label>

                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:border-[#3A86FF] hover:bg-blue-50/30 p-4 text-center cursor-pointer transition-colors"
                                >
                                    <Upload className="w-6 h-6 text-[#3A86FF] mx-auto mb-1.5" />
                                    <p className="text-xs font-bold text-slate-800">
                                        {form.data.receipt
                                            ? form.data.receipt.name
                                            : 'Klik untuk memilih foto nota (JPG, PNG, WebP maks 5 MB)'}
                                    </p>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleReceiptFileChange}
                                        className="hidden"
                                    />
                                </div>
                                <InputError message={form.errors.receipt} className="mt-1" />

                                {(localReceiptPreviewUrl ||
                                    (editingItem?.receipt_url && !form.data.remove_receipt)) && (
                                    <div className="rounded-xl border border-slate-200 p-2.5 flex items-center justify-between gap-3 bg-slate-50">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img
                                                src={
                                                    localReceiptPreviewUrl ||
                                                    editingItem?.receipt_url ||
                                                    ''
                                                }
                                                alt="Pratinjau nota"
                                                className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                                            />
                                            <span className="text-xs font-medium text-slate-700 truncate">
                                                {localReceiptPreviewUrl
                                                    ? 'Nota baru siap diunggah'
                                                    : 'Nota tersimpan saat ini'}
                                            </span>
                                        </div>
                                        {editingItem?.receipt_url && !localReceiptPreviewUrl && (
                                            <button
                                                type="button"
                                                onClick={() => form.setData('remove_receipt', true)}
                                                className="text-xs font-semibold text-rose-600 hover:underline shrink-0 cursor-pointer"
                                            >
                                                Hapus Nota
                                            </button>
                                        )}
                                    </div>
                                )}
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
                                            {editingItem ? 'Simpan Perubahan' : 'Simpan Transaksi'}
                                        </span>
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Preview Bukti Nota */}
            {receiptPreviewModal && receiptPreviewModal.receipt_url && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xs"
                    onClick={() => setReceiptPreviewModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl overflow-hidden max-w-2xl w-full shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-extrabold text-slate-900">
                                    Bukti Nota: {receiptPreviewModal.category}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {formatFinanceDate(receiptPreviewModal.transaction_date)} •{' '}
                                    {formatRupiah(receiptPreviewModal.amount)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setReceiptPreviewModal(null)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
                            <img
                                src={receiptPreviewModal.receipt_url}
                                alt={`Nota ${receiptPreviewModal.category}`}
                                className="max-h-[65vh] w-auto object-contain rounded-xl shadow-md"
                            />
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
                                    Hapus Transaksi Kas?
                                </h3>
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                    Transaksi <strong>{deletingItem.category}</strong> senilai{' '}
                                    <strong>{formatRupiah(deletingItem.amount)}</strong> beserta
                                    bukti nota fisiknya akan dihapus permanen dan saldo akhir akan
                                    dihitung ulang.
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
                                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Transaksi'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Cetak Surat LPJ Keuangan (PDF) */}
            {isLpjModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                    onClick={() => setIsLpjModalOpen(false)}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    Cetak Surat LPJ Keuangan (PDF)
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Menggunakan filter periode yang sedang aktif ({transactions.length}{' '}
                                    transaksi).
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsLpjModalOpen(false)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleDownloadLpjPdf} className="p-6 space-y-4">
                            <div>
                                <Input
                                    id="lpj-report-number"
                                    label="Nomor Surat LPJ"
                                    required
                                    value={lpjForm.report_number}
                                    onChange={(e) =>
                                        setLpjForm((prev) => ({
                                            ...prev,
                                            report_number: e.target.value,
                                        }))
                                    }
                                />
                            </div>

                            <div>
                                <Input
                                    id="lpj-report-title"
                                    label="Judul Surat Laporan"
                                    required
                                    value={lpjForm.report_title}
                                    onChange={(e) =>
                                        setLpjForm((prev) => ({
                                            ...prev,
                                            report_title: e.target.value,
                                        }))
                                    }
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <Input
                                        id="lpj-ketua"
                                        label="Nama Ketua"
                                        value={lpjForm.ketua_name}
                                        onChange={(e) =>
                                            setLpjForm((prev) => ({
                                                ...prev,
                                                ketua_name: e.target.value,
                                            }))
                                        }
                                    />
                                </div>
                                <div>
                                    <Input
                                        id="lpj-bendahara"
                                        label="Nama Bendahara"
                                        value={lpjForm.bendahara_name}
                                        onChange={(e) =>
                                            setLpjForm((prev) => ({
                                                ...prev,
                                                bendahara_name: e.target.value,
                                            }))
                                        }
                                    />
                                </div>
                                <div>
                                    <Input
                                        id="lpj-majelis"
                                        label="Nama Majelis (BPMG)"
                                        value={lpjForm.majelis_name}
                                        onChange={(e) =>
                                            setLpjForm((prev) => ({
                                                ...prev,
                                                majelis_name: e.target.value,
                                            }))
                                        }
                                    />
                                </div>
                            </div>

                            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={lpjForm.save_report}
                                    onChange={(e) =>
                                        setLpjForm((prev) => ({
                                            ...prev,
                                            save_report: e.target.checked,
                                        }))
                                    }
                                    className="mt-0.5 rounded border-slate-300 text-[#3A86FF] focus:ring-[#3A86FF]"
                                />
                                <span>
                                    <strong className="block text-slate-900">
                                        Arsipkan laporan ke daftar LPJ Keuangan
                                    </strong>
                                    Menyimpan ringkasan periode ini ke tabel{' '}
                                    <code>financial_reports</code> dengan status draft.
                                </span>
                            </label>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setIsLpjModalOpen(false)}
                                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <div className="w-auto">
                                    <Button type="submit" color="primer">
                                        <Printer className="w-4 h-4" />
                                        <span>Unduh Surat LPJ PDF</span>
                                    </Button>
                                </div>
                            </div>
                        </form>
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
