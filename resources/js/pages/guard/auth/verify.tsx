import { Head, router, usePage } from '@inertiajs/react';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { PuzzleBoard } from '@/modules/guard/puzzle-board';
import type { Point, Puzzle } from '@/modules/guard/puzzle-board';

type Props = {
    puzzle: Puzzle;
    step: number;
    steps: number;
};

/** For visitors from a marked address: one puzzle, then on they go. */
export default function Verify({ puzzle, step, steps }: Props) {
    const { errors } = usePage().props;
    const [busy, setBusy] = useState(false);

    const answer = (points: Point[]) =>
        router.post(
            '/verifikasi',
            { id: puzzle.id, points },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );

    return (
        <>
            <Head title="Verifikasi" />
            <PuzzleBoard
                key={puzzle.id}
                puzzle={puzzle}
                busy={busy}
                wrong={!!errors.points}
                onAnswer={answer}
            />
            <div className="mt-3 flex min-h-9 items-center justify-between gap-3">
                <p
                    role="status"
                    className={
                        errors.points
                            ? 'text-sm font-medium text-destructive dark:text-red-400'
                            : 'text-sm text-muted-foreground'
                    }
                >
                    {errors.points ??
                        (steps > 1 ? `Puzzle ${step} dari ${steps}` : '')}
                </p>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => router.reload({ only: ['puzzle'] })}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium transition-colors hover:bg-foreground/10 disabled:opacity-50"
                >
                    <RefreshCw className="size-4" />
                    Ganti puzzle
                </button>
            </div>
        </>
    );
}

Verify.layout = {
    title: 'Verifikasi sebentar',
    description:
        'Ada aktivitas tidak biasa dari jaringan ini. Pastikan Anda bukan robot.',
};
