import { router, useForm } from '@inertiajs/react';
import { Check, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SelectField } from '@/components/select-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ask } from '@/lib/ask';
import { showInIsland } from '@/lib/island';
import { cn } from '@/lib/utils';

type RoleRow = {
    role: string;
    label: string;
    target: number | null;
    where: string | null;
    canRemove: boolean;
};
type Person = { id: number; name: string; email: string };
type Answer = {
    people: (Person & { roles: RoleRow[] })[];
    divisions: { id: number; name: string; head: string | null }[];
    teams: { id: number; name: string }[];
    canPastor: boolean;
};

const URL = '/admin/peran';

async function read<T>(url: string, signal: AbortSignal): Promise<T> {
    const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        signal,
    });

    if (!response.ok) {
        throw new Error(String(response.status));
    }

    return (await response.json()) as T;
}

/** Who is Gembala, Kepala Bidang, Koordinator, Ketua or Anggota, and where. */
export function PeopleRoles() {
    const [answer, setAnswer] = useState<Answer | null>(null);
    const [failed, setFailed] = useState(false);
    const [search, setSearch] = useState('');
    const [giving, setGiving] = useState(false);
    const [turn, setTurn] = useState(0);
    const reload = useCallback(() => setTurn((now) => now + 1), []);

    useEffect(() => {
        const request = new AbortController();

        read<Answer>(URL, request.signal)
            .then((data) => {
                setAnswer(data);
                setFailed(false);
            })
            .catch(() => !request.signal.aborted && setFailed(true));

        return () => request.abort();
    }, [turn]);

    if (!answer) {
        return (
            <p className="panel p-8 text-center text-sm text-muted-foreground">
                {failed ? 'Daftar gagal dimuat. Coba lagi.' : 'Memuat…'}
            </p>
        );
    }

    const wanted = search.trim().toLowerCase();
    const people = answer.people.filter((person) =>
        [
            person.name,
            person.email,
            ...person.roles.map((r) => `${r.label} ${r.where ?? ''}`),
        ].some((text) => text.toLowerCase().includes(wanted)),
    );
    const remove = async (person: Person, row: RoleRow) => {
        const name = row.where ? `${row.label} ${row.where}` : row.label;

        if (await ask(`Cabut ${name} dari ${person.name}?`, 'Cabut')) {
            router.delete(URL, {
                data: {
                    user_id: person.id,
                    role: row.role,
                    target: row.target,
                },
                preserveScroll: true,
                preserveState: true,
                onSuccess: reload,
                onError: (errors) =>
                    showInIsland(Object.values(errors)[0] ?? 'Gagal.', 'error'),
            });
        }
    };

    return (
        <section className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3">
                <Input
                    type="search"
                    className="min-w-56 flex-1"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Cari nama, peran, atau tim"
                    aria-label="Cari nama, peran, atau tim"
                />
                <Button onClick={() => setGiving(true)}>
                    <Plus />
                    Beri peran
                </Button>
            </div>
            {people.length === 0 ? (
                <p className="panel p-8 text-center text-sm text-muted-foreground">
                    Tidak ada yang cocok
                </p>
            ) : (
                <ul className="divide-y panel p-0">
                    {people.map((person) => (
                        <li
                            key={person.id}
                            className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4"
                        >
                            <div className="w-64 max-w-full">
                                <p className="font-medium">{person.name}</p>
                                <p className="text-sm break-all text-muted-foreground">
                                    {person.email}
                                </p>
                            </div>
                            <ul className="flex flex-1 flex-wrap gap-2">
                                {person.roles.map((row) => (
                                    <li key={`${row.role}-${row.target}`}>
                                        <Badge
                                            variant="secondary"
                                            className="gap-1.5 py-1 pl-3"
                                        >
                                            {row.label}
                                            {row.where && (
                                                <span className="font-normal opacity-70">
                                                    {row.where}
                                                </span>
                                            )}
                                            {row.canRemove ? (
                                                <button
                                                    type="button"
                                                    aria-label={`Cabut ${row.label} ${row.where ?? ''} dari ${person.name}`}
                                                    onClick={() =>
                                                        void remove(person, row)
                                                    }
                                                    className="grid size-5 place-items-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <X className="size-3.5" />
                                                </button>
                                            ) : (
                                                <span className="w-1" />
                                            )}
                                        </Badge>
                                    </li>
                                ))}
                            </ul>
                        </li>
                    ))}
                </ul>
            )}
            {giving && (
                <GiveRoleDialog
                    answer={answer}
                    onClose={() => setGiving(false)}
                    onDone={() => {
                        setGiving(false);
                        reload();
                    }}
                />
            )}
        </section>
    );
}

function GiveRoleDialog({
    answer,
    onClose,
    onDone,
}: {
    answer: Answer;
    onClose: () => void;
    onDone: () => void;
}) {
    const form = useForm<{
        user_id: number | null;
        role: string;
        target: number | null;
    }>({ user_id: null, role: 'member', target: null });
    const { role, target } = form.data;
    const places = role === 'head' ? answer.divisions : answer.teams;
    const head =
        role === 'head' && answer.divisions.find((d) => d.id === target)?.head;

    return (
        <FormDialog
            onClose={onClose}
            title="Beri peran"
            onSubmit={() =>
                form.post(URL, {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: onDone,
                })
            }
            processing={form.processing}
            submitLabel="Simpan"
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid content-start gap-2">
                    <Label>Peran</Label>
                    <SelectField
                        aria-label="Peran"
                        value={role}
                        options={[
                            ...(answer.canPastor
                                ? [{ value: 'pastor', label: 'Gembala' }]
                                : []),
                            { value: 'head', label: 'Kepala Bidang' },
                            { value: 'coordinator', label: 'Koordinator' },
                            { value: 'leader', label: 'Ketua' },
                            { value: 'member', label: 'Anggota' },
                        ]}
                        onChange={(value) =>
                            form.setData((data) => ({
                                ...data,
                                role: value,
                                // A bidang is no team.
                                target:
                                    value === 'pastor' ||
                                    (value === 'head') !==
                                        (data.role === 'head')
                                        ? null
                                        : data.target,
                            }))
                        }
                    />
                    <InputError message={form.errors.role} />
                </div>
                {role !== 'pastor' && (
                    <div className="grid content-start gap-2">
                        <Label>{role === 'head' ? 'Bidang' : 'Tim'}</Label>
                        <SelectField
                            aria-label={role === 'head' ? 'Bidang' : 'Tim'}
                            value={target === null ? '' : String(target)}
                            placeholder={places.length ? 'Pilih' : 'Belum ada'}
                            options={places.map((place) => ({
                                value: String(place.id),
                                label: place.name,
                            }))}
                            onChange={(value) =>
                                form.setData('target', Number(value))
                            }
                        />
                        <InputError message={form.errors.target} />
                        {head && (
                            <p className="text-xs text-muted-foreground">
                                Menggantikan {head}
                            </p>
                        )}
                    </div>
                )}
            </div>
            <AccountPicker
                value={form.data.user_id}
                onChange={(id) => form.setData('user_id', id)}
            />
            <InputError message={form.errors.user_id} />
        </FormDialog>
    );
}

function AccountPicker({
    value,
    onChange,
}: {
    value: number | null;
    onChange: (id: number | null) => void;
}) {
    const [search, setSearch] = useState('');
    const [people, setPeople] = useState<Person[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const request = new AbortController();
        const timer = window.setTimeout(
            () =>
                read<{ people: Person[] }>(
                    `${URL}/calon?cari=${encodeURIComponent(search.trim())}`,
                    request.signal,
                )
                    .then((data) => {
                        setPeople(data.people);
                        setFailed(false);
                    })
                    .catch(() => !request.signal.aborted && setFailed(true)),
            search ? 250 : 0,
        );

        return () => {
            window.clearTimeout(timer);
            request.abort();
        };
    }, [search]);

    return (
        <div className="grid gap-2">
            <Label htmlFor="role-person">Orang</Label>
            <Input
                id="role-person"
                type="search"
                value={search}
                onChange={(event) => {
                    setSearch(event.target.value);
                    onChange(null);
                }}
                onKeyDown={(event) => {
                    // Enter searches; it must not send the form.
                    if (event.key === 'Enter') {
                        event.preventDefault();
                    }
                }}
                placeholder="Cari nama atau email"
            />
            <div
                role="radiogroup"
                aria-label="Orang"
                className="h-56 overflow-y-auto rounded-xl bg-muted/50"
            >
                {failed || people?.length === 0 ? (
                    <p className="grid h-full place-items-center px-6 text-center text-sm text-muted-foreground">
                        {failed
                            ? 'Daftar gagal dimuat. Coba lagi.'
                            : 'Tidak ada yang cocok'}
                    </p>
                ) : (
                    people?.map((person) => (
                        <button
                            key={person.id}
                            type="button"
                            role="radio"
                            aria-checked={value === person.id}
                            onClick={() => onChange(person.id)}
                            className={cn(
                                'flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors outline-none hover:bg-accent focus-visible:bg-accent',
                                value === person.id && 'bg-primary/15',
                            )}
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium">
                                    {person.name}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {person.email}
                                </span>
                            </span>
                            {value === person.id && (
                                <Check className="size-4 shrink-0 text-primary" />
                            )}
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}
