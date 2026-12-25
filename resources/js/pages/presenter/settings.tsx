import { Head, useForm } from '@inertiajs/react';
import { MonitorPlay } from 'lucide-react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { index as home } from '@/routes/presenter';
import { index, update } from '@/routes/presenter/settings';

type Settings = {
    trial_days: number;
    offline_days: number;
    late_days: number;
    open_while_checking: number;
};

const fields = [
    {
        key: 'trial_days',
        label: 'Lama trial',
        hint: 'Untuk pendaftar berikutnya.',
        min: 1,
        max: 60,
    },
    {
        key: 'offline_days',
        label: 'Batas tanpa internet',
        hint: 'Setelah itu aplikasi harus online sebentar.',
        min: 1,
        max: 30,
    },
    {
        key: 'late_days',
        label: 'Tenggang telat bayar',
        hint: 'Aplikasi masih terbuka setelah masa langganan habis.',
        min: 0,
        max: 14,
    },
] as const;

export default function SettingsPage({
    settings,
    canEdit,
}: {
    settings: Settings;
    canEdit: boolean;
}) {
    const form = useForm({
        trial_days: String(settings.trial_days),
        offline_days: String(settings.offline_days),
        late_days: String(settings.late_days),
        open_while_checking: settings.open_while_checking === 1,
    });

    return (
        <>
            <Head title="Pengaturan" />
            <form
                className="flex flex-1 flex-col gap-6 p-6"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put(update.url(), { preserveScroll: true });
                }}
            >
                <PageHeader
                    icon={MonitorPlay}
                    title="Pengaturan"
                    description={
                        canEdit
                            ? undefined
                            : 'Hanya penyetuju yang bisa mengubah.'
                    }
                    actions={
                        canEdit && (
                            <Button
                                type="submit"
                                disabled={form.processing || !form.isDirty}
                            >
                                Simpan
                            </Button>
                        )
                    }
                />
                <div className="max-w-2xl panel px-6 py-2">
                    {fields.map((field) => (
                        <div
                            key={field.key}
                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border py-4 first:border-t-0"
                        >
                            <div className="grid gap-1">
                                <Label htmlFor={field.key}>{field.label}</Label>
                                <p className="text-sm text-muted-foreground">
                                    {field.hint}
                                </p>
                                <InputError message={form.errors[field.key]} />
                            </div>
                            <div className="flex items-center gap-3">
                                <Input
                                    id={field.key}
                                    type="number"
                                    min={field.min}
                                    max={field.max}
                                    required
                                    disabled={!canEdit}
                                    className="w-20 text-center"
                                    value={form.data[field.key]}
                                    onChange={(event) =>
                                        form.setData(
                                            field.key,
                                            event.target.value,
                                        )
                                    }
                                />
                                <span className="text-sm text-muted-foreground">
                                    hari
                                </span>
                            </div>
                        </div>
                    ))}
                    <div className="flex items-center justify-between gap-4 border-t border-border py-4">
                        <div className="grid gap-1">
                            <Label htmlFor="open_while_checking">
                                Tetap terbuka selama verifikasi gereja
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                Trial yang habis tidak dikunci sampai data
                                gerejanya selesai diperiksa.
                            </p>
                        </div>
                        <Switch
                            id="open_while_checking"
                            disabled={!canEdit}
                            checked={form.data.open_while_checking}
                            onCheckedChange={(checked) =>
                                form.setData('open_while_checking', checked)
                            }
                        />
                    </div>
                </div>
            </form>
        </>
    );
}

SettingsPage.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: home() },
        { title: 'Pengaturan', href: index() },
    ],
};
