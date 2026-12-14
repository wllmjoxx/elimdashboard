import { useForm } from '@inertiajs/react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { TeamOption } from '@/modules/schedules/types';
import { dateLabel } from '@/modules/schedules/types';

const selectClass =
    'h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm';

/** Form to ask for izin, in a modal. */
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

    return (
        <FormDialog
            onClose={onClose}
            title="Ajukan izin"
            description={
                team &&
                `Untuk jadwal bulan depan, ajukan paling lambat ${dateLabel(team.leaveDeadline)} agar tidak tercatat terlambat.`
            }
            onSubmit={() =>
                form.post('/pelayanan/jadwal/izin', {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
            submitLabel="Kirim izin"
        >
            {teams.length > 1 && (
                <div className="grid gap-1">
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
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1">
                    <Label htmlFor="leave-from">Dari</Label>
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
                <div className="grid gap-1">
                    <Label htmlFor="leave-to">Sampai</Label>
                    <Input
                        id="leave-to"
                        type="date"
                        value={form.data.ends_on}
                        onChange={(e) =>
                            form.setData('ends_on', e.target.value)
                        }
                    />
                    <InputError message={form.errors.ends_on} />
                </div>
            </div>
            <div className="grid gap-1">
                <Label htmlFor="leave-reason">Alasan</Label>
                <textarea
                    id="leave-reason"
                    rows={3}
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                />
                <InputError message={form.errors.reason} />
            </div>
        </FormDialog>
    );
}
