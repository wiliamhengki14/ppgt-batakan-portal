import { FormEventHandler, useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertCircle, X } from 'lucide-react';
import InputError from '@/Components/InputError';
import {
    ScheduleRosterItem,
    formatTimeShort,
    getRoleLabel,
    parseScheduleDate,
} from '@/lib/scheduleHelpers';

interface DeclineDutyModalProps {
    roster: ScheduleRosterItem | null;
    onClose: () => void;
    onSuccess?: (message: string) => void;
}

export default function DeclineDutyModal({
    roster,
    onClose,
    onSuccess,
}: DeclineDutyModalProps) {
    const { data, setData, patch, processing, errors, reset, clearErrors, setError } =
        useForm<{ notes: string }>({
            notes: roster?.notes || '',
        });

    useEffect(() => {
        if (roster) {
            clearErrors();
            setData('notes', roster.notes || '');
        } else {
            reset();
        }
    }, [roster?.id]);

    useEffect(() => {
        if (!roster) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !processing) {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [roster, processing]);

    if (!roster) {
        return null;
    }

    const schedule = roster.worship_schedule;
    const dateMeta = parseScheduleDate(schedule?.event_date);

    const handleSubmit: FormEventHandler = (e) => {
        e.preventDefault();
        if (data.notes.trim().length < 5) {
            setError('notes', 'Mohon isi alasan berhalangan minimal 5 karakter.');
            return;
        }

        patch(route('member.roster.decline', roster.id), {
            preserveScroll: true,
            onSuccess: () => {
                onClose();
                onSuccess?.('Status berhalangan dan alasan telah dikirim ke pengurus BPH.');
            },
        });
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="fixed inset-0" onClick={() => !processing && onClose()} />
            <div className="relative z-10 bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <AlertCircle className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                Konfirmasi Berhalangan Tugas
                            </h3>
                            <p className="text-xs text-slate-500">
                                Beritahu pengurus agar kursi tugas dapat segera diisi pengganti
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                        <p>
                            Peran Tugas: <strong>{getRoleLabel(roster.role_name)}</strong>
                        </p>
                        {schedule && (
                            <p>
                                Jadwal: <strong>{schedule.title}</strong> • {dateMeta.fullDate} (
                                {formatTimeShort(schedule.start_time)} WITA)
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label
                            htmlFor="decline-notes"
                            className="text-xs font-bold uppercase tracking-wider text-slate-700 block"
                        >
                            Alasan Berhalangan <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                            id="decline-notes"
                            name="notes"
                            rows={3}
                            required
                            value={data.notes}
                            onChange={(e) => {
                                setData('notes', e.target.value);
                                if (errors.notes) clearErrors('notes');
                            }}
                            placeholder="Contoh: Sedang berada di luar kota untuk kegiatan kampus / sakit / tugas kerja..."
                            className={`w-full py-2.5 px-3.5 rounded-xl border text-sm text-slate-800 placeholder-slate-400 outline-none focus:ring-2 transition-all ${
                                errors.notes
                                    ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20'
                                    : 'border-[#3A86FF] focus:border-[#3A86FF] focus:ring-[#3A86FF]/25'
                            }`}
                        />
                        <InputError message={errors.notes} />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            disabled={processing}
                            onClick={onClose}
                            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                        >
                            {processing ? 'Mengirim...' : 'Kirim Alasan Berhalangan'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
