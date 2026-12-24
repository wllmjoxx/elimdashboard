import { Head, useForm } from '@inertiajs/react';
import { FileInput } from '@/components/file-input';
import { startUpload } from '@/lib/uploads';
import { Smartphone, Upload } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { upload } from '@/routes/app-download';
import { index as publicPage } from '@/routes/app-download/public';

type Props = {
    release: {
        version: string;
        notes: string | null;
        required: boolean;
        sizeMb: number;
        downloads: number;
        uploadedAt: string;
        uploader: string | null;
    } | null;
    maxMb: number;
    flash: string | null;
};

/** Admin › Aplikasi HP: the APK offered on the "Aplikasi" page. */
export default function AppDownloadIndex({ release, maxMb, flash }: Props) {
    const [uploading, setUploading] = useState(false);

    return (
        <>
            <Head title="Aplikasi HP" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={Smartphone}
                    title="Aplikasi HP"
                    description="APK yang diunggah di sini bisa diunduh siapa pun dari halaman Aplikasi. Aplikasi yang sudah terpasang menawarkan pembaruan saat versinya lebih lama."
                    actions={
                        <>
                            <Button variant="outline" asChild>
                                <a
                                    href={publicPage.url()}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    Lihat halaman
                                </a>
                            </Button>
                            <Button onClick={() => setUploading(true)}>
                                <Upload />
                                Unggah APK
                            </Button>
                        </>
                    }
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {release ? (
                    <section className="grid gap-4 panel p-5 sm:grid-cols-[1fr_auto]">
                        <div className="grid gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="text-lg font-medium">
                                    Versi {release.version}
                                </p>
                                {release.required && (
                                    <Badge variant="secondary">Wajib</Badge>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                                {release.sizeMb} MB · diunggah{' '}
                                {release.uploadedAt}
                                {release.uploader
                                    ? ` oleh ${release.uploader}`
                                    : ''}
                            </p>
                            {release.notes && (
                                <p className="mt-2 text-sm whitespace-pre-line">
                                    {release.notes}
                                </p>
                            )}
                        </div>
                        <div className="text-left sm:text-right">
                            <p className="text-2xl font-medium tabular-nums">
                                {release.downloads}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                kali diunduh
                            </p>
                        </div>
                    </section>
                ) : (
                    <EmptyState
                        icon={Smartphone}
                        title="Belum ada APK"
                        description="Unggah APK supaya tombol unduh muncul di halaman Aplikasi."
                        action={
                            <Button onClick={() => setUploading(true)}>
                                <Upload />
                                Unggah APK
                            </Button>
                        }
                    />
                )}
            </div>

            {uploading && (
                <UploadDialog
                    maxMb={maxMb}
                    current={release?.version ?? null}
                    onClose={() => setUploading(false)}
                />
            )}
        </>
    );
}

function UploadDialog({
    maxMb,
    current,
    onClose,
}: {
    maxMb: number;
    current: string | null;
    onClose: () => void;
}) {
    const form = useForm<{
        version: string;
        notes: string;
        required: boolean;
        file: File | null;
    }>({ version: '', notes: '', required: false, file: null });

    return (
        <FormDialog
            onClose={onClose}
            title="Unggah APK"
            description={
                current
                    ? `Menggantikan versi ${current}.`
                    : 'APK pertama untuk halaman Aplikasi.'
            }
            onSubmit={() => {
                if (!form.data.file) {
                    return;
                }

                // Runs in the background (tray in the corner), so the
                // dialog closes and the admin can move on.
                const data = new FormData();
                data.append('version', form.data.version);
                data.append('notes', form.data.notes);
                data.append('required', form.data.required ? '1' : '0');
                data.append('file', form.data.file);
                startUpload({
                    url: upload.url(),
                    data,
                    label: `APK versi ${form.data.version}`,
                    fileName: form.data.file.name,
                });
                onClose();
            }}
            processing={false}
            submitLabel="Unggah"
            canSubmit={!!form.data.file && form.data.version !== ''}
        >
            <div className="grid gap-2">
                <Label htmlFor="apk-version">Versi</Label>
                <Input
                    id="apk-version"
                    value={form.data.version}
                    onChange={(e) => form.setData('version', e.target.value)}
                    placeholder="1.0.1"
                    required
                />
                <p className="text-xs text-muted-foreground">
                    Sama dengan versi di aplikasinya (app.config.ts). Kami
                    cocokkan dengan isi APK; versi lebih lama dari yang sekarang
                    ditolak.
                </p>
                <InputError message={form.errors.version} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="apk-file">File APK</Label>
                <FileInput
                    id="apk-file"
                    accept=".apk,application/vnd.android.package-archive"
                    onChange={(e) =>
                        form.setData('file', e.target.files?.[0] ?? null)
                    }
                    required
                />
                <p className="text-xs text-muted-foreground">
                    Maks. {maxMb} MB.
                </p>
                <InputError message={form.errors.file} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="apk-notes">
                    Yang baru{' '}
                    <span className="font-normal text-muted-foreground">
                        (opsional)
                    </span>
                </Label>
                <textarea
                    id="apk-notes"
                    rows={3}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    value={form.data.notes}
                    onChange={(e) => form.setData('notes', e.target.value)}
                />
                <InputError message={form.errors.notes} />
            </div>
            <div className="flex items-start gap-3">
                <Switch
                    id="apk-required"
                    checked={form.data.required}
                    onCheckedChange={(v) =>
                        form.setData('required', v === true)
                    }
                    className="mt-0.5"
                />
                <div className="grid gap-0.5">
                    <Label htmlFor="apk-required">Wajib diperbarui</Label>
                    <p className="text-xs text-muted-foreground">
                        Aplikasi versi lama tidak bisa dipakai sampai
                        diperbarui. Pakai bila versi lama bermasalah.
                    </p>
                </div>
            </div>
        </FormDialog>
    );
}
