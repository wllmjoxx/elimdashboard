import { useForm } from '@inertiajs/react';
import { SelectField } from '@/components/select-field';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    const covered =
        team && from
            ? team.myDuties.filter((d) => d.date >= from && d.date <= to)
            : [];
    // A month that is not out yet takes any day.
    const months = from && to >= from ? monthsBetween(from, to) : [];
    const free = months.some((m) => !team?.publishedMonths.includes(m));
    const allowed = free || covered.length > 0;
    const ready = !!from && allowed && form.data.reason.trim().length > 0;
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
                            form.setData('team_id', Number(value))
                        }
                        options={teams.map((t) => ({
                            value: String(t.id),
                            label: t.name,
                        }))}
                    />
                </div>
            )}

            <>
                <div className="grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <Label htmlFor="leave-from">Dari tanggal</Label>
                        <Input
                            id="leave-from"
                            type="date"
                            value={form.data.starts_on}
                            onChange={(e) =>
                                form.setData('starts_on', e.target.value)
                            }
                        />
                        <InputError message={form.errors.starts_on} />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="leave-to">Sampai tanggal</Label>
                        <Input
                            id="leave-to"
                            type="date"
                            min={form.data.starts_on || undefined}
                            value={form.data.ends_on}
                            placeholder="Sama"
                            onChange={(e) =>
                                form.setData('ends_on', e.target.value)
                            }
                        />
                        <InputError message={form.errors.ends_on} />
                    </div>
                </div>

                {covered.length > 0 ? (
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
                ) : (
                    from &&
                    !allowed && (
                        <div className="grid gap-2 rounded-md bg-muted px-3 py-2 text-sm">
                            <p>
                                Jadwal bulan ini sudah terbit. Pilih hari Anda
                                bertugas.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {team?.myDuties.map((d) => (
                                    <Button
                                        key={d.label}
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            form.setData((data) => ({
                                                ...data,
                                                starts_on: d.date,
                                                ends_on: '',
                                            }))
                                        }
                                    >
                                        {d.label}
                                    </Button>
                                ))}
                            </div>
                            {team?.myDuties.length === 0 && (
                                <p className="text-muted-foreground">
                                    Belum ada tugas untuk Anda.
                                </p>
                            )}
                        </div>
                    )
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
