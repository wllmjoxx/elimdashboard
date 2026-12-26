import { Check, MailPlus, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import * as members from '@/routes/teams/members';
import type { EmailCheckResult } from './types';

type Person = { id: number; name: string; email: string; pending: boolean };

type Answer = {
    people: Person[];
    more: boolean;
    /** A whole address that was typed and is nobody in the list. */
    email: EmailCheckResult | null;
};

/** Who was chosen: people with an account, and addresses to invite. */
export type Picked = { people: Person[]; invites: string[] };

export const nobody: Picked = { people: [], invites: [] };

const initials = (name: string) =>
    name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0] ?? '')
        .join('')
        .toUpperCase();

/** Search among the accounts and tick who joins the team. */
export function MemberPicker({
    teamId,
    value,
    onChange,
}: {
    teamId: number;
    value: Picked;
    onChange: (value: Picked) => void;
}) {
    const [search, setSearch] = useState('');
    const [answer, setAnswer] = useState<Answer | null>(null);
    const [failed, setFailed] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const request = new AbortController();
        setLoading(true);

        const timer = window.setTimeout(
            async () => {
                try {
                    const response = await fetch(
                        members.candidates.url(teamId, {
                            query: { cari: search.trim() },
                        }),
                        {
                            headers: { Accept: 'application/json' },
                            credentials: 'same-origin',
                            signal: request.signal,
                        },
                    );

                    if (!response.ok) {
                        throw new Error(String(response.status));
                    }

                    setAnswer((await response.json()) as Answer);
                    setFailed(false);
                    setLoading(false);
                } catch {
                    if (!request.signal.aborted) {
                        setFailed(true);
                        setLoading(false);
                    }
                }
            },
            search ? 250 : 0,
        );

        return () => {
            window.clearTimeout(timer);
            request.abort();
        };
    }, [search, teamId]);

    const toggle = (person: Person) =>
        onChange({
            ...value,
            people: value.people.some((one) => one.id === person.id)
                ? value.people.filter((one) => one.id !== person.id)
                : [...value.people, person],
        });
    const toggleInvite = (email: string) =>
        onChange({
            ...value,
            invites: value.invites.includes(email)
                ? value.invites.filter((one) => one !== email)
                : [...value.invites, email],
        });
    const address = answer?.email ?? null;

    return (
        <div className="grid gap-3">
            <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    type="search"
                    autoFocus
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                        // Enter searches; it must not send the form.
                        if (event.key === 'Enter') {
                            event.preventDefault();
                        }
                    }}
                    placeholder="Cari nama atau email"
                    aria-label="Cari nama atau email"
                    className="pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
                />
                {loading && (
                    <Spinner className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                )}
            </div>

            {(value.people.length > 0 || value.invites.length > 0) && (
                <ul className="flex flex-wrap gap-2" aria-label="Terpilih">
                    {value.people.map((person) => (
                        <Chip
                            key={person.id}
                            label={person.name}
                            onRemove={() => toggle(person)}
                        />
                    ))}
                    {value.invites.map((email) => (
                        <Chip
                            key={email}
                            label={email}
                            onRemove={() => toggleInvite(email)}
                        />
                    ))}
                </ul>
            )}

            <div className="h-64 overflow-y-auto rounded-xl bg-muted/50">
                {failed ? (
                    <Note>Daftar gagal dimuat. Coba lagi.</Note>
                ) : address ? (
                    address.canAdd ? (
                        <Row
                            chosen={value.invites.includes(address.email)}
                            onClick={() => toggleInvite(address.email)}
                            mark={<MailPlus className="size-4" />}
                            title={`Undang ${address.email}`}
                            detail="Belum punya akun"
                        />
                    ) : (
                        <Note>{address.message}</Note>
                    )
                ) : answer && answer.people.length === 0 ? (
                    <Note>Tidak ada yang cocok</Note>
                ) : (
                    <>
                        {answer?.people.map((person) => (
                            <Row
                                key={person.id}
                                chosen={value.people.some(
                                    (one) => one.id === person.id,
                                )}
                                onClick={() => toggle(person)}
                                mark={initials(person.name)}
                                title={person.name}
                                detail={
                                    person.pending
                                        ? `${person.email} · menunggu persetujuan`
                                        : person.email
                                }
                            />
                        ))}
                        {answer?.more && (
                            <p className="px-4 py-3 text-center text-xs text-muted-foreground">
                                Ketik nama untuk mencari yang lain
                            </p>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

function Note({ children }: { children: string }) {
    return (
        <p className="grid h-full place-items-center px-6 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

function Row({
    chosen,
    onClick,
    mark,
    title,
    detail,
}: {
    chosen: boolean;
    onClick: () => void;
    mark: React.ReactNode;
    title: string;
    detail: string;
}) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={chosen}
            onClick={onClick}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors outline-none hover:bg-accent focus-visible:bg-accent"
        >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground/10 text-xs font-semibold">
                {mark}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                    {title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                    {detail}
                </span>
            </span>
            <span
                className={cn(
                    'grid size-5.5 shrink-0 place-items-center rounded-full border transition-colors',
                    chosen
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-foreground/25',
                )}
            >
                {chosen && <Check className="size-3.5" strokeWidth={3} />}
            </span>
        </button>
    );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
    return (
        <li>
            <button
                type="button"
                onClick={onRemove}
                aria-label={`Batal pilih ${label}`}
                className="flex max-w-56 items-center gap-1.5 rounded-full bg-primary/15 py-1 pr-2 pl-3 text-xs font-medium transition-colors hover:bg-primary/25"
            >
                <span className="truncate">{label}</span>
                <X className="size-3.5 shrink-0" />
            </button>
        </li>
    );
}
