import { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MemberLayout from '@/Layouts/MemberLayout';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { MONTH_OPTIONS, formatFinanceDate, formatRupiah } from '@/lib/financeHelpers';
import { IUser } from '@/types/user';
import {
    ArrowDownCircle,
    ArrowUpCircle,
    BadgeCheck,
    Bell,
    FileCheck2,
    Home,
    RotateCcw,
    ShieldCheck,
    User,
    Wallet,
} from 'lucide-react';

interface CategoryTotal {
    category: string;
    total: number;
}

interface VerifiedReportSummary {
    id: number;
    report_number: string;
    title: string;
    period_start: string;
    period_end: string;
    total_income: number;
    total_expense: number;
    ending_balance: number;
}

interface TransparencySummary {
    ending_balance: number;
    total_income: number;
    total_expense: number;
    period_label: string;
    period_income: number;
    period_expense: number;
    period_net: number;
    income_by_category: CategoryTotal[];
    expense_by_category: CategoryTotal[];
    verified_reports: VerifiedReportSummary[];
}

interface MemberFinanceProps {
    summary: TransparencySummary;
    availableYears: string[];
    filters: {
        month: string;
        year: string;
    };
}

export default function FinanceTransparency({
    summary,
    availableYears = [],
    filters,
}: MemberFinanceProps) {
    const { auth } = usePage().props as unknown as {
        auth: { user: IUser };
    };
    const currentUser = auth?.user;

    const [monthFilter, setMonthFilter] = useState(filters.month || '');
    const [yearFilter, setYearFilter] = useState(filters.year || '');

    useScrollReveal([
        monthFilter,
        yearFilter,
        summary.income_by_category.length,
        summary.expense_by_category.length,
        summary.verified_reports.length,
    ]);

    const applyFilters = (nextMonth: string, nextYear: string) => {
        router.get(
            route('member.finance.index'),
            {
                month: nextMonth || '',
                year: nextYear || '',
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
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
                            Transparansi Kas
                        </span>
                    </div>
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
                        PPGT Jemaat Batakan
                    </h1>
                </div>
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
        <MemberLayout activeMenu="keuangan" header={TopNavBar}>
            <Head title="Transparansi Kas PPGT" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Header Ringkas & Filter Periode */}
                <section className="reveal-on-scroll bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/20">
                            <Wallet className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Ringkasan Transparansi Kas
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                                Rekapitulasi saldo aktif dan arus kas per kategori PPGT Jemaat Batakan ({summary.period_label}).
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <select
                            aria-label="Filter bulan transparansi kas"
                            value={monthFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setMonthFilter(val);
                                applyFilters(val, yearFilter);
                            }}
                            className="px-3 py-2 text-xs bg-[#f8f9ff] border border-slate-200 rounded-xl text-slate-800 font-semibold focus:outline-none focus:border-[#3A86FF]"
                        >
                            <option value="">Setahun Penuh</option>
                            {MONTH_OPTIONS.map((m) => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter tahun transparansi kas"
                            value={yearFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setYearFilter(val);
                                applyFilters(monthFilter, val);
                            }}
                            className="px-3 py-2 text-xs bg-[#f8f9ff] border border-slate-200 rounded-xl text-slate-800 font-semibold focus:outline-none focus:border-[#3A86FF]"
                        >
                            {availableYears.map((y) => (
                                <option key={y} value={y}>
                                    Tahun {y}
                                </option>
                            ))}
                        </select>

                        {monthFilter !== '' && (
                            <button
                                type="button"
                                onClick={() => {
                                    setMonthFilter('');
                                    applyFilters('', yearFilter);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Setahun</span>
                            </button>
                        )}
                    </div>
                </section>

                {/* 3 Kartu Ringkasan Nominal Kas */}
                <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Saldo Kas Aktif
                            </span>
                            <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#3A86FF] flex items-center justify-center">
                                <Wallet className="w-4 h-4" />
                            </span>
                        </div>
                        <p className="text-2xl font-extrabold text-slate-900">
                            {formatRupiah(summary.ending_balance)}
                        </p>
                        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                            Akumulasi kas organisasi saat ini
                        </p>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Pemasukan ({summary.period_label})
                            </span>
                            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                <ArrowDownCircle className="w-4 h-4" />
                            </span>
                        </div>
                        <p className="text-2xl font-extrabold text-emerald-700">
                            {formatRupiah(summary.period_income)}
                        </p>
                        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                            Total akumulasi masuk: {formatRupiah(summary.total_income)}
                        </p>
                    </div>

                    <div className="reveal-on-scroll reveal-delay-300 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Pengeluaran ({summary.period_label})
                            </span>
                            <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                <ArrowUpCircle className="w-4 h-4" />
                            </span>
                        </div>
                        <p className="text-2xl font-extrabold text-rose-700">
                            {formatRupiah(summary.period_expense)}
                        </p>
                        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                            Total akumulasi keluar: {formatRupiah(summary.total_expense)}
                        </p>
                    </div>
                </section>

                {/* Rekapitulasi per Kategori (Hanya Nominal Rekapitulasi) */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <ArrowDownCircle className="w-4 h-4 text-emerald-600" />
                                Rekapitulasi Pemasukan
                            </h3>
                            <span className="text-xs font-bold text-emerald-700">
                                {formatRupiah(summary.period_income)}
                            </span>
                        </div>

                        {summary.income_by_category.length === 0 ? (
                            <p className="text-xs text-slate-500 py-4 text-center">
                                Belum ada rekapitulasi pemasukan pada periode {summary.period_label}.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {summary.income_by_category.map((row) => {
                                    const pct =
                                        summary.period_income > 0
                                            ? Math.round((row.total / summary.period_income) * 100)
                                            : 0;
                                    return (
                                        <div key={row.category} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-slate-800">
                                                    {row.category}
                                                </span>
                                                <span className="font-bold text-emerald-700">
                                                    {formatRupiah(row.total)} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                                <div
                                                    className="h-full bg-emerald-500 rounded-full"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="reveal-on-scroll reveal-delay-200 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <ArrowUpCircle className="w-4 h-4 text-rose-600" />
                                Rekapitulasi Pengeluaran
                            </h3>
                            <span className="text-xs font-bold text-rose-700">
                                {formatRupiah(summary.period_expense)}
                            </span>
                        </div>

                        {summary.expense_by_category.length === 0 ? (
                            <p className="text-xs text-slate-500 py-4 text-center">
                                Belum ada rekapitulasi pengeluaran pada periode{' '}
                                {summary.period_label}.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {summary.expense_by_category.map((row) => {
                                    const pct =
                                        summary.period_expense > 0
                                            ? Math.round((row.total / summary.period_expense) * 100)
                                            : 0;
                                    return (
                                        <div key={row.category} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-slate-800">
                                                    {row.category}
                                                </span>
                                                <span className="font-bold text-rose-700">
                                                    {formatRupiah(row.total)} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                                <div
                                                    className="h-full bg-rose-500 rounded-full"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </section>

                {/* Laporan LPJ Disahkan Gereja + Catatan Hak Akses */}
                <section className="reveal-on-scroll reveal-delay-100 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                            <FileCheck2 className="w-4 h-4 text-[#3A86FF]" />
                            Laporan LPJ Disahkan Majelis Gereja
                        </h3>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            Ringkasan resmi tanpa lampiran nota internal
                        </span>
                    </div>

                    {summary.verified_reports.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                            Belum ada laporan pertanggungjawaban (LPJ) periodik yang disahkan oleh
                            Majelis Gereja.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {summary.verified_reports.map((report) => (
                                <div
                                    key={report.id}
                                    className="rounded-xl border border-slate-200 p-4 space-y-2 bg-[#f8f9ff]"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-bold text-[#3A86FF]">
                                            {report.report_number}
                                        </span>
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                            <BadgeCheck className="w-3 h-3" />
                                            Disahkan Gereja
                                        </span>
                                    </div>
                                    <p className="text-sm font-bold text-slate-900">
                                        {report.title}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Periode: {formatFinanceDate(report.period_start)} s.d.{' '}
                                        {formatFinanceDate(report.period_end)}
                                    </p>
                                    <div className="pt-2 border-t border-slate-200 grid grid-cols-3 gap-2 text-xs">
                                        <div>
                                            <span className="text-slate-400 block text-[10px]">
                                                Masuk
                                            </span>
                                            <span className="font-bold text-emerald-700">
                                                {formatRupiah(report.total_income)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block text-[10px]">
                                                Keluar
                                            </span>
                                            <span className="font-bold text-rose-700">
                                                {formatRupiah(report.total_expense)}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block text-[10px]">
                                                Saldo Akhir
                                            </span>
                                            <span className="font-bold text-slate-900">
                                                {formatRupiah(report.ending_balance)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </MemberLayout>
    );
}
