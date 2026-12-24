import { router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { destroy, store, update } from '@/routes/core/churches';

export type ChurchRow = {
    id: number;
    name: string;
    slug: string;
    address: string | null;
    whatsapp: string | null;
    phone: string | null;
    email: string | null;
    timezone: string;
    isActive: boolean;
    isDefault: boolean;
    usersCount: number;
};

const timezoneLabels: Record<string, string> = {
    'Asia/Jakarta': 'WIB (Jakarta)',
    'Asia/Makassar': 'WITA (Makassar)',
    'Asia/Jayapura': 'WIT (Jayapura)',
};

const selectClass =
    'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

/**
 * Add or edit a branch. The default branch keeps its code and stays active,
 * and a branch with accounts or content cannot be deleted (the server says
 * why).
 */
export function ChurchDialog({
    church,
    timezones,
    onClose,
}: {
    church: ChurchRow | null;
    timezones: string[];
    onClose: () => void;
}) {
    const form = useForm({
        name: church?.name ?? '',
        slug: church?.slug ?? '',
        address: church?.address ?? '',
        whatsapp: church?.whatsapp ?? '',
        phone: church?.phone ?? '',
        email: church?.email ?? '',
        timezone: church?.timezone ?? timezones[0],
        is_active: church?.isActive ?? true,
    });

    const submit = () => {
        const options = { preserveScroll: true, onSuccess: onClose };

        if (church) {
            form.put(update.url(church.id), options);
        } else {
            form.post(store.url(), options);
        }
    };

    const remove = () => {
        if (
            church &&
            window.confirm(
                `Hapus cabang ${church.name}? Ini tidak bisa dibatalkan.`,
            )
        ) {
            router.delete(destroy.url(church.id), {
                preserveScroll: true,
                onSuccess: onClose,
            });
        }
    };

    const canRemove = church && !church.isDefault && church.usersCount === 0;

    return (
        <FormDialog
            onClose={onClose}
            title={church ? `Ubah ${church.name}` : 'Cabang baru'}
            description={
                church?.isDefault
                    ? 'Ini cabang utama: pengunjung dan akun tanpa cabang masuk ke sini.'
                    : undefined
            }
            onSubmit={submit}
            processing={form.processing}
            footer={
                canRemove ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={remove}
                    >
                        <Trash2 />
                        Hapus cabang
                    </Button>
                ) : undefined
            }
        >
            <div className="grid gap-2">
                <Label htmlFor="church-name">Nama cabang</Label>
                <Input
                    id="church-name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    placeholder="GGP Jemaat Elim Ciputat"
                    required
                />
                <InputError message={form.errors.name} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="church-slug">
                    Kode cabang{' '}
                    <span className="font-normal text-muted-foreground">
                        (opsional)
                    </span>
                </Label>
                <Input
                    id="church-slug"
                    value={form.data.slug}
                    onChange={(e) => form.setData('slug', e.target.value)}
                    placeholder="Dibuat dari nama, mis. ggp-elim"
                    disabled={church?.isDefault}
                />
                <p className="text-xs text-muted-foreground">
                    {church?.isDefault
                        ? 'Kode cabang utama tidak bisa diubah.'
                        : 'Huruf kecil, angka, dan tanda hubung.'}
                </p>
                <InputError message={form.errors.slug} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="church-address">Alamat</Label>
                <Input
                    id="church-address"
                    value={form.data.address}
                    onChange={(e) => form.setData('address', e.target.value)}
                />
                <InputError message={form.errors.address} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor="church-whatsapp">WhatsApp</Label>
                    <Input
                        id="church-whatsapp"
                        type="tel"
                        value={form.data.whatsapp}
                        onChange={(e) =>
                            form.setData('whatsapp', e.target.value)
                        }
                        placeholder="0812 3456 7890"
                    />
                    <InputError message={form.errors.whatsapp} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="church-phone">Telepon</Label>
                    <Input
                        id="church-phone"
                        type="tel"
                        value={form.data.phone}
                        onChange={(e) => form.setData('phone', e.target.value)}
                    />
                    <InputError message={form.errors.phone} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="church-email">Email</Label>
                    <Input
                        id="church-email"
                        type="email"
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                    />
                    <InputError message={form.errors.email} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="church-timezone">Zona waktu</Label>
                    <select
                        id="church-timezone"
                        className={selectClass}
                        value={form.data.timezone}
                        onChange={(e) =>
                            form.setData('timezone', e.target.value)
                        }
                    >
                        {timezones.map((tz) => (
                            <option key={tz} value={tz}>
                                {timezoneLabels[tz] ?? tz}
                            </option>
                        ))}
                    </select>
                    <InputError message={form.errors.timezone} />
                </div>
            </div>

            {!church?.isDefault && (
                <div className="flex items-start gap-3">
                    <Checkbox
                        id="church-active"
                        checked={form.data.is_active}
                        onCheckedChange={(v) =>
                            form.setData('is_active', v === true)
                        }
                        className="mt-0.5"
                    />
                    <div className="grid gap-0.5">
                        <Label htmlFor="church-active">Aktif</Label>
                        <p className="text-xs text-muted-foreground">
                            Cabang nonaktif tetap tersimpan beserta isinya.
                        </p>
                    </div>
                </div>
            )}
            <InputError message={form.errors.is_active} />

            {church && !church.isDefault && church.usersCount > 0 && (
                <p className="text-xs text-muted-foreground">
                    Cabang ini masih punya {church.usersCount} akun, jadi belum
                    bisa dihapus. Nonaktifkan saja bila tidak dipakai.
                </p>
            )}
        </FormDialog>
    );
}
