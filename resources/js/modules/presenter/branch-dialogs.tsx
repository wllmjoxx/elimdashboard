import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
    Branch,
    Confirmation,
    Person,
    StaffMember,
    Waiting,
} from '@/modules/presenter/branches';
import { level, revoke, store } from '@/routes/presenter/branches';
import { approve, code, reject } from '@/routes/presenter/decisions';

/** Asks for a license: branch, PIC, PC code and what it is for. */
export function RequestDialog({
    branches,
    approvers,
    me,
    onClose,
}: {
    branches: Branch[];
    approvers: Person[];
    me: number;
    onClose: () => void;
}) {
    const form = useForm({
        church_id: '',
        pic_id: '',
        hardware_id: '',
        pc_name: '',
        purpose: '',
    });
    const notes: Partial<Record<Branch['status'], string>> = {
        license_pending: 'menunggu persetujuan',
        active: 'sudah ada 1 PC',
        expired: 'sudah ada 1 PC',
    };

    return (
        <FormDialog
            onClose={onClose}
            title="Ajukan lisensi cabang"
            description="Berlaku 1 tahun setelah disetujui."
            submitLabel="Ajukan"
            processing={form.processing}
            canSubmit={form.data.church_id !== '' && form.data.pic_id !== ''}
            onSubmit={() =>
                form.post(store.url(), {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
        >
            <div className="grid gap-2">
                <Label htmlFor="church">Cabang</Label>
                <SelectField
                    id="church"
                    placeholder="Pilih cabang"
                    value={form.data.church_id}
                    onChange={(value) => form.setData('church_id', value)}
                    invalid={!!form.errors.church_id}
                    options={branches.map((branch) => ({
                        value: String(branch.id),
                        disabled: branch.status !== 'free',
                        label:
                            branch.status === 'free'
                                ? branch.name
                                : `${branch.name} (${notes[branch.status] ?? 'cabang belum disetujui'})`,
                    }))}
                />
                <InputError message={form.errors.church_id} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="pic">PIC</Label>
                <SelectField
                    id="pic"
                    placeholder="Pilih PIC"
                    value={form.data.pic_id}
                    onChange={(value) => form.setData('pic_id', value)}
                    invalid={!!form.errors.pic_id}
                    options={approvers.map((person) => ({
                        value: String(person.id),
                        disabled: person.id === me,
                        label:
                            person.id === me
                                ? `${person.name} (pengaju tidak bisa jadi PIC)`
                                : person.name,
                    }))}
                />
                <p className="text-xs text-muted-foreground">
                    Menyetujui pengajuan ini dan perpanjangannya.
                </p>
                <InputError message={form.errors.pic_id} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid content-start gap-2">
                    <Label htmlFor="hardware">Kode PC</Label>
                    <Input
                        id="hardware"
                        required
                        autoComplete="off"
                        className="uppercase placeholder:normal-case"
                        placeholder="Lihat di layar Elim Presenter"
                        value={form.data.hardware_id}
                        onChange={(event) =>
                            form.setData('hardware_id', event.target.value)
                        }
                    />
                    <InputError message={form.errors.hardware_id} />
                </div>
                <div className="grid content-start gap-2">
                    <Label htmlFor="pc-name">Nama PC (opsional)</Label>
                    <Input
                        id="pc-name"
                        maxLength={80}
                        value={form.data.pc_name}
                        onChange={(event) =>
                            form.setData('pc_name', event.target.value)
                        }
                    />
                    <InputError message={form.errors.pc_name} />
                </div>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="purpose">Keperluan</Label>
                <Input
                    id="purpose"
                    required
                    maxLength={160}
                    placeholder="Contoh: PC lirik ibadah Minggu"
                    value={form.data.purpose}
                    onChange={(event) =>
                        form.setData('purpose', event.target.value)
                    }
                />
                <InputError message={form.errors.purpose} />
            </div>
        </FormDialog>
    );
}

/** Sends the code first; the field and the final button follow it. */
export function ConfirmDialog({
    confirmation,
    approvers,
    onClose,
}: {
    confirmation: Confirmation;
    approvers: Person[];
    onClose: () => void;
}) {
    const target = { action: confirmation.action, id: confirmation.id };
    const choosesPic = confirmation.action === 'pic';
    const [sent, setSent] = useState(false);
    const [sending, setSending] = useState(false);
    const form = useForm({ code: '', pic_id: '' });

    const send = () =>
        router.post(
            code.url(target),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSending(true),
                onSuccess: () => setSent(true),
                onFinish: () => setSending(false),
            },
        );

    return (
        <FormDialog
            onClose={onClose}
            size="sm"
            title={confirmation.title}
            description={confirmation.detail}
            submitLabel={sent ? confirmation.submitLabel : 'Kirim kode'}
            processing={form.processing || sending}
            canSubmit={
                (!choosesPic || form.data.pic_id !== '') &&
                (!sent || form.data.code.length === 6)
            }
            onSubmit={() =>
                sent
                    ? form.post(approve.url(target), {
                          preserveScroll: true,
                          onSuccess: onClose,
                      })
                    : send()
            }
        >
            {choosesPic && (
                <div className="grid gap-2">
                    <Label htmlFor="new-pic">PIC baru</Label>
                    <SelectField
                        id="new-pic"
                        placeholder="Pilih PIC"
                        value={form.data.pic_id}
                        onChange={(value) => form.setData('pic_id', value)}
                        options={approvers
                            .filter(
                                (person) => person.id !== confirmation.picId,
                            )
                            .map((person) => ({
                                value: String(person.id),
                                label: person.name,
                            }))}
                    />
                    <InputError message={form.errors.pic_id} />
                </div>
            )}
            {sent ? (
                <div className="grid gap-2">
                    <Label htmlFor="code">Kode dari email Anda</Label>
                    <Input
                        id="code"
                        autoFocus
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        placeholder="6 angka"
                        className="text-center tracking-widest"
                        value={form.data.code}
                        onChange={(event) =>
                            form.setData(
                                'code',
                                event.target.value.replace(/\D/g, ''),
                            )
                        }
                    />
                    <InputError message={form.errors.code} />
                    <Button
                        type="button"
                        variant="link"
                        className="h-auto w-fit p-0"
                        disabled={sending}
                        onClick={send}
                    >
                        Kirim ulang kode
                    </Button>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">
                    Kode konfirmasi dikirim ke email penyetuju Anda.
                </p>
            )}
        </FormDialog>
    );
}

/** Turns down a request, or ends a license; both ask why. */
export function ReasonDialog({
    title,
    description,
    submitLabel,
    url,
    required = false,
    onClose,
}: {
    title: string;
    description?: string;
    submitLabel: string;
    url: string;
    required?: boolean;
    onClose: () => void;
}) {
    const form = useForm({ reason: '' });

    return (
        <FormDialog
            onClose={onClose}
            size="sm"
            title={title}
            description={description}
            submitLabel={submitLabel}
            submitVariant="destructive"
            processing={form.processing}
            onSubmit={() =>
                form.post(url, { preserveScroll: true, onSuccess: onClose })
            }
        >
            <div className="grid gap-2">
                <Label htmlFor="reason">
                    {required ? 'Alasan' : 'Alasan (opsional)'}
                </Label>
                <Input
                    id="reason"
                    required={required}
                    maxLength={300}
                    value={form.data.reason}
                    onChange={(event) =>
                        form.setData('reason', event.target.value)
                    }
                />
                <InputError message={form.errors.reason} />
            </div>
        </FormDialog>
    );
}

export const rejectUrl = (request: Waiting) =>
    reject.url({ action: request.action, id: request.id });

export const revokeUrl = (license: number) => revoke.url(license);

/** Another approver still has to agree with the new level. */
export function LevelDialog({
    person,
    onClose,
}: {
    person: StaffMember;
    onClose: () => void;
}) {
    const form = useForm<{ user_id: number; level: string }>({
        user_id: person.id,
        level: person.level,
    });

    return (
        <FormDialog
            onClose={onClose}
            size="sm"
            title={`Ubah level ${person.name}`}
            description="Berlaku setelah disetujui penyetuju lain."
            submitLabel="Ajukan"
            processing={form.processing}
            canSubmit={form.data.level !== person.level}
            onSubmit={() =>
                form.post(level.url(), {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
        >
            <div className="grid gap-2">
                <Label htmlFor="level">Level</Label>
                <SelectField
                    id="level"
                    value={form.data.level}
                    onChange={(value) => form.setData('level', value)}
                    options={[
                        { value: 'approver', label: 'Penyetuju' },
                        { value: 'requester', label: 'Pengaju' },
                        { value: '', label: 'Tanpa akses' },
                    ]}
                />
                <InputError message={form.errors.level} />
            </div>
        </FormDialog>
    );
}
