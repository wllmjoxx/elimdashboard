import { router } from '@inertiajs/react';
import { ListFilter, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PositionOptions } from '@/modules/teams/position-dialog';

export type MemberFilters = {
    q: string;
    role: string;
    team: number | null;
    church: number | null;
};

const URL = '/admin/members';

/** The query of a filtered list, without what is not filled in. */
export const memberQuery = (status: string, filters: MemberFilters) => ({
    status,
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
});

const roles = [
    { value: '', label: 'Semua role' },
    { value: 'superadmin', label: 'Superadmin' },
    { value: 'pastor', label: 'Gembala' },
    { value: 'admin', label: 'Admin' },
    { value: 'prayer-team', label: 'Tim Doa' },
    { value: 'head', label: 'Kepala Bidang' },
    { value: 'coordinator', label: 'Koordinator' },
    { value: 'leader', label: 'Ketua' },
    { value: 'officer', label: 'Pengurus' },
    { value: 'member', label: 'Anggota tim' },
    { value: 'none', label: 'Jemaat saja' },
];

/** Search by name, email or phone; role, team and branch under "Filter". */
export function MemberSearch({
    status,
    filters,
    positions,
    churches,
}: {
    status: string;
    filters: MemberFilters;
    positions: PositionOptions | null;
    churches: { id: number; name: string }[];
}) {
    const chosen = [filters.role, filters.team, filters.church].filter(
        Boolean,
    ).length;
    const [open, setOpen] = useState(chosen > 0);
    const [search, setSearch] = useState(filters.q);
    const latest = useRef(filters);
    latest.current = filters;
    const sent = useRef(filters.q);

    // The list was opened anew with another search: show that one. An answer
    // to what was typed here never overwrites what is being typed now.
    useEffect(() => {
        if (filters.q !== sent.current) {
            sent.current = filters.q;
            setSearch(filters.q);
        }
    }, [filters.q]);

    const go = (patch: Partial<MemberFilters>) => {
        sent.current = patch.q ?? sent.current;
        router.get(URL, memberQuery(status, { ...latest.current, ...patch }), {
            preserveScroll: true,
            preserveState: true,
            replace: true,
        });
    };

    useEffect(() => {
        if (search.trim() === latest.current.q) {
            return;
        }

        const timer = window.setTimeout(() => go({ q: search.trim() }), 300);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const canFilter = positions !== null || churches.length > 1;

    return (
        <div className="flex flex-col gap-3">
            <div className="flex gap-3">
                <div className="relative min-w-0 flex-1 sm:max-w-md">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        type="search"
                        className="pl-10"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Cari nama, email, atau nomor HP"
                        aria-label="Cari nama, email, atau nomor HP"
                    />
                </div>
                {canFilter && (
                    <Button
                        variant="outline"
                        aria-expanded={open}
                        onClick={() => setOpen(!open)}
                    >
                        <ListFilter />
                        Filter{chosen > 0 && ` (${chosen})`}
                    </Button>
                )}
            </div>
            {open && canFilter && (
                <div className="flex flex-wrap items-end gap-4 panel p-5">
                    {positions && (
                        <>
                            <div className="grid min-w-44 flex-1 gap-2">
                                <Label>Role</Label>
                                <SelectField
                                    aria-label="Role"
                                    value={filters.role}
                                    options={roles}
                                    onChange={(role) => go({ role })}
                                />
                            </div>
                            <div className="grid min-w-44 flex-1 gap-2">
                                <Label>Tim</Label>
                                <SelectField
                                    aria-label="Tim"
                                    value={filters.team ?? ''}
                                    options={[
                                        { value: '', label: 'Semua tim' },
                                        ...positions.teams.map((team) => ({
                                            value: String(team.id),
                                            label: team.name,
                                        })),
                                    ]}
                                    onChange={(team) =>
                                        go({ team: Number(team) || null })
                                    }
                                />
                            </div>
                        </>
                    )}
                    {churches.length > 1 && (
                        <div className="grid min-w-44 flex-1 gap-2">
                            <Label>Cabang</Label>
                            <SelectField
                                aria-label="Cabang"
                                value={filters.church ?? ''}
                                options={[
                                    { value: '', label: 'Semua cabang' },
                                    ...churches.map((church) => ({
                                        value: String(church.id),
                                        label: church.name,
                                    })),
                                ]}
                                onChange={(church) =>
                                    go({ church: Number(church) || null })
                                }
                            />
                        </div>
                    )}
                    {chosen > 0 && (
                        <Button
                            variant="outline"
                            className="max-sm:w-full"
                            onClick={() =>
                                go({ role: '', team: null, church: null })
                            }
                        >
                            Hapus filter
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
