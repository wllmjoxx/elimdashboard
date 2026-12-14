import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CircleAlert,
    CircleCheck,
    CircleX,
    MailPlus,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
    UserMinus,
    Users,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type {
    EmailCheckResult,
    Option,
    TeamDetail,
    TeamMemberRow,
    TeamRoleRow,
} from '@/modules/teams/types';
import { formatDate, selectClass } from '@/modules/teams/types';
import { officerAccess } from '@/routes/teams';
import * as members from '@/routes/teams/members';
import * as roles from '@/routes/teams/roles';

type Tab = 'anggota' | 'peran' | 'akses';

type Props = {
    team: TeamDetail;
    tab: Tab;
    emailCheck: { emails: string; results: EmailCheckResult[] } | null;
    flash: string | null;
};

const tabs: { key: Tab; title: string }[] = [
    { key: 'anggota', title: 'Anggota' },
    { key: 'peran', title: 'Akses lanjutan' },
    { key: 'akses', title: 'Akses Pengurus' },
];

/** One team: members by email, custom roles, and what Pengurus may do. */
export default function TeamShow({ team, tab, emailCheck, flash }: Props) {
    const [current, setCurrent] = useState<Tab>(tab);

    return (
        <>
            <Head title={team.name} />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    title={team.name}
                    description={[
                        team.division,
                        team.head && `Kepala Bidang: ${team.head}`,
                        team.description,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    actions={
                        <>
                            {team.position && <Badge>{team.position}</Badge>}
                            <Button asChild size="sm" variant="outline">
                                <Link href={`/pelayanan/tim/${team.id}/jadwal`}>
                                    Jadwal tim
                                </Link>
                            </Button>
                            {team.abilities.includes('kpi') && (
                                <Button asChild size="sm" variant="outline">
                                    <Link
                                        href={`/pelayanan/tim/${team.id}/kpi`}
                                    >
                                        KPI
                                    </Link>
                                </Button>
                            )}
                            {team.abilities.includes('attendance') && (
                                <Button asChild size="sm" variant="outline">
                                    <Link
                                        href={`/pelayanan/tim/${team.id}/absensi`}
                                    >
                                        Absensi
                                    </Link>
                                </Button>
                            )}
                            {team.abilities.includes('leave') && (
                                <Button asChild size="sm" variant="outline">
                                    <Link
                                        href={`/pelayanan/tim/${team.id}/izin`}
                                    >
                                        Izin
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                >
                    <SegmentedTabs
                        tabs={tabs.map((item) => ({
                            key: item.key,
                            title:
                                item.key === 'peran' && team.pendingRoles > 0
                                    ? `${item.title} (${team.pendingRoles})`
                                    : item.title,
                        }))}
                        value={current}
                        onChange={setCurrent}
                    />
                </PageHeader>

                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {current === 'anggota' && (
                    <MembersTab team={team} emailCheck={emailCheck} />
                )}
                {current === 'peran' && <RolesTab team={team} />}
                {current === 'akses' && <AccessTab team={team} />}
            </div>
        </>
    );
}

TeamShow.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};

const checkStyle: Record<
    EmailCheckResult['status'],
    { icon: typeof CircleCheck; className: string }
> = {
    ready: { icon: CircleCheck, className: 'text-green-600' },
    pending: { icon: CircleAlert, className: 'text-foreground' },
    unregistered: { icon: MailPlus, className: 'text-foreground' },
    already: { icon: CircleAlert, className: 'text-muted-foreground' },
    blocked: { icon: CircleX, className: 'text-destructive' },
    invalid: { icon: CircleX, className: 'text-destructive' },
};

function MembersTab({
    team,
    emailCheck,
}: {
    team: TeamDetail;
    emailCheck: Props['emailCheck'];
}) {
    const approvedRoles = team.roles.filter(
        (role) => role.status === 'approved',
    );
    const form = useForm({
        emails: emailCheck?.emails ?? '',
        level: team.levels.at(-1)?.value ?? 'member',
        team_role_id: '',
    });
    const [editing, setEditing] = useState<TeamMemberRow | null>(null);
    const [adding, setAdding] = useState(emailCheck !== null);
    const results = emailCheck?.results ?? [];
    const addable = results.filter((result) => result.canAdd).length;
    const checkedCurrent = emailCheck?.emails === form.data.emails;

    const check = () =>
        form.post(members.check.url(team.id), {
            preserveScroll: true,
            preserveState: true,
        });

    const add = () => {
        form.post(members.store.url(team.id), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('emails');
                setAdding(false);
            },
        });
    };

    const resend = (member: TeamMemberRow) =>
        router.post(
            members.resend.url([team.id, member.id]),
            {},
            {
                preserveScroll: true,
                onError: (errors) =>
                    window.alert(errors.member ?? 'Gagal mengirim ulang.'),
            },
        );

    const remove = (member: TeamMemberRow) => {
        if (
            window.confirm(
                `Keluarkan ${member.name ?? member.email} dari ${team.name}?`,
            )
        ) {
            router.delete(members.destroy.url([team.id, member.id]), {
                preserveScroll: true,
            });
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <SectionHeader
                title={`Anggota (${team.members.length})`}
                actions={
                    team.can.members && (
                        <Button onClick={() => setAdding(true)}>
                            <Plus />
                            Tambah anggota
                        </Button>
                    )
                }
            />

            {adding && (
                <FormDialog
                    onClose={() => setAdding(false)}
                    title="Tambah anggota"
                    description="Tempel satu atau beberapa email (pisahkan dengan koma atau baris baru), lalu cek dulu sebelum menambahkan."
                    onSubmit={add}
                    processing={form.processing}
                    canSubmit={checkedCurrent && addable > 0}
                    submitLabel={
                        <>
                            <Plus />
                            Tambahkan
                            {checkedCurrent &&
                                addable > 0 &&
                                ` ${addable} orang`}
                        </>
                    }
                    size="lg"
                >
                    <div className="grid gap-2">
                        <Label htmlFor="emails">Email</Label>
                        <textarea
                            id="emails"
                            rows={3}
                            value={form.data.emails}
                            onChange={(e) =>
                                form.setData('emails', e.target.value)
                            }
                            placeholder="nama@email.com, nama2@email.com"
                            className="min-h-20 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        />
                        <InputError message={form.errors.emails} />
                        <Button
                            type="button"
                            variant="outline"
                            className="justify-self-start"
                            onClick={check}
                            disabled={
                                form.processing || !form.data.emails.trim()
                            }
                        >
                            Cek email
                        </Button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="level">Sebagai</Label>
                            <select
                                id="level"
                                className={selectClass}
                                value={form.data.level}
                                onChange={(e) =>
                                    form.setData('level', e.target.value)
                                }
                            >
                                {team.levels.map((level) => (
                                    <option
                                        key={level.value}
                                        value={level.value}
                                    >
                                        {level.label}
                                    </option>
                                ))}
                            </select>
                            <InputError message={form.errors.level} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="team_role_id">
                                Akses lanjutan (opsional)
                            </Label>
                            <select
                                id="team_role_id"
                                className={selectClass}
                                value={form.data.team_role_id}
                                onChange={(e) =>
                                    form.setData('team_role_id', e.target.value)
                                }
                            >
                                <option value="">Tanpa akses lanjutan</option>
                                {approvedRoles.map((role) => (
                                    <option key={role.id} value={role.id}>
                                        {role.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {checkedCurrent && results.length > 0 && (
                        <ul className="flex flex-col divide-y rounded-lg border">
                            {results.map((result) => {
                                const style = checkStyle[result.status];
                                const Icon = style.icon;

                                return (
                                    <li
                                        key={result.email}
                                        className="flex items-start gap-3 px-3 py-2 text-sm"
                                    >
                                        <Icon
                                            className={cn(
                                                'mt-0.5 size-4 shrink-0',
                                                style.className,
                                            )}
                                        />
                                        <div>
                                            <span className="font-medium">
                                                {result.email}
                                            </span>
                                            {result.name && (
                                                <span className="text-muted-foreground">
                                                    {' '}
                                                    · {result.name}
                                                </span>
                                            )}
                                            <p className="text-muted-foreground">
                                                {result.message}
                                            </p>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </FormDialog>
            )}

            {team.members.length === 0 ? (
                <EmptyState
                    icon={Users}
                    title="Belum ada anggota"
                    description="Tambahkan anggota tim lewat email mereka."
                    action={
                        team.can.members && (
                            <Button onClick={() => setAdding(true)}>
                                <Plus />
                                Tambah anggota
                            </Button>
                        )
                    }
                />
            ) : (
                <div className="overflow-x-auto panel p-0">
                    <table className="w-full text-sm">
                        <thead className="border-b text-left text-xs text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-medium">Nama</th>
                                <th className="px-4 py-3 font-medium">
                                    Tingkatan
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    Bergabung
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    Status
                                </th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {team.members.map((member) => (
                                <tr key={member.id}>
                                    <td className="px-4 py-3">
                                        <div className="font-medium">
                                            {member.name ?? member.email}
                                        </div>
                                        {member.name && (
                                            <div className="text-muted-foreground">
                                                {member.email}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div>{member.levelLabel}</div>
                                        {member.role && (
                                            <div className="text-muted-foreground">
                                                {member.role.name}
                                                {!member.role.approved &&
                                                    ' (belum disetujui)'}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div>{formatDate(member.joinedAt)}</div>
                                        {member.tenure && (
                                            <div className="text-muted-foreground">
                                                {member.tenure}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <Badge
                                            variant={
                                                member.status === 'active'
                                                    ? 'secondary'
                                                    : 'outline'
                                            }
                                        >
                                            {member.statusLabel}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        {member.canResend && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="mr-1"
                                                disabled={member.resendIn > 0}
                                                title={
                                                    member.resendIn > 0
                                                        ? `Bisa dikirim ulang dalam ${member.resendIn} menit`
                                                        : 'Kirim ulang email undangan'
                                                }
                                                onClick={() => resend(member)}
                                            >
                                                <MailPlus />
                                                {member.resendIn > 0
                                                    ? `${member.resendIn} mnt`
                                                    : 'Kirim ulang'}
                                            </Button>
                                        )}
                                        {member.canManage && (
                                            <>
                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    aria-label="Ubah"
                                                    onClick={() =>
                                                        setEditing(member)
                                                    }
                                                >
                                                    <Pencil />
                                                </Button>
                                                <Button
                                                    size="icon"
                                                    variant="ghost"
                                                    aria-label="Keluarkan"
                                                    onClick={() =>
                                                        remove(member)
                                                    }
                                                >
                                                    <UserMinus />
                                                </Button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {editing && (
                <EditMemberDialog
                    team={team}
                    member={editing}
                    roles={approvedRoles}
                    onClose={() => setEditing(null)}
                />
            )}
        </div>
    );
}

function EditMemberDialog({
    team,
    member,
    roles: roleOptions,
    onClose,
}: {
    team: TeamDetail;
    member: TeamMemberRow;
    roles: TeamRoleRow[];
    onClose: () => void;
}) {
    const form = useForm({
        level: member.level,
        team_role_id: member.role ? String(member.role.id) : '',
        joined_at: member.joinedAt ?? '',
    });

    const submit = () => {
        form.put(members.update.url([team.id, member.id]), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <FormDialog
            onClose={onClose}
            title={member.name ?? member.email}
            description="Ubah tingkatan, akses lanjutan, atau tanggal bergabung."
            onSubmit={submit}
            processing={form.processing}
        >
            <div className="grid gap-2">
                <Label htmlFor="edit-level">Tingkatan</Label>
                <select
                    id="edit-level"
                    className={selectClass}
                    value={form.data.level}
                    onChange={(e) => form.setData('level', e.target.value)}
                >
                    {team.levels.map((level) => (
                        <option key={level.value} value={level.value}>
                            {level.label}
                        </option>
                    ))}
                </select>
                <InputError message={form.errors.level} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="edit-role">Akses lanjutan</Label>
                <select
                    id="edit-role"
                    className={selectClass}
                    value={form.data.team_role_id}
                    onChange={(e) =>
                        form.setData('team_role_id', e.target.value)
                    }
                >
                    <option value="">Tanpa akses lanjutan</option>
                    {roleOptions.map((role) => (
                        <option key={role.id} value={role.id}>
                            {role.name}
                        </option>
                    ))}
                </select>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="edit-joined">Tanggal bergabung</Label>
                <Input
                    id="edit-joined"
                    type="date"
                    value={form.data.joined_at}
                    onChange={(e) => form.setData('joined_at', e.target.value)}
                />
                <InputError message={form.errors.joined_at} />
            </div>
        </FormDialog>
    );
}

function AbilityChecklist({
    options,
    value,
    onChange,
    disabled = false,
}: {
    options: Option[];
    value: string[];
    onChange: (value: string[]) => void;
    disabled?: boolean;
}) {
    return (
        <div className="grid gap-2 sm:grid-cols-2">
            {options.map((option) => (
                <label
                    key={option.value}
                    className="flex items-center gap-2 text-sm"
                >
                    <Checkbox
                        checked={value.includes(option.value)}
                        disabled={disabled}
                        onCheckedChange={(checked) =>
                            onChange(
                                checked === true
                                    ? [...value, option.value]
                                    : value.filter(
                                          (item) => item !== option.value,
                                      ),
                            )
                        }
                    />
                    {option.label}
                </label>
            ))}
        </div>
    );
}

const roleBadge: Record<TeamRoleRow['status'], string> = {
    pending: 'bg-foreground/12 text-foreground',
    approved: 'bg-green-600/15 text-green-700 dark:text-green-400',
    rejected: 'bg-destructive/15 text-destructive',
};

function RolesTab({ team }: { team: TeamDetail }) {
    const [editing, setEditing] = useState<TeamRoleRow | 'new' | null>(null);
    const [rejecting, setRejecting] = useState<TeamRoleRow | null>(null);

    const approve = (role: TeamRoleRow) =>
        router.post(
            roles.review.url([team.id, role.id]),
            { decision: 'approve' },
            { preserveScroll: true },
        );

    const remove = (role: TeamRoleRow) => {
        if (
            window.confirm(
                `Hapus akses "${role.name}"? Pemegangnya kehilangan akses ini.`,
            )
        ) {
            router.delete(roles.destroy.url([team.id, role.id]), {
                preserveScroll: true,
            });
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-2xl text-sm text-muted-foreground">
                    Akses lanjutan memberi anggota izin tertentu, misalnya
                    mengatur jadwal. Akses baru aktif setelah disetujui
                    Koordinator.
                </p>
                {team.can.roles && (
                    <Button onClick={() => setEditing('new')}>
                        <Plus />
                        Akses baru
                    </Button>
                )}
            </div>

            {team.roles.length === 0 ? (
                <EmptyState
                    icon={ShieldCheck}
                    title="Belum ada akses lanjutan"
                    description="Buat akses lanjutan untuk memberi anggota izin tertentu."
                    action={
                        team.can.roles && (
                            <Button onClick={() => setEditing('new')}>
                                <Plus />
                                Akses baru
                            </Button>
                        )
                    }
                />
            ) : (
                <ul className="grid gap-4 lg:grid-cols-2">
                    {team.roles.map((role) => (
                        <li
                            key={role.id}
                            className="flex flex-col gap-3 panel p-5"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <p className="font-semibold">{role.name}</p>
                                    {role.description && (
                                        <p className="text-sm text-muted-foreground">
                                            {role.description}
                                        </p>
                                    )}
                                </div>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-xs font-medium',
                                        roleBadge[role.status],
                                    )}
                                >
                                    {role.statusLabel}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {role.abilityLabels.map((label) => (
                                    <Badge key={label} variant="outline">
                                        {label}
                                    </Badge>
                                ))}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Dibuat oleh {role.createdBy ?? '-'} ·{' '}
                                {role.holders} pemegang
                                {role.reviewNote &&
                                    ` · Catatan: ${role.reviewNote}`}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {role.canReview && (
                                    <>
                                        <Button
                                            size="sm"
                                            onClick={() => approve(role)}
                                        >
                                            <CircleCheck />
                                            Setujui
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setRejecting(role)}
                                        >
                                            <CircleX />
                                            Tolak
                                        </Button>
                                    </>
                                )}
                                {role.canEdit && (
                                    <>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setEditing(role)}
                                        >
                                            <Pencil />
                                            Ubah
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => remove(role)}
                                        >
                                            <Trash2 />
                                            Hapus
                                        </Button>
                                    </>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {editing && (
                <RoleDialog
                    team={team}
                    role={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                />
            )}
            {rejecting && (
                <RejectDialog
                    team={team}
                    role={rejecting}
                    onClose={() => setRejecting(null)}
                />
            )}
        </div>
    );
}

function RoleDialog({
    team,
    role,
    onClose,
}: {
    team: TeamDetail;
    role: TeamRoleRow | null;
    onClose: () => void;
}) {
    const form = useForm({
        name: role?.name ?? '',
        description: role?.description ?? '',
        abilities: role?.abilities ?? ([] as string[]),
    });

    const submit = () => {
        const options = { preserveScroll: true, onSuccess: onClose };

        if (role) {
            form.put(roles.update.url([team.id, role.id]), options);
        } else {
            form.post(roles.store.url(team.id), options);
        }
    };

    return (
        <FormDialog
            onClose={onClose}
            title={role ? `Ubah ${role.name}` : 'Akses baru'}
            description={
                team.can.approveRoles
                    ? 'Akses yang Anda buat langsung aktif.'
                    : 'Akses akan dikirim ke Koordinator untuk disetujui.'
            }
            onSubmit={submit}
            processing={form.processing}
        >
            <div className="grid gap-2">
                <Label htmlFor="role-name">Nama akses</Label>
                <Input
                    id="role-name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    placeholder="mis. Koordinator Jadwal"
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="role-description">Keterangan</Label>
                <Input
                    id="role-description"
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                />
            </div>
            <div className="grid gap-2">
                <Label>Akses</Label>
                <AbilityChecklist
                    options={team.abilityOptions}
                    value={form.data.abilities}
                    onChange={(value) => form.setData('abilities', value)}
                />
                <InputError message={form.errors.abilities} />
            </div>
        </FormDialog>
    );
}

function RejectDialog({
    team,
    role,
    onClose,
}: {
    team: TeamDetail;
    role: TeamRoleRow;
    onClose: () => void;
}) {
    const form = useForm({ decision: 'reject', note: '' });

    const submit = () => {
        form.post(roles.review.url([team.id, role.id]), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <FormDialog
            onClose={onClose}
            title={`Tolak akses ${role.name}`}
            description="Alasan dikirim ke pembuatnya."
            onSubmit={submit}
            processing={form.processing}
            submitLabel="Tolak"
            submitVariant="destructive"
        >
            <textarea
                rows={3}
                value={form.data.note}
                onChange={(e) => form.setData('note', e.target.value)}
                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                aria-label="Alasan penolakan"
            />
            <InputError message={form.errors.note} />
        </FormDialog>
    );
}

function AccessTab({ team }: { team: TeamDetail }) {
    const form = useForm({ abilities: team.officerAbilities });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.put(officerAccess.url(team.id), { preserveScroll: true });
    };

    return (
        <form
            onSubmit={submit}
            className="flex max-w-2xl flex-col gap-4 panel p-5"
        >
            <div>
                <h2 className="font-semibold">Yang boleh dilakukan Pengurus</h2>
                <p className="text-sm text-muted-foreground">
                    Centang semua untuk menyamakan akses Pengurus dengan Ketua.
                    Hanya Ketua, Koordinator, dan Kepala Bidang yang dapat
                    mengubahnya.
                </p>
            </div>
            <AbilityChecklist
                options={team.allAbilities}
                value={form.data.abilities}
                onChange={(value) => form.setData('abilities', value)}
                disabled={!team.can.officerAccess}
            />
            {team.can.officerAccess && (
                <div className="flex gap-3">
                    <Button type="submit" disabled={form.processing}>
                        Simpan akses
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            form.setData(
                                'abilities',
                                team.allAbilities.map((option) => option.value),
                            )
                        }
                    >
                        Samakan dengan Ketua
                    </Button>
                </div>
            )}
        </form>
    );
}
