import { useForm } from '@inertiajs/react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TeamOption } from '@/modules/schedules/types';
import { dateLabel } from '@/modules/schedules/types';

const selectClass =
    'h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm';

/**
 * Form to ask for izin, in a modal. Only dates with a service of the team
 * count; the form lists them as soon as the dates are filled in.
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
    const covered =
        team && form.data.starts_on
            ? team.services.filter(
                  (s) => s.date >= form.data.starts_on && s.date <= to,
              )
            : [];
    const ready = covered.length > 0 && form.data.reason.trim().length > 0;

    return (
        <FormDialog
            onClose={onClose}
            title="Ajukan izin"
            description={
                team &&
                `Ajukan paling lambat ${dateLabel(team.leaveDeadline)} untuk jadwal bulan depan.`
            }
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
                    <select
                        id="leave-team"
                        className={selectClass}
                        value={form.data.team_id}
                        onChange={(e) =>
                            form.setData('team_id', Number(e.target.value))
                        }
                    >
                        {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {team && team.services.length === 0 ? (
                <p className="rounded-md bg-muted px-3 py-3 text-sm">
                    Belum ada jadwal pelayanan {team.name}. Izin bisa diajukan
                    setelah jadwalnya dibuat.
                </p>
            ) : (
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

                    {form.data.starts_on && (
                        <div className="rounded-md border px-3 py-2 text-sm">
                            {covered.length === 0 ? (
                                <p className="text-muted-foreground">
                                    Tidak ada jadwal pelayanan di tanggal ini.
                                </p>
                            ) : (
                                <>
                                    <p className="mb-1 font-medium">
                                        Izin untuk {covered.length} jadwal:
                                    </p>
                                    <ul className="text-muted-foreground">
                                        {covered.map((s) => (
                                            <li key={`${s.date}${s.label}`}>
                                                {s.label}
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                        </div>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="leave-reason">Alasan</Label>
                        <textarea
                            id="leave-reason"
                            rows={3}
                            required
                            placeholder="Mis. sakit, tugas kantor, ke luar kota"
                            value={form.data.reason}
                            onChange={(e) =>
                                form.setData('reason', e.target.value)
                            }
                            className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                        />
                        <InputError message={form.errors.reason} />
                    </div>
                </>
            )}
        </FormDialog>
    );
}
