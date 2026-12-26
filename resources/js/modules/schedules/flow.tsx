import { Link, router } from '@inertiajs/react';
import { Check, Download, Pencil, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { RosterData, Settings } from '@/modules/schedules/types';
import { teamUrl } from '@/modules/schedules/types';
import { ask } from '@/lib/ask';

/** People a service needs in total. */
export const postTotal = (service: Settings['services'][number]) =>
    Object.values(service.positions ?? {}).reduce((sum, n) => sum + n, 0);

function StepRow({
    number,
    done,
    locked,
    title,
    text,
    children,
}: {
    number: number;
    done: boolean;
    locked?: boolean;
    title: string;
    text: ReactNode;
    children?: ReactNode;
}) {
    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
            <span
                className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums',
                    done
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground',
                    locked && 'text-muted-foreground',
                )}
            >
                {done ? (
                    <Check
                        className="size-4"
                        strokeWidth={3}
                        aria-label="Selesai"
                    />
                ) : (
                    number
                )}
            </span>
            <div className="min-w-48 flex-1">
                <p
                    className={cn(
                        'font-medium',
                        locked && 'text-muted-foreground',
                    )}
                >
                    {title}
                </p>
                <div className="text-sm text-muted-foreground">{text}</div>
            </div>
            {children && (
                <div className="flex w-full flex-wrap gap-2 pl-12 sm:w-auto sm:pl-0">
                    {children}
                </div>
            )}
        </li>
    );
}

/**
 * Making a month, in the order it is done: people, posts per service, the
 * Excel template, the filled sheet, then sending it for approval.
 */
export function ScheduleFlow({
    teamId,
    roster,
    members,
    services,
    postsReady,
    hasDraft,
    onPosts,
    send,
}: {
    teamId: number;
    roster: RosterData;
    members: number;
    services: Settings['services'];
    postsReady: boolean;
    hasDraft: boolean;
    onPosts: () => void;
    /** The send button of the last step. */
    send?: ReactNode;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const filled = roster.events.some((event) =>
        event.needs.some((need) => need.people.length > 0),
    );
    const ready =
        members > 0 &&
        (postsReady || roster.events.some((e) => e.needs.length > 0));

    const upload = (file: File) => {
        setBusy(true);
        setError(undefined);
        router.post(
            teamUrl(teamId, '/unggah', roster.month),
            { file },
            {
                forceFormData: true,
                preserveScroll: true,
                onError: (errors) =>
                    setError(errors.file ?? errors.roster ?? 'Gagal diunggah.'),
                onFinish: () => setBusy(false),
            },
        );
    };

    return (
        <ol className="divide-y overflow-hidden panel p-0">
            <StepRow
                number={1}
                done={members > 0}
                title="Daftarkan anggota"
                text={
                    members > 0
                        ? `${members} anggota aktif`
                        : 'Nama mereka jadi pilihan di template'
                }
            >
                <Button variant="outline" asChild>
                    <Link href={`/pelayanan/tim/${teamId}`}>
                        {members > 0 ? 'Lihat anggota' : 'Tambah anggota'}
                    </Link>
                </Button>
            </StepRow>
            <StepRow
                number={2}
                done={postsReady}
                title="Isi posisi petugas tiap ibadah"
                text={
                    postsReady
                        ? services
                              .map((s) => `${s.name} ${postTotal(s)} orang`)
                              .join(', ')
                        : 'Wajib diisi sebelum mengunduh template'
                }
            >
                <Button
                    variant={postsReady ? 'outline' : 'default'}
                    onClick={onPosts}
                >
                    {postsReady && <Pencil />}
                    {postsReady ? 'Ubah posisi' : 'Isi posisi'}
                </Button>
            </StepRow>
            <StepRow
                number={3}
                done={filled || hasDraft}
                locked={!ready}
                title={`Unduh template ${roster.label}`}
                text="Tanggal dan posisi sudah terisi, nama tinggal dipilih"
            >
                {ready ? (
                    <Button
                        variant={filled || hasDraft ? 'outline' : 'default'}
                        asChild
                    >
                        <a href={teamUrl(teamId, '/template', roster.month)}>
                            <Download />
                            Unduh template
                        </a>
                    </Button>
                ) : (
                    <Button variant="outline" disabled>
                        <Download />
                        Unduh template
                    </Button>
                )}
            </StepRow>
            <StepRow
                number={4}
                done={filled && !hasDraft}
                locked={!ready}
                title="Unggah, lalu tinjau"
                text={
                    error ? (
                        <InputError message={error} />
                    ) : hasDraft ? (
                        'Draf sedang ditinjau di bawah'
                    ) : (
                        'Jadwal yang bentrok langsung ditandai'
                    )
                }
            >
                <input
                    ref={input}
                    type="file"
                    accept=".xlsx"
                    className="sr-only"
                    aria-label="Berkas Excel"
                    tabIndex={-1}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';

                        if (file) {
                            upload(file);
                        }
                    }}
                />
                <Button
                    variant="outline"
                    disabled={!ready || busy}
                    onClick={async () => {
                        if (
                            !hasDraft ||
                            (await ask(
                                'Draf sekarang akan diganti isi berkas baru. Lanjutkan?',
                                'Lanjutkan',
                            ))
                        ) {
                            input.current?.click();
                        }
                    }}
                >
                    <Upload />
                    {busy
                        ? 'Mengunggah…'
                        : hasDraft
                          ? 'Unggah ulang'
                          : 'Unggah Excel'}
                </Button>
            </StepRow>
            <StepRow
                number={5}
                done={false}
                locked={!filled && !hasDraft}
                title="Kirim untuk disetujui"
                text={
                    roster.can.submitPublishes
                        ? 'Setelah Anda setujui, jadwal langsung sampai ke anggota'
                        : 'Ketua dan Koordinator menyetujui, lalu jadwal sampai ke anggota'
                }
            >
                {send}
            </StepRow>
        </ol>
    );
}
