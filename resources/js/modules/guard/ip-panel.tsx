import { router, useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ask } from '@/lib/ask';
import { cn } from '@/lib/utils';

type Address = {
    id: number;
    ip: string;
    state: 'verify' | 'blocked' | 'safe';
    scope: 'all' | 'login';
    label: string | null;
    hits: number;
    until: string | null;
    by: string | null;
};

export type IpPanelProps = {
    current: string;
    marked: Address[];
    safe: Address[];
};

const states = {
    verify: {
        label: 'Verifikasi',
        className: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    },
    blocked: {
        label: 'Diblokir',
        className: 'bg-destructive/12 text-destructive dark:text-red-400',
    },
    safe: {
        label: 'Aman',
        className: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
    },
} as const;

function left(until: string | null): string | null {
    if (!until) {
        return null;
    }

    const minutes = Math.max(
        1,
        Math.ceil((new Date(until).getTime() - Date.now()) / 60_000),
    );

    return `Sisa ${minutes < 60 ? `${minutes} menit` : `${Math.ceil(minutes / 60)} jam`}`;
}

const warning = (ip: string) =>
    `Blokir ${ip} selama 24 jam? Semua perangkat di jaringan itu tidak bisa membuka situs dan aplikasi.`;

/** Addresses that solve a puzzle first, are closed, or are never marked. */
export function IpPanel({ current, marked, safe }: IpPanelProps) {
    const [adding, setAdding] = useState<'blocked' | 'safe' | null>(null);
    const release = (item: Address) =>
        router.delete(`/admin/pengaman-ip/${item.id}`, {
            preserveScroll: true,
        });
    const block = async (item: Address) => {
        if (await ask(warning(item.ip), 'Blokir')) {
            router.post(
                '/admin/pengaman-ip',
                { ip: item.ip, state: 'blocked', label: item.label },
                { preserveScroll: true },
            );
        }
    };

    const list = (items: Address[], empty: string) =>
        items.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">{empty}</p>
        ) : (
            <ul className="divide-y">
                {items.map((item) => (
                    <li
                        key={item.id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
                    >
                        <div className="min-w-0 flex-1 basis-48">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                <span className="break-all tabular-nums">
                                    {item.ip}
                                </span>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                                        states[item.state].className,
                                    )}
                                >
                                    {states[item.state].label}
                                </span>
                            </p>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                                {[
                                    item.label,
                                    item.state === 'verify' &&
                                        (item.scope === 'login'
                                            ? 'Mencoba masuk ke banyak akun'
                                            : `Mencari celah, ${item.hits} kali`),
                                    item.state === 'blocked' &&
                                        item.by &&
                                        `Oleh ${item.by}`,
                                    item.ip === current && 'IP Anda saat ini',
                                    left(item.until),
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            {item.state === 'verify' && item.ip !== current && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void block(item)}
                                >
                                    Blokir
                                </Button>
                            )}
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => release(item)}
                            >
                                {item.state === 'safe' ? 'Hapus' : 'Lepas'}
                            </Button>
                        </div>
                    </li>
                ))}
            </ul>
        );

    return (
        <div className="grid items-start gap-4 lg:grid-cols-2">
            <section className="panel p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="font-semibold">IP yang ditandai</h2>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAdding('blocked')}
                    >
                        <Plus />
                        Blokir IP
                    </Button>
                </div>
                {list(marked, 'Tidak ada IP yang ditandai.')}
            </section>
            <section className="panel p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="font-semibold">Daftar aman</h2>
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAdding('safe')}
                    >
                        <Plus />
                        Tambah IP
                    </Button>
                </div>
                {list(
                    safe,
                    'Tambahkan WiFi gereja supaya tidak pernah ditandai.',
                )}
            </section>
            {adding && (
                <AddDialog
                    state={adding}
                    current={current}
                    onClose={() => setAdding(null)}
                />
            )}
        </div>
    );
}

function AddDialog({
    state,
    current,
    onClose,
}: {
    state: 'blocked' | 'safe';
    current: string;
    onClose: () => void;
}) {
    const form = useForm<{
        state: 'blocked' | 'safe';
        ip: string;
        label: string;
    }>({ state, ip: state === 'safe' ? current : '', label: '' });
    const { data, setData, errors } = form;

    return (
        <FormDialog
            title={
                data.state === 'safe' ? 'Tambah ke daftar aman' : 'Blokir IP'
            }
            onClose={onClose}
            onSubmit={() =>
                form.post('/admin/pengaman-ip', {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
            canSubmit={data.ip.trim() !== ''}
            submitLabel={data.state === 'safe' ? 'Tambah' : 'Blokir'}
            size="sm"
        >
            <SegmentedTabs
                tabs={[
                    { key: 'blocked', title: 'Blokir' },
                    { key: 'safe', title: 'Aman' },
                ]}
                value={data.state}
                onChange={(key) => setData('state', key as 'blocked' | 'safe')}
            />
            <div className="grid gap-1.5">
                <Label htmlFor="guard-ip">Alamat IP</Label>
                <Input
                    id="guard-ip"
                    value={data.ip}
                    onChange={(event) => setData('ip', event.target.value)}
                    autoComplete="off"
                    inputMode="text"
                />
                <InputError message={errors.ip} />
                {data.ip.trim() !== current && (
                    <button
                        type="button"
                        onClick={() => setData('ip', current)}
                        className={cn(
                            'justify-self-start text-sm font-medium text-primary hover:underline',
                            data.state === 'blocked' && 'hidden',
                        )}
                    >
                        Pakai IP saat ini, {current}
                    </button>
                )}
            </div>
            <div className="grid gap-1.5">
                <Label htmlFor="guard-label">Keterangan</Label>
                <Input
                    id="guard-label"
                    value={data.label}
                    onChange={(event) => setData('label', event.target.value)}
                    placeholder={
                        data.state === 'safe' ? 'WiFi gereja' : undefined
                    }
                />
                <InputError message={errors.label} />
            </div>
            {data.state === 'blocked' && (
                <p className="text-sm text-muted-foreground">
                    Berlaku 24 jam. Semua perangkat di jaringan itu tidak bisa
                    membuka situs dan aplikasi.
                </p>
            )}
        </FormDialog>
    );
}
