import { router, useForm } from '@inertiajs/react';
import { X } from 'lucide-react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SelectField } from '@/components/select-field';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { ask } from '@/lib/ask';
import { showInIsland } from '@/lib/island';

/** What someone is, and where: "Ketua Tim, Multimedia". */
export type Position = {
    role: string;
    label: string;
    target: number | null;
    where: string | null;
    canRemove: boolean;
};

export type PositionOptions = {
    canAssign: boolean;
    /** Roles for the whole branch this person may give. */
    gives: { value: string; label: string }[];
    teams: { id: number; name: string }[];
    divisions: { id: number; name: string; head: string | null }[];
};

const URL = '/admin/peran';

export function PositionBadge({
    position,
    onRemove,
}: {
    position: Position;
    onRemove?: () => void;
}) {
    return (
        <Badge variant="secondary" className="gap-1.5">
            {position.label}
            {position.where && (
                <span className="font-normal opacity-70">{position.where}</span>
            )}
            {onRemove && (
                <button
                    type="button"
                    aria-label={`Cabut ${position.label} ${position.where ?? ''}`}
                    onClick={onRemove}
                    className="-mr-1 grid size-5 place-items-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <X className="size-3.5" />
                </button>
            )}
        </Badge>
    );
}

/** Gives one person a role, or takes one away. */
export function PositionDialog({
    person,
    options,
    onClose,
}: {
    person: { id: number; name: string; positions: Position[] };
    options: PositionOptions;
    onClose: () => void;
}) {
    const form = useForm<{
        user_id: number;
        role: string;
        target: number | null;
    }>({ user_id: person.id, role: 'member', target: null });
    const errors = form.errors as Record<string, string | undefined>;
    const { role, target } = form.data;
    // Admin and Gembala belong to no bidang or team.
    const wholeBranch = (value: string) =>
        options.gives.some((give) => give.value === value);
    const places = role === 'head' ? options.divisions : options.teams;
    const head =
        role === 'head' && options.divisions.find((d) => d.id === target)?.head;

    const remove = async (position: Position) => {
        const name = [position.label, position.where].filter(Boolean).join(' ');

        if (await ask(`Cabut ${name} dari ${person.name}?`, 'Cabut')) {
            router.delete(URL, {
                data: {
                    user_id: person.id,
                    role: position.role,
                    target: position.target,
                },
                preserveScroll: true,
                preserveState: true,
                onError: (all) =>
                    showInIsland(Object.values(all)[0] ?? 'Gagal.', 'error'),
            });
        }
    };

    return (
        <FormDialog
            onClose={onClose}
            title={`Role ${person.name}`}
            onSubmit={() =>
                form.post(URL, {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
        >
            {person.positions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {person.positions.map((position) => (
                        <PositionBadge
                            key={`${position.role}-${position.target}`}
                            position={position}
                            onRemove={
                                position.canRemove
                                    ? () => void remove(position)
                                    : undefined
                            }
                        />
                    ))}
                </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid content-start gap-2">
                    <Label>Role baru</Label>
                    <SelectField
                        aria-label="Role baru"
                        value={role}
                        options={[
                            ...options.gives,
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
                                    wholeBranch(value) ||
                                    (value === 'head') !==
                                        (data.role === 'head')
                                        ? null
                                        : data.target,
                            }))
                        }
                    />
                    <InputError message={errors.role} />
                </div>
                {!wholeBranch(role) && (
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
                        <InputError message={errors.target} />
                        {head && (
                            <p className="text-xs text-muted-foreground">
                                Menggantikan {head}
                            </p>
                        )}
                    </div>
                )}
            </div>
            <InputError
                message={errors.user_id ?? errors.level ?? errors.emails}
            />
        </FormDialog>
    );
}
