import { Check, ChevronsRight } from 'lucide-react';
import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

export type Point = [number, number];

export type Puzzle = {
    id: string;
    kind: 'slide' | 'pair' | 'pictures';
    title: string;
    /** Size of the picture in its own px; answers are given in these. */
    width: number;
    height: number;
    image: string;
    piece?: { image: string; size: number; top: number };
};

type BoardProps = {
    puzzle: Puzzle;
    busy: boolean;
    wrong: boolean;
    onAnswer: (points: Point[]) => void;
};

/** The answer is only known to the server; this shows and collects. */
export function PuzzleBoard(props: BoardProps) {
    return (
        <div className={cn('select-none', props.wrong && 'puzzle-wrong')}>
            <p className="mb-3 text-center font-semibold">
                {props.puzzle.title}
            </p>
            {props.puzzle.kind === 'slide' ? (
                <Slide {...props} />
            ) : (
                <Taps {...props} />
            )}
        </div>
    );
}

function Picture({ puzzle }: { puzzle: Puzzle }) {
    return (
        <img
            src={puzzle.image}
            alt={puzzle.title}
            draggable={false}
            className="block size-full"
        />
    );
}

const KNOB = 52;

function Slide({ puzzle, busy, onAnswer }: BoardProps) {
    const piece = puzzle.piece!;
    const reach = puzzle.width - piece.size;
    const track = useRef<HTMLDivElement>(null);
    const [x, setX] = useState(0);
    const [held, setHeld] = useState(false);
    const grip = useRef(0);

    const at = (event: PointerEvent) => {
        const box = track.current!.getBoundingClientRect();

        return (
            ((event.clientX - box.left - grip.current) / (box.width - KNOB)) *
            reach
        );
    };
    const drop = () => {
        if (!held) {
            return;
        }

        setHeld(false);

        // A touch without a move is not an answer.
        if (x > 4) {
            onAnswer([[Math.round(x * 10) / 10, 0]]);
        }
    };
    const keys = (event: KeyboardEvent) => {
        const step = { ArrowLeft: -3, ArrowRight: 3 }[event.key];

        if (step) {
            event.preventDefault();
            setX((old) => Math.min(reach, Math.max(0, old + step)));
        } else if (event.key === 'Enter' && x > 4) {
            event.preventDefault();
            onAnswer([[x, 0]]);
        }
    };

    return (
        <>
            <div
                className="relative overflow-hidden rounded-2xl bg-muted"
                style={{ aspectRatio: `${puzzle.width} / ${puzzle.height}` }}
            >
                <Picture puzzle={puzzle} />
                <img
                    src={piece.image}
                    alt=""
                    draggable={false}
                    className="absolute drop-shadow-[0_3px_6px_rgb(0_0_0/0.45)]"
                    style={{
                        width: `${(piece.size / puzzle.width) * 100}%`,
                        top: `${(piece.top / puzzle.height) * 100}%`,
                        left: `${(x / puzzle.width) * 100}%`,
                    }}
                />
                {busy && <Checking />}
            </div>
            <div
                ref={track}
                className="relative mt-4 h-13 rounded-full bg-muted"
            >
                <span
                    aria-hidden
                    className={cn(
                        'absolute inset-0 grid place-items-center pl-10 text-sm text-muted-foreground transition-opacity',
                        x > 4 && 'opacity-0',
                    )}
                >
                    Geser ke kanan
                </span>
                <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 rounded-full bg-primary/20"
                    style={{
                        width: `calc(${KNOB}px + (100% - ${KNOB}px) * ${x / reach})`,
                    }}
                />
                <button
                    type="button"
                    role="slider"
                    aria-label={puzzle.title}
                    aria-valuemin={0}
                    aria-valuemax={reach}
                    aria-valuenow={Math.round(x)}
                    disabled={busy}
                    onKeyDown={keys}
                    onPointerDown={(event) => {
                        grip.current =
                            event.clientX -
                            event.currentTarget.getBoundingClientRect().left;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setHeld(true);
                    }}
                    onPointerMove={(event) =>
                        held && setX(Math.min(reach, Math.max(0, at(event))))
                    }
                    onPointerUp={drop}
                    onPointerCancel={() => {
                        setHeld(false);
                        setX(0);
                    }}
                    className={cn(
                        'absolute top-0 grid h-13 cursor-grab touch-none place-items-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                        held && 'scale-105 cursor-grabbing',
                    )}
                    style={{
                        width: KNOB,
                        left: `calc((100% - ${KNOB}px) * ${x / reach})`,
                    }}
                >
                    <ChevronsRight className="size-5" />
                </button>
            </div>
        </>
    );
}

/** Tap two shapes, or all pictures of one kind. */
function Taps({ puzzle, busy, onAnswer }: BoardProps) {
    const grid = puzzle.kind === 'pictures';
    const [points, setPoints] = useState<Point[]>([]);
    const side = puzzle.width / 3;

    const tap = (event: PointerEvent<HTMLDivElement>) => {
        if (busy) {
            return;
        }

        const box = event.currentTarget.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * puzzle.width;
        const y = ((event.clientY - box.top) / box.height) * puzzle.height;
        // Again on the same place takes it away.
        const near = points.findIndex(
            ([a, b]) => Math.hypot(a - x, b - y) < 28,
        );

        if (near >= 0) {
            setPoints(points.filter((_, i) => i !== near));
        } else {
            const next: Point[] = [
                ...points.slice(-1),
                [Math.round(x), Math.round(y)],
            ];
            setPoints(next);

            if (next.length === 2) {
                onAnswer(next);
            }
        }
    };
    const chosen = (cell: number) =>
        points.some(
            ([x, y]) => x === cellPoint(cell)[0] && y === cellPoint(cell)[1],
        );
    const cellPoint = (cell: number): Point => [
        Math.round(((cell % 3) + 0.5) * side),
        Math.round((Math.floor(cell / 3) + 0.5) * side),
    ];

    return (
        <>
            <div
                className="relative overflow-hidden rounded-2xl bg-muted"
                style={{ aspectRatio: `${puzzle.width} / ${puzzle.height}` }}
            >
                <Picture puzzle={puzzle} />
                {grid ? (
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                        {Array.from({ length: 9 }, (_, cell) => (
                            <button
                                key={cell}
                                type="button"
                                disabled={busy}
                                aria-pressed={chosen(cell)}
                                aria-label={`Gambar ${cell + 1}`}
                                onClick={() =>
                                    setPoints(
                                        chosen(cell)
                                            ? points.filter(
                                                  ([x, y]) =>
                                                      x !==
                                                          cellPoint(cell)[0] ||
                                                      y !== cellPoint(cell)[1],
                                              )
                                            : [...points, cellPoint(cell)],
                                    )
                                }
                                className={cn(
                                    'relative border-2 border-card transition-colors outline-none focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring',
                                    chosen(cell) &&
                                        'bg-primary/25 ring-4 ring-primary ring-inset',
                                )}
                            >
                                {chosen(cell) && (
                                    <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                                        <Check
                                            className="size-4"
                                            strokeWidth={3}
                                        />
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                ) : (
                    <div
                        className="absolute inset-0 cursor-pointer touch-manipulation"
                        onPointerUp={tap}
                    >
                        {points.map(([x, y], i) => (
                            <span
                                key={`${x}-${y}`}
                                className="absolute grid size-8 -translate-1/2 animate-in place-items-center rounded-full border-2 border-white bg-primary text-sm font-bold text-primary-foreground shadow-lg zoom-in-50"
                                style={{
                                    left: `${(x / puzzle.width) * 100}%`,
                                    top: `${(y / puzzle.height) * 100}%`,
                                }}
                            >
                                {i + 1}
                            </span>
                        ))}
                    </div>
                )}
                {busy && <Checking />}
            </div>
            {grid && (
                <Button
                    type="button"
                    className="mt-4 w-full"
                    disabled={points.length === 0 || busy}
                    onClick={() => onAnswer(points)}
                >
                    Periksa
                </Button>
            )}
        </>
    );
}

function Checking() {
    return (
        <div className="absolute inset-0 grid place-items-center bg-black/30 text-white">
            <Spinner className="size-7" />
        </div>
    );
}
