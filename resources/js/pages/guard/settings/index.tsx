import { Head, useForm } from '@inertiajs/react';
import { Check, RefreshCw, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { check } from '@/routes/guard';

type State = 'good' | 'warn' | 'bad';

type Line = {
    key: string;
    title: string;
    state: State;
    value: string;
    todo: string | null;
    items: string[];
};

const looks: Record<
    State,
    { icon: typeof Check; tone: string; label: string }
> = {
    good: { icon: Check, tone: 'bg-[#34c759] text-white', label: 'Aman' },
    warn: {
        icon: TriangleAlert,
        tone: 'bg-[#ff9f0a] text-black',
        label: 'Perlu dicek',
    },
    bad: { icon: X, tone: 'bg-[#ff3b30] text-white', label: 'Bermasalah' },
};

export default function SecurityCheck({ lines }: { lines: Line[] }) {
    const form = useForm({});
    const open = lines.filter((line) => line.state !== 'good').length;

    return (
        <>
            <Head title="Cek keamanan" />
            <section className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="font-semibold">Cek keamanan</h1>
                    <p className="text-sm text-muted-foreground">
                        {open === 0
                            ? 'Semua aman'
                            : `${open} dari ${lines.length} perlu dicek`}
                    </p>
                </div>
                <Button
                    disabled={form.processing}
                    onClick={() =>
                        form.submit(check(), { preserveScroll: true })
                    }
                >
                    {form.processing ? <Spinner /> : <RefreshCw />}
                    {form.processing ? 'Memeriksa…' : 'Periksa sekarang'}
                </Button>
            </section>

            <section className="!p-0">
                <ul className="divide-y divide-foreground/[0.07]">
                    {lines.map((line) => {
                        const { icon: Icon, tone, label } = looks[line.state];

                        return (
                            <li key={line.key} className="flex gap-4 px-6 py-4">
                                <span
                                    title={label}
                                    className={cn(
                                        'mt-0.5 grid size-7 shrink-0 place-items-center rounded-full',
                                        tone,
                                    )}
                                >
                                    <Icon
                                        className="size-4"
                                        strokeWidth={2.5}
                                    />
                                    <span className="sr-only">{label}</span>
                                </span>
                                <div className="min-w-0 text-sm">
                                    <p className="font-medium">{line.title}</p>
                                    <p className="text-muted-foreground">
                                        {line.value}
                                    </p>
                                    {line.items.length > 0 && (
                                        <ul className="mt-2 flex max-h-60 flex-col gap-1 overflow-y-auto break-all">
                                            {line.items.map((item) => (
                                                <li key={item}>{item}</li>
                                            ))}
                                        </ul>
                                    )}
                                    {line.todo && (
                                        <p className="mt-2">{line.todo}</p>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </section>
        </>
    );
}
