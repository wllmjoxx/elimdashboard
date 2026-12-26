import { useForm } from '@inertiajs/react';
import { Calendar, dayKey } from '@/components/calendar';
import { SelectField } from '@/components/select-field';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import type { TeamOption } from '@/modules/schedules/types';
import { dateLabel } from '@/modules/schedules/types';

/** "2027-01-30" to "2027-02-02": ["2027-01", "2027-02"]. */
function monthsBetween(from: string, to: string): string[] {
    const months: string[] = [];
    let [year, month] = from.split('-').map(Number);

    for (let i = 0; i < 24; i++) {
        const key = `${year}-${String(month).padStart(2, '0')}`;

        if (key > to.slice(0, 7)) {
            break;
        }

        months.push(key);
        year += month === 12 ? 1 : 0;
        month = (month % 12) + 1;
    }

    return months;
}

const monthName = (month: string) =>
    new Date(`${month}-01T00:00:00`).toLocaleDateString('id-ID', {
        month: 'long',
    });

/**
 * Form to ask for izin, in a modal. Before a month is published any day may
 * be chosen; after that only the days this person serves.
 */
export function LeaveDialog({
    teams,
    onClose,
}: {
    teams: TeamOption[];
    onClose: () => void;
}) {
    const form = useForm({
        team_id: teams[0]?.id ?? '',
        starts_on: '',
        ends_on: '',
        reason: '',
    });
    const team = teams.find((t) => String(t.id) === String(form.data.team_id));
    const to = form.data.ends_on || form.data.starts_on;
    const from = form.data.starts_on;
    const duties = team?.myDuties ?? [];
    const covered = from
        ? duties.filter((d) => d.date >= from && d.date <= to)
        : [];
    const months = from && to >= from ? monthsBetween(from, to) : [];
    const out = (day: string) =>
        !!team?.publishedMonths.includes(day.slice(0, 7));
    const ready = !!from && form.data.reason.trim().length > 0;
    const month = months.find((m) => !team?.publishedMonths.includes(m));
    const deadline = month && team?.leaveDeadlines[month];

    return (
        <FormDialog
            onClose={onClose}
            title="Ajukan izin"
            onSubmit={() => {
                form.transform((data) => ({ ...data, ends_on: to }));
                form.post('/pelayanan/jadwal/izin', {
                    preserveScroll: true,
                    onSuccess: onClose,
                });
            }}
            processing={form.processing}
            canSubmit={ready}
            submitLabel="Kirim izin"
        >
            {teams.length > 1 && (
                <div className="grid gap-1.5">
                    <Label htmlFor="leave-team">Tim</Label>
                    <SelectField
                        id="leave-team"
                        value={form.data.team_id}
                        onChange={(value) =>
                            form.setData((data) => ({
                                ...data,
                                team_id: Number(value),
                                starts_on: '',
                                ends_on: '',
                            }))
                        }
                        options={teams.map((t) => ({
                            value: String(t.id),
                            label: t.name,
                        }))}
                    />
                </div>
            )}

            <>
                <div className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                        <Label>Tanggal</Label>
                        <p className="text-sm font-medium" aria-live="polite">
                            {!from
                                ? null
                                : to === from
                                  ? dateLabel(from)
                                  : `${dateLabel(from)} – ${dateLabel(to)}`}
                        </p>
                    </div>
                    <div className="mx-auto w-full max-w-sm rounded-2xl bg-muted/50 p-3">
                        <Calendar
                            key={form.data.team_id}
                            range
                            from={form.data.starts_on || null}
                            to={form.data.ends_on || null}
                            min={dayKey(new Date())}
                            marks={duties.map((d) => d.date)}
                            allowed={(day) =>
                                !out(day) || duties.some((d) => d.date === day)
                            }
                            onChange={(first, last) =>
                                form.setData((data) => ({
                                    ...data,
                                    starts_on: first,
                                    ends_on: last ?? '',
                                }))
                            }
                        />
                    </div>
                    <InputError
                        message={form.errors.starts_on ?? form.errors.ends_on}
                    />
                </div>

                {covered.length > 0 && (
                    <div className="rounded-md bg-muted px-3 py-2 text-sm">
                        <p className="mb-1 font-medium">
                            Tugas yang dilewatkan
                        </p>
                        <ul className="text-muted-foreground">
                            {covered.map((d) => (
                                <li key={d.label}>{d.label}</li>
                            ))}
                        </ul>
                    </div>
                )}
                {deadline && (
                    <p className="text-sm text-muted-foreground">
                        Izin {monthName(month)} paling lambat{' '}
                        {dateLabel(deadline)}.
                    </p>
                )}

                <div className="grid gap-1.5">
                    <Label htmlFor="leave-reason">Alasan</Label>
                    <textarea
                        id="leave-reason"
                        rows={3}
                        required
                        placeholder="Mis. sakit, tugas kantor, ke luar kota"
                        value={form.data.reason}
                        onChange={(e) => form.setData('reason', e.target.value)}
                        className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                    />
                    <InputError message={form.errors.reason} />
                </div>
            </>
        </FormDialog>
    );
}
