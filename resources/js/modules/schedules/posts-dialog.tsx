import { router, useForm } from '@inertiajs/react';
import { ChevronDown, ChevronUp, Minus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { PositionRow, Settings } from '@/modules/schedules/types';
import { teamUrl, weekdays } from '@/modules/schedules/types';
import { postTotal } from './flow';
import { ask } from '@/lib/ask';

type Service = Settings['services'][number];

export const weeks = [
    'Setiap minggu',
    'Minggu ke-1',
    'Minggu ke-2',
    'Minggu ke-3',
    'Minggu ke-4',
    'Minggu terakhir',
    'Tanggal tertentu',
];

/** Held once, on its own date. */
const ONE_DATE = 6;

/** Ibadah Raya or komisi: how often people serve is counted apart. */
export function KindField({
    value,
    onChange,
}: {
    value: 'raya' | 'komisi';
    onChange: (value: 'raya' | 'komisi') => void;
}) {
    return (
        <div className="grid gap-2">
            <Label>Jenis ibadah</Label>
            <SegmentedTabs
                className="bg-muted shadow-none"
                tabs={[
                    { key: 'raya', title: 'Ibadah Raya' },
                    { key: 'komisi', title: 'Ibadah Komisi' },
                ]}
                value={value}
                onChange={onChange}
            />
        </div>
    );
}

/** One tab per service: when it is, and how many people each post takes. */
export function PostsDialog({
    teamId,
    month,
    services: saved,
    positions,
    onClose,
}: {
    teamId: number;
    month: string;
    services: Service[];
    positions: PositionRow[];
    onClose: () => void;
}) {
    const form = useForm({
        // Never filled in yet: start from every position's usual number.
        services: saved.map((service) => ({
            ...service,
            week: service.week ?? 0,
            positions:
                service.positions ??
                Object.fromEntries(
                    positions.map((p) => [String(p.id), p.defaultSlots]),
                ),
        })) as Service[],
    });
    // Top to bottom; one added meanwhile comes last.
    const [order, setOrder] = useState(() => positions.map((p) => p.id));
    const rank = (id: number) => {
        const at = order.indexOf(id);

        return at < 0 ? order.length : at;
    };
    const sorted = [...positions].sort((a, b) => rank(a.id) - rank(b.id));
    const move = (index: number, by: 1 | -1) => {
        const ids = sorted.map((p) => p.id);
        [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
        setOrder(ids);
    };
    const [tab, setTab] = useState(0);
    const [newPosition, setNewPosition] = useState('');
    const services = form.data.services;
    const service = services[tab];
    const errors = form.errors as Record<string, string | undefined>;
    const inMonth = !service?.date || service.date.startsWith(month);
    const [year, number] = month.split('-').map(Number);
    const lastDay = `${month}-${new Date(year, number, 0).getDate()}`;

    const change = (index: number, patch: Partial<Service>) =>
        form.setData((data) => ({
            services: data.services.map((s, i) =>
                i === index ? { ...s, ...patch } : s,
            ),
        }));
    const setPost = (id: number, value: number) =>
        change(tab, {
            positions: {
                ...service?.positions,
                [String(id)]: Math.min(20, Math.max(0, value || 0)),
            },
        });

    // A position added here is wanted in the service on screen.
    const known = useRef(new Set(positions.map((p) => p.id)));
    useEffect(() => {
        for (const p of positions) {
            if (!known.current.has(p.id)) {
                known.current.add(p.id);
                setPost(p.id, 1);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [positions]);

    const addPosition = () =>
        newPosition.trim() &&
        router.post(
            `/pelayanan/tim/${teamId}/jadwal/posisi`,
            {
                name: newPosition.trim(),
                default_slots: 1,
                sort: positions.length,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setNewPosition(''),
            },
        );
    const removePosition = async (p: PositionRow) =>
        (await ask(
            `Hapus posisi ${p.name} dari semua ibadah? Petugasnya ikut terhapus.`,
        )) &&
        router.delete(`/pelayanan/tim/${teamId}/jadwal/posisi/${p.id}`, {
            preserveScroll: true,
            preserveState: true,
        });

    const save = () => {
        form.transform((data) => ({
            ...data,
            order: sorted.map((p) => p.id),
        }));
        form.put(teamUrl(teamId, '/ibadah-rutin', month), {
            preserveScroll: true,
            onSuccess: onClose,
            onError: (all) => {
                const first = /^services\.(\d+)/.exec(
                    Object.keys(all)[0] ?? '',
                );

                if (first) {
                    setTab(Number(first[1]));
                }
            },
        });
    };

    return (
        <FormDialog
            onClose={onClose}
            title="Posisi petugas tiap ibadah"
            description="Isi jumlah orang di tiap posisi. 0 berarti tidak dipakai."
            onSubmit={save}
            processing={form.processing}
            submitLabel="Simpan posisi"
            size="lg"
        >
            <div className="flex flex-wrap gap-2" role="tablist">
                {services.map((s, index) => (
                    <button
                        key={index}
                        type="button"
                        role="tab"
                        aria-selected={index === tab}
                        onClick={() => setTab(index)}
                        className={cn(
                            'rounded-full px-4 py-2 text-sm font-medium transition-colors',
                            index === tab
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted hover:bg-muted/70',
                        )}
                    >
                        {s.name || 'Ibadah'}{' '}
                        <span className="tabular-nums opacity-70">
                            {postTotal(s)}
                        </span>
                    </button>
                ))}
                <Button
                    type="button"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => {
                        form.setData('services', [
                            ...services,
                            {
                                name: '',
                                weekday: 0,
                                week: 0,
                                time: '08:00',
                                positions: {},
                            },
                        ]);
                        setTab(services.length);
                    }}
                >
                    <Plus />
                    Ibadah
                </Button>
            </div>
            <InputError message={errors.services} />

            {service && (
                <>
                    <KindField
                        value={service.kind ?? 'raya'}
                        onChange={(kind) => change(tab, { kind })}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="post-name">Nama ibadah</Label>
                            <Input
                                id="post-name"
                                value={service.name}
                                placeholder="mis. Ibadah Doa Impartasi"
                                onChange={(e) =>
                                    change(tab, { name: e.target.value })
                                }
                            />
                            <InputError
                                message={errors[`services.${tab}.name`]}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="post-time">Jam mulai</Label>
                            <Input
                                id="post-time"
                                type="time"
                                value={service.time}
                                onChange={(e) =>
                                    change(tab, { time: e.target.value })
                                }
                            />
                            <InputError
                                message={errors[`services.${tab}.time`]}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>Berapa kali</Label>
                            <SelectField
                                value={service.week ?? 0}
                                aria-label="Berapa kali"
                                options={weeks.map((week, i) => ({
                                    value: String(i),
                                    label: week,
                                }))}
                                onChange={(value) =>
                                    change(tab, { week: Number(value) })
                                }
                            />
                        </div>
                        {service.week === ONE_DATE ? (
                            <div className="grid gap-2">
                                <Label htmlFor="post-date">Tanggal</Label>
                                <Input
                                    id="post-date"
                                    type="date"
                                    value={service.date ?? ''}
                                    // The month on screen is the one that follows.
                                    min={inMonth ? `${month}-01` : undefined}
                                    max={inMonth ? lastDay : undefined}
                                    onChange={(e) =>
                                        change(tab, { date: e.target.value })
                                    }
                                />
                                <InputError
                                    message={errors[`services.${tab}.date`]}
                                />
                            </div>
                        ) : (
                            <div className="grid gap-2">
                                <Label>Hari</Label>
                                <SelectField
                                    value={service.weekday}
                                    aria-label="Hari"
                                    options={weekdays.map((day, i) => ({
                                        value: String(i),
                                        label: day,
                                    }))}
                                    onChange={(value) =>
                                        change(tab, { weekday: Number(value) })
                                    }
                                />
                            </div>
                        )}
                    </div>

                    <div className="grid gap-2">
                        <Label>Posisi di {service.name || 'ibadah ini'}</Label>
                        <InputError
                            message={errors[`services.${tab}.positions`]}
                        />
                        {positions.length > 0 && (
                            <ul className="divide-y overflow-hidden rounded-xl bg-muted">
                                {sorted.map((p, index) => {
                                    const count =
                                        service.positions?.[String(p.id)] ?? 0;

                                    return (
                                        <li
                                            key={p.id}
                                            className="flex items-center gap-1 py-2 pr-2 pl-2 sm:gap-2"
                                        >
                                            <span className="flex flex-col">
                                                {([-1, 1] as const).map(
                                                    (by) => (
                                                        <button
                                                            key={by}
                                                            type="button"
                                                            aria-label={`${by < 0 ? 'Naikkan' : 'Turunkan'} ${p.name}`}
                                                            disabled={
                                                                !sorted[
                                                                    index + by
                                                                ]
                                                            }
                                                            onClick={() =>
                                                                move(index, by)
                                                            }
                                                            className="grid h-5 w-8 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-25"
                                                        >
                                                            {by < 0 ? (
                                                                <ChevronUp className="size-4" />
                                                            ) : (
                                                                <ChevronDown className="size-4" />
                                                            )}
                                                        </button>
                                                    ),
                                                )}
                                            </span>
                                            <span
                                                className={cn(
                                                    'flex-1 text-sm',
                                                    count > 0
                                                        ? 'font-medium'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {p.name}
                                            </span>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                aria-label={`Kurangi ${p.name}`}
                                                disabled={count === 0}
                                                onClick={() =>
                                                    setPost(p.id, count - 1)
                                                }
                                            >
                                                <Minus />
                                            </Button>
                                            <span
                                                className="w-6 text-center text-sm font-semibold tabular-nums"
                                                aria-label={`${count} orang`}
                                            >
                                                {count}
                                            </span>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                aria-label={`Tambah ${p.name}`}
                                                onClick={() =>
                                                    setPost(p.id, count + 1)
                                                }
                                            >
                                                <Plus />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="text-muted-foreground"
                                                aria-label={`Hapus posisi ${p.name}`}
                                                onClick={() =>
                                                    removePosition(p)
                                                }
                                            >
                                                <Trash2 />
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        <div className="flex gap-2">
                            <Input
                                placeholder="Posisi baru, mis. Kamera"
                                aria-label="Posisi baru"
                                value={newPosition}
                                onChange={(e) => setNewPosition(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        addPosition();
                                    }
                                }}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                disabled={!newPosition.trim()}
                                onClick={addPosition}
                            >
                                <Plus />
                                Tambah
                            </Button>
                        </div>
                    </div>

                    <Button
                        type="button"
                        variant="ghost"
                        className="self-start text-destructive"
                        disabled={services.length === 1}
                        onClick={() => {
                            form.setData(
                                'services',
                                services.filter((_, i) => i !== tab),
                            );
                            setTab(Math.max(0, tab - 1));
                        }}
                    >
                        <Trash2 />
                        Hapus {service.name || 'ibadah ini'}
                    </Button>
                </>
            )}
        </FormDialog>
    );
}
