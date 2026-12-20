import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    ImageIcon,
    RotateCcw,
    RotateCw,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import Cropper from 'react-easy-crop';
import type { Area } from 'react-easy-crop';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cropImage, inspect } from '@/modules/core/crop-image';

export type BrandedChurch = {
    id: number;
    name: string;
    logoUrl: string | null;
    faviconUrl: string | null;
};

type Kind = 'logo' | 'favicon';

/** What the server accepts for the picked file, shown before upload. */
const limits: Record<
    Kind,
    {
        maxMb: number;
        maxPx: number;
        minPx: number;
        outWidth: number;
        hint: string;
    }
> = {
    logo: {
        maxMb: 10,
        maxPx: 4000,
        minPx: 64,
        outWidth: 1200,
        hint: 'PNG/JPG/WebP, maks. 4000 × 4000 px dan 10 MB. Logo transparan (PNG) paling bagus.',
    },
    favicon: {
        maxMb: 5,
        maxPx: 4000,
        minPx: 64,
        outWidth: 512,
        hint: 'PNG/JPG/WebP, maks. 4000 × 4000 px dan 5 MB. Dipotong persegi, disimpan 512 × 512 px.',
    },
};

type Editing = {
    src: string;
    crop: { x: number; y: number };
    zoom: number;
    rotation: number;
    area: Area | null;
};

const fresh = (src: string): Editing => ({
    src,
    crop: { x: 0, y: 0 },
    zoom: 1,
    rotation: 0,
    area: null,
});

/**
 * Logo and tab icon of one branch. Each picture is cropped, turned and zoomed
 * in the browser so it fits the navbar (logo) or the browser tab (icon), then
 * uploaded as a PNG.
 */
export function BrandingDialog({
    church,
    onClose,
}: {
    church: BrandedChurch;
    onClose: () => void;
}) {
    const [kind, setKind] = useState<Kind>('logo');
    const [aspect, setAspect] = useState<'wide' | 'square'>('wide');
    const [editing, setEditing] = useState<Record<Kind, Editing | null>>({
        logo: null,
        favicon: null,
    });
    const [remove, setRemove] = useState<Record<Kind, boolean>>({
        logo: false,
        favicon: false,
    });
    const [warning, setWarning] = useState<string | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);

    const current = editing[kind];
    const limit = limits[kind];
    const existing = kind === 'logo' ? church.logoUrl : church.faviconUrl;
    const ratio = kind === 'favicon' || aspect === 'square' ? 1 : 3;

    const update = (change: Partial<Editing>) =>
        setEditing((all) => ({
            ...all,
            [kind]: all[kind] ? { ...all[kind]!, ...change } : null,
        }));

    const pick = async (file: File | undefined) => {
        setWarning(null);

        if (!file) {
            return;
        }

        if (file.size > limit.maxMb * 1024 * 1024) {
            setWarning(
                `File terlalu besar (${(file.size / 1048576).toFixed(1)} MB). Maksimal ${limit.maxMb} MB.`,
            );

            return;
        }

        try {
            const { width, height, url } = await inspect(file);

            if (width > limit.maxPx || height > limit.maxPx) {
                setWarning(
                    `Resolusi ${width} × ${height} px terlalu besar. Maksimal ${limit.maxPx} × ${limit.maxPx} px.`,
                );

                return;
            }

            if (width < limit.minPx || height < limit.minPx) {
                setWarning(
                    `Resolusi ${width} × ${height} px terlalu kecil. Minimal ${limit.minPx} × ${limit.minPx} px.`,
                );

                return;
            }

            setEditing((all) => ({ ...all, [kind]: fresh(url) }));
            setRemove((all) => ({ ...all, [kind]: false }));
        } catch {
            setWarning('File ini bukan gambar yang bisa dibuka.');
        }
    };

    const save = async () => {
        setProcessing(true);
        const data: Record<string, File | boolean> = {
            remove_logo: remove.logo,
            remove_favicon: remove.favicon,
        };

        for (const k of ['logo', 'favicon'] as Kind[]) {
            const e = editing[k];

            if (e?.area) {
                data[k] = await cropImage(
                    e.src,
                    e.area,
                    e.rotation,
                    limits[k].outWidth,
                    `${k}.png`,
                );
            }
        }

        router.post(`/admin/core/cabang/${church.id}/identitas`, data, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: onClose,
            onError: (e) => setErrors(e),
            onFinish: () => setProcessing(false),
        });
    };

    const changed = Boolean(
        editing.logo || editing.favicon || remove.logo || remove.favicon,
    );

    return (
        <FormDialog
            onClose={onClose}
            title={`Logo & ikon tab · ${church.name}`}
            onSubmit={save}
            processing={processing}
            canSubmit={changed}
            size="lg"
        >
            <SegmentedTabs
                tabs={[
                    { key: 'logo', title: 'Logo navbar' },
                    { key: 'favicon', title: 'Ikon tab' },
                ]}
                value={kind}
                onChange={(k) => {
                    setKind(k);
                    setWarning(null);
                }}
            />

            <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {limit.hint}
            </p>

            <div className="grid gap-1.5">
                <Label htmlFor={`branding-${kind}`}>
                    {kind === 'logo' ? 'Gambar logo' : 'Gambar ikon'}
                </Label>
                <Input
                    key={kind}
                    id={`branding-${kind}`}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => pick(e.target.files?.[0])}
                />
                {warning && <InputError message={warning} />}
                <InputError message={errors[kind]} />
            </div>

            {current ? (
                <>
                    <div className="relative h-72 overflow-hidden rounded-lg bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:16px_16px]">
                        <Cropper
                            image={current.src}
                            crop={current.crop}
                            zoom={current.zoom}
                            rotation={current.rotation}
                            aspect={ratio}
                            minZoom={0.5}
                            maxZoom={4}
                            restrictPosition={false}
                            onCropChange={(crop) => update({ crop })}
                            onZoomChange={(zoom) => update({ zoom })}
                            onRotationChange={(rotation) =>
                                update({ rotation })
                            }
                            onCropComplete={(_, area) => update({ area })}
                        />
                    </div>

                    {kind === 'logo' && (
                        <div className="flex items-center gap-3 text-sm">
                            <span className="text-muted-foreground">
                                Bentuk
                            </span>
                            <SegmentedTabs
                                tabs={[
                                    { key: 'wide', title: 'Lebar (navbar)' },
                                    { key: 'square', title: 'Persegi' },
                                ]}
                                value={aspect}
                                onChange={setAspect}
                            />
                        </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="branding-zoom">Perbesar</Label>
                            <input
                                id="branding-zoom"
                                type="range"
                                min={0.5}
                                max={4}
                                step={0.05}
                                value={current.zoom}
                                onChange={(e) =>
                                    update({ zoom: Number(e.target.value) })
                                }
                                className="accent-foreground"
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="branding-rotation">
                                Putar ({Math.round(current.rotation)}°)
                            </Label>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Putar 90° ke kiri"
                                    onClick={() =>
                                        update({
                                            rotation:
                                                (current.rotation - 90) % 360,
                                        })
                                    }
                                >
                                    <RotateCcw />
                                </Button>
                                <input
                                    id="branding-rotation"
                                    type="range"
                                    min={-180}
                                    max={180}
                                    step={1}
                                    value={current.rotation}
                                    onChange={(e) =>
                                        update({
                                            rotation: Number(e.target.value),
                                        })
                                    }
                                    className="flex-1 accent-foreground"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Putar 90° ke kanan"
                                    onClick={() =>
                                        update({
                                            rotation:
                                                (current.rotation + 90) % 360,
                                        })
                                    }
                                >
                                    <RotateCw />
                                </Button>
                            </div>
                        </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Geser gambar untuk mengatur posisi. Area di dalam kotak
                        yang disimpan.
                    </p>
                </>
            ) : (
                <div className="flex items-center gap-4 rounded-lg border p-4">
                    <div className="grid h-16 w-40 place-items-center overflow-hidden rounded-md bg-muted">
                        {existing && !remove[kind] ? (
                            <img
                                src={existing}
                                alt=""
                                className="max-h-full max-w-full object-contain"
                            />
                        ) : (
                            <ImageIcon className="size-5 text-muted-foreground" />
                        )}
                    </div>
                    <div className="flex-1 text-sm text-muted-foreground">
                        {existing && !remove[kind]
                            ? 'Gambar saat ini'
                            : 'Pakai logo bawaan'}
                    </div>
                    {existing && !remove[kind] && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Hapus gambar"
                            onClick={() =>
                                setRemove((all) => ({ ...all, [kind]: true }))
                            }
                        >
                            <Trash2 />
                        </Button>
                    )}
                </div>
            )}
        </FormDialog>
    );
}
