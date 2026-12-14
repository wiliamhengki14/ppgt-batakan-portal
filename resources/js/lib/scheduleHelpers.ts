export interface RosterUserSummary {
    id: number;
    name: string;
    phone_number?: string;
    profile_photo_url?: string | null;
}

export interface ScheduleRosterItem {
    id: number;
    schedule_id: number;
    user_id: number | null;
    role_name: 'penghimpun' | 'pemusik' | 'liturgis' | 'mc' | 'pelayan_firman';
    custom_name: string | null;
    confirmation_status: 'pending' | 'confirmed' | 'declined';
    notes: string | null;
    confirmed_at: string | null;
    is_auto_assigned: boolean;
    user?: RosterUserSummary | null;
    worship_schedule?: WorshipScheduleRecord;
}

export interface WorshipScheduleRecord {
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

export const ROLE_LABELS: Record<ScheduleRosterItem['role_name'], string> = {
    penghimpun: 'Penghimpun',
    pemusik: 'Pemusik',
    liturgis: 'Liturgis',
    mc: 'MC / Pemandu Acara',
    pelayan_firman: 'Pelayan Firman',
};

export const ALL_ROSTER_ROLES: ScheduleRosterItem['role_name'][] = [
    'pelayan_firman',
    'liturgis',
    'penghimpun',
    'pemusik',
    'mc',
];

export const getRoleLabel = (roleName: string): string => {
    return ROLE_LABELS[roleName as ScheduleRosterItem['role_name']] || roleName;
};

export const getConfirmationMeta = (status?: ScheduleRosterItem['confirmation_status']) => {
    if (status === 'confirmed') {
        return {
            label: 'Siap Hadir',
            badgeClasses: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
            cardClasses: 'bg-emerald-50/40 border-emerald-200',
            dotClass: 'bg-emerald-500',
        };
    }

    if (status === 'declined') {
        return {
            label: 'Berhalangan',
            badgeClasses: 'bg-rose-50 text-rose-700 border border-rose-200',
            cardClasses: 'bg-rose-50/50 border-rose-200',
            dotClass: 'bg-rose-500',
        };
    }

    return {
        label: 'Menunggu Konfirmasi',
        badgeClasses: 'bg-amber-50 text-amber-800 border border-amber-200',
        cardClasses: 'bg-amber-50/40 border-amber-200',
        dotClass: 'bg-amber-500',
    };
};

export const getCategoryMeta = (category: WorshipScheduleRecord['category']) => {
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

export const normalizeDateOnly = (rawDate?: string | null): string => {
    if (!rawDate) return '';
    return rawDate.substring(0, 10);
};

export const formatTimeShort = (rawTime?: string | null): string => {
    if (!rawTime) return '17:00';
    return rawTime.substring(0, 5);
};

export const parseScheduleDate = (rawDate?: string | null) => {
    const isoDate = normalizeDateOnly(rawDate);
    if (!isoDate) {
        return {
            day: '--',
            monthShort: '---',
            weekday: '-',
            fullDate: '-',
            shortDate: '-',
        };
    }

    const [yearStr, monthStr, dayStr] = isoDate.split('-');
    const dateObj = new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr));

    if (Number.isNaN(dateObj.getTime())) {
        return {
            day: '--',
            monthShort: '---',
            weekday: '-',
            fullDate: isoDate,
            shortDate: isoDate,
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
        shortDate: dateObj.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
        }),
    };
};

export const getCountdownLabel = (rawDate?: string | null): string => {
    const isoDate = normalizeDateOnly(rawDate);
    if (!isoDate) return 'Mendatang';

    const nowWitaStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Makassar',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());

    const [tY, tM, tD] = nowWitaStr.split('-').map(Number);
    const [eY, eM, eD] = isoDate.split('-').map(Number);

    const todayUtc = Date.UTC(tY, tM - 1, tD);
    const eventUtc = Date.UTC(eY, eM - 1, eD);
    const diffDays = Math.round((eventUtc - todayUtc) / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) return 'Hari Ini';
    if (diffDays === 1) return 'H-1 Jelang Ibadah';
    return `H-${diffDays} Jelang Ibadah`;
};
