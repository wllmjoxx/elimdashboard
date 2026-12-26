import { Head, Link, router } from '@inertiajs/react';
import {
    Check,
    MailPlus,
    MessageSquareMore,
    MoreHorizontal,
    Power,
    UserCog,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { showInIsland } from '@/lib/island';
import { InviteDialog } from '@/modules/members/invite-dialog';
import { memberQuery, MemberSearch } from '@/modules/members/member-search';
import type { MemberFilters } from '@/modules/members/member-search';
import { PositionBadge, PositionDialog } from '@/modules/teams/position-dialog';
import type {
    Position,
    PositionOptions,
} from '@/modules/teams/position-dialog';
import {
    approve,
    index,
    reject,
    requestInfo,
    show,
    status as statusRoute,
} from '@/routes/members';

type Status = 'pending' | 'active' | 'rejected' | 'inactive';

type Member = {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    church: string | null;
    roles: string[];
    reviewNote: string | null;
    deletionRequested: boolean;
    registeredAt: string | null;
    approvedAt: string | null;
    positions: Position[];
    /** Has an account but never signed in. */
    unopened: boolean;
    can: { review: boolean; deactivate: boolean; assign: boolean };
};

type Props = {
    status: Status;
    statuses: { value: Status; label: string; count: number }[];
    members: {
        data: Member[];
        links: { url: string | null; label: string; active: boolean }[];
        total: number;
    };
    showChurch: boolean;
    filters: MemberFilters;
    /** Null when the team module is off. */
    positions: PositionOptions | null;
    churches: { id: number; name: string }[];
    canInvite: boolean;
};

type NoteAction = { kind: 'reject' | 'request-info'; member: Member };

const dateFormat = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});

function formatDate(value: string | null): string {
    return value ? dateFormat.format(new Date(value)) : '-';
}

/** Dialog asking for the rejection reason or the missing data. */
function NoteDialog({
    action,
    onClose,
}: {
    action: NoteAction | null;
    onClose: () => void;
}) {
    const [note, setNote] = useState('');
    const [error, setError] = useState<string>();
    const [processing, setProcessing] = useState(false);
    const isReject = action?.kind === 'reject';

    const submit = () => {
        if (!action) {
            return;
        }

        const route = isReject ? reject : requestInfo;

        router.post(
            route.url(action.member.id),
            { note },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onError: (errors) => setError(errors.note),
                onSuccess: () => {
                    setNote('');
                    setError(undefined);
                    onClose();
                },
            },
        );
    };

    return (
        <Dialog
            open={action !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {isReject ? 'Tolak pendaftaran' : 'Minta lengkapi data'}
                    </DialogTitle>
                    <DialogDescription>
                        {isReject
                            ? `Alasan akan dikirim lewat email ke ${action?.member.name}.`
                            : `Pesan akan dikirim lewat email ke ${action?.member.name}. Pendaftaran tetap menunggu.`}
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-2">
                    <Label htmlFor="note">
                        {isReject ? 'Alasan' : 'Pesan'}
                    </Label>
                    <textarea
                        id="note"
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        rows={4}
                        maxLength={1000}
                        className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        placeholder={
                            isReject
                                ? 'Contoh: data tidak dapat kami verifikasi.'
                                : 'Contoh: mohon kirim nomor HP yang aktif.'
                        }
                    />
                    <InputError message={error} />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        Batal
                    </Button>
                    <Button
                        variant={isReject ? 'destructive' : 'default'}
                        onClick={submit}
                        disabled={processing || note.trim() === ''}
                    >
                        {isReject ? 'Tolak' : 'Kirim'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

const post = (url: string, data: Record<string, string> = {}) =>
    router.post(url, data, {
        preserveScroll: true,
        onError: (errors) =>
            showInIsland(Object.values(errors)[0] ?? 'Gagal.', 'error'),
    });

/** The same columns for the heading and every row, whatever they hold. */
const row = 'grid items-center gap-x-6 gap-y-3 px-5';
const columns = {
    decided:
        'grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)_minmax(0,3fr)_6.5rem_7.5rem]',
    // Nobody waiting has a role yet; the decision needs the room.
    pending:
        'grid-cols-1 lg:grid-cols-[minmax(0,6fr)_minmax(0,3fr)_6.5rem_19rem]',
};

function MemberRow({
    member,
    status,
    showChurch,
    onAssign,
    onNote,
}: {
    member: Member;
    status: Status;
    showChurch: boolean;
    onAssign: () => void;
    onNote: (kind: NoteAction['kind']) => void;
}) {
    const pending = status === 'pending';
    const inactive = status === 'inactive';
    const active = (status === 'active' || inactive) && member.can.deactivate;
    const invited = member.unopened && member.can.review;

    return (
        <li
            className={cn(
                row,
                pending ? columns.pending : columns.decided,
                'py-4',
            )}
        >
            <div className="min-w-0">
                <Link
                    href={show.url(member.id)}
                    className="font-medium break-words underline-offset-4 hover:underline"
                >
                    {member.name}
                </Link>
                <p className="[overflow-wrap:anywhere] text-muted-foreground">
                    {member.email}
                </p>
                {member.phone && (
                    <p className="text-muted-foreground">{member.phone}</p>
                )}
                {member.reviewNote && (
                    <p className="mt-1 text-xs text-muted-foreground">
                        Catatan: {member.reviewNote}
                    </p>
                )}
            </div>

            {!pending && (
                <div className="flex flex-wrap gap-1.5 max-lg:order-last max-lg:col-span-2 max-lg:empty:hidden">
                    {member.positions.map((position) => (
                        <PositionBadge
                            key={`${position.role}-${position.target}`}
                            position={position}
                        />
                    ))}
                    {member.unopened && (
                        <Badge variant="outline">Belum buat password</Badge>
                    )}
                    {member.deletionRequested && (
                        <Badge variant="destructive">Minta dihapus</Badge>
                    )}
                </div>
            )}

            <span className="text-muted-foreground max-lg:hidden">
                {showChurch && (member.church ?? '-')}
            </span>
            <span className="whitespace-nowrap text-muted-foreground max-lg:hidden">
                {formatDate(pending ? member.registeredAt : member.approvedAt)}
            </span>

            {pending && member.can.review ? (
                <div className="flex gap-2 max-sm:grid max-sm:grid-cols-3 lg:justify-end">
                    <Button
                        size="sm"
                        onClick={() => post(approve.url(member.id))}
                    >
                        <Check className="max-sm:hidden" />
                        Setujui
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onNote('request-info')}
                    >
                        <MessageSquareMore className="max-sm:hidden" />
                        Minta data
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onNote('reject')}
                    >
                        <X className="max-sm:hidden" />
                        Tolak
                    </Button>
                </div>
            ) : (
                <div className="flex items-center justify-end gap-1">
                    {member.can.assign && (
                        <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Role ${member.name}`}
                            onClick={onAssign}
                        >
                            <UserCog />
                            Role
                        </Button>
                    )}
                    {(active || invited) && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    className="size-8"
                                    aria-label={`Lainnya untuk ${member.name}`}
                                >
                                    <MoreHorizontal />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {invited && (
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            post(
                                                `/admin/members/${member.id}/undang-ulang`,
                                            )
                                        }
                                    >
                                        <MailPlus />
                                        Kirim ulang undangan
                                    </DropdownMenuItem>
                                )}
                                {active && (
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            post(statusRoute.url(member.id), {
                                                status: inactive
                                                    ? 'active'
                                                    : 'inactive',
                                            })
                                        }
                                    >
                                        <Power />
                                        {inactive ? 'Aktifkan' : 'Nonaktifkan'}
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            )}
        </li>
    );
}

export default function MembersIndex({
    status,
    statuses,
    members,
    showChurch,
    filters,
    positions,
    churches,
    canInvite,
}: Props) {
    const [inviting, setInviting] = useState(false);
    const [assigning, setAssigning] = useState<number | null>(null);
    // From the list, so it follows what was just changed.
    const person = members.data.find((member) => member.id === assigning);
    const searching = Object.values(filters).some(Boolean);
    const [noteAction, setNoteAction] = useState<NoteAction | null>(null);

    return (
        <>
            <Head title="Pengguna" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={Users}
                    title="Pengguna"
                    actions={
                        canInvite && (
                            <Button onClick={() => setInviting(true)}>
                                <MailPlus />
                                Invite
                            </Button>
                        )
                    }
                />

                <SegmentedTabs
                    aria-label="Status akun"
                    value={status}
                    tabs={statuses.map((item) => ({
                        key: item.value,
                        title: item.label,
                        count: item.count,
                        href: index.url({
                            query: memberQuery(item.value, filters),
                        }),
                    }))}
                />
                <MemberSearch
                    status={status}
                    filters={filters}
                    positions={positions}
                    churches={churches}
                />

                {members.data.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                        {searching
                            ? 'Tidak ada yang cocok.'
                            : 'Tidak ada akun dengan status ini.'}
                    </p>
                ) : (
                    <div className="panel p-0 text-sm">
                        <div
                            aria-hidden
                            className={cn(
                                row,
                                status === 'pending'
                                    ? columns.pending
                                    : columns.decided,
                                'hidden border-b py-3 text-xs font-medium text-muted-foreground lg:grid',
                            )}
                        >
                            <span>Nama</span>
                            {status !== 'pending' && <span>Role</span>}
                            <span>{showChurch && 'Cabang'}</span>
                            <span>
                                {status === 'pending'
                                    ? 'Mendaftar'
                                    : 'Disetujui'}
                            </span>
                        </div>
                        <ul className="divide-y">
                            {members.data.map((member) => (
                                <MemberRow
                                    key={member.id}
                                    member={member}
                                    status={status}
                                    showChurch={showChurch}
                                    onAssign={() => setAssigning(member.id)}
                                    onNote={(kind) =>
                                        setNoteAction({ kind, member })
                                    }
                                />
                            ))}
                        </ul>
                    </div>
                )}

                {members.links.length > 3 && (
                    <nav aria-label="Halaman" className="flex flex-wrap gap-1">
                        {members.links.map((link) =>
                            link.url ? (
                                <Link
                                    key={link.label}
                                    href={link.url}
                                    preserveScroll
                                    className={cn(
                                        'rounded-md border px-3 py-1 text-sm',
                                        link.active &&
                                            'bg-primary text-primary-foreground',
                                    )}
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : null,
                        )}
                    </nav>
                )}
            </div>

            {inviting && (
                <InviteDialog
                    churches={churches}
                    onClose={() => setInviting(false)}
                />
            )}
            {person && positions && (
                <PositionDialog
                    key={person.id}
                    person={person}
                    options={positions}
                    onClose={() => setAssigning(null)}
                />
            )}
            <NoteDialog
                action={noteAction}
                onClose={() => setNoteAction(null)}
            />
        </>
    );
}

MembersIndex.layout = {
    breadcrumbs: [{ title: 'Pengguna', href: '/admin/members' }],
};
