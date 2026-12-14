export function formatRupiah(value: number | string | null | undefined): string {
    const numeric = typeof value === 'string' ? parseFloat(value) : Number(value ?? 0);
    const safe = Number.isFinite(numeric) ? numeric : 0;

    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(safe);
}

export function formatFinanceDate(value: string | null | undefined): string {
    if (!value) {
        return '-';
    }

    const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(parsed);
}

export const MONTH_OPTIONS = [
    { value: '1', label: 'Januari' },
    { value: '2', label: 'Februari' },
    { value: '3', label: 'Maret' },
    { value: '4', label: 'April' },
    { value: '5', label: 'Mei' },
    { value: '6', label: 'Juni' },
    { value: '7', label: 'Juli' },
    { value: '8', label: 'Agustus' },
    { value: '9', label: 'September' },
    { value: '10', label: 'Oktober' },
    { value: '11', label: 'November' },
    { value: '12', label: 'Desember' },
] as const;

export const QUARTER_OPTIONS = [
    { value: '1', label: 'Triwulan I (Jan - Mar)' },
    { value: '2', label: 'Triwulan II (Apr - Jun)' },
    { value: '3', label: 'Triwulan III (Jul - Sep)' },
    { value: '4', label: 'Triwulan IV (Okt - Des)' },
] as const;
