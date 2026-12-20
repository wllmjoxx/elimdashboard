import { router, useForm } from '@inertiajs/react';
import { ImageIcon, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SectionHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type SectionBackgroundData = {
    url: string | null;
    overlay: number;
    rules: {
        recommended: string;
        maxKb: number;
        minWidth: number;
        minHeight: number;
    };
};

/** Picture with its dark layer, as visitors will see it. */
function Preview({ url, overlay }: { url: string | null; overlay: number }) {
    return (
        <div className="relative isolate grid aspect-video w-full place-items-center overflow-hidden rounded-lg bg-[#050507] text-white">
            {url ? (
                <>
                    <img
                        src={url}
                        alt=""
                        className="absolute inset-0 -z-10 size-full object-cover"
                    />
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 bg-black"
                        style={{ opacity: overlay / 100 }}
                    />
                    <span className="text-lg font-bold">Contoh judul</span>
                </>
            ) : (
                <span className="flex items-center gap-2 text-sm text-white/60">
                    <ImageIcon className="size-4" />
                    Latar hitam (bawaan)
                </span>
            )}
        </div>
    );
}

/**
 * "Gambar latar" of a homepage section: a summary card on the section page
 * and a dialog to upload the picture and set how dark it is.
 */
export function BackgroundCard({
    sectionKey,
    background,
}: {
    sectionKey: string;
    background: SectionBackgroundData;
}) {
    const [open, setOpen] = useState(false);
    const url = `/admin/landing/sections/${sectionKey}/latar`;

    const remove = () =>
        window.confirm(
            'Hapus gambar latar? Bagian ini kembali ke latar hitam.',
        ) && router.delete(url, { preserveScroll: true });

    return (
        <section className="flex flex-col gap-4 panel p-5">
            <SectionHeader
                title="Gambar latar"
                description="Tampil di belakang bagian ini di beranda."
                actions={
                    <>
                        {background.url && (
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Hapus gambar latar"
                                onClick={remove}
                            >
                                <Trash2 />
                            </Button>
                        )}
                        <Button variant="outline" onClick={() => setOpen(true)}>
                            <Upload />
                            {background.url ? 'Ubah' : 'Pasang gambar'}
                        </Button>
                    </>
                }
            />
            <div className="max-w-md">
                <Preview url={background.url} overlay={background.overlay} />
            </div>

            {open && (
                <BackgroundDialog
                    url={url}
                    background={background}
                    onClose={() => setOpen(false)}
                />
            )}
        </section>
    );
}

function BackgroundDialog({
    url,
    background,
    onClose,
}: {
    url: string;
    background: SectionBackgroundData;
    onClose: () => void;
}) {
    const form = useForm<{ image: File | null; overlay: number }>({
        image: null,
        overlay: background.overlay,
    });
    const picked = useMemo(
        () => (form.data.image ? URL.createObjectURL(form.data.image) : null),
        [form.data.image],
    );

    useEffect(
        () => () => {
            if (picked) {
                URL.revokeObjectURL(picked);
            }
        },
        [picked],
    );

    const shown = picked ?? background.url;
    const { rules } = background;

    return (
        <FormDialog
            onClose={onClose}
            title="Gambar latar"
            description={`Disarankan ${rules.recommended}, paling kecil ${rules.minWidth} × ${rules.minHeight} px, maks. ${Math.round(rules.maxKb / 1024)} MB.`}
            onSubmit={() =>
                form.post(url, {
                    forceFormData: true,
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
            canSubmit={shown !== null}
            size="lg"
        >
            <Preview url={shown} overlay={form.data.overlay} />

            <div className="grid gap-1.5">
                <Label htmlFor="background-image">Gambar</Label>
                <Input
                    id="background-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                        form.setData('image', e.target.files?.[0] ?? null)
                    }
                />
                <InputError message={form.errors.image} />
            </div>

            <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                    <Label htmlFor="background-overlay">Kegelapan</Label>
                    <span className="text-sm text-muted-foreground tabular-nums">
                        {form.data.overlay}%
                    </span>
                </div>
                <input
                    id="background-overlay"
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={form.data.overlay}
                    onChange={(e) =>
                        form.setData('overlay', Number(e.target.value))
                    }
                    className="accent-foreground"
                />
                <p className="text-xs text-muted-foreground">
                    Makin gelap, makin mudah teks putih dibaca.
                </p>
                <InputError message={form.errors.overlay} />
            </div>
        </FormDialog>
    );
}
