import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, Clock } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Calendar, dayKey } from '@/components/calendar';
import { cn } from '@/lib/utils';

type FieldProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    /** Shows "Kosongkan". */
    clearable?: boolean;
    invalid?: boolean;
    'aria-label'?: string;
};

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) =>
    String(i * 5).padStart(2, '0'),
);

const readable = (day: string) =>
    new Date(`${day}T00:00:00`).toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

/** The field itself and the card that opens under it. */
function Field({
    id,
    text,
    empty,
    icon,
    open,
    onOpen,
    invalid,
    children,
    ...props
}: {
    id?: string;
    text: string | null;
    empty: string;
    icon: ReactNode;
    open: boolean;
    onOpen: (open: boolean) => void;
    invalid?: boolean;
    children: ReactNode;
    'aria-label'?: string;
}) {
    return (
        <Popover.Root open={open} onOpenChange={onOpen}>
            <Popover.Trigger
                type="button"
                id={id}
                aria-label={props['aria-label']}
                aria-invalid={invalid}
                className={cn(
                    'flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-left text-base shadow-xs transition-[color,box-shadow] outline-none md:text-sm',
                    'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive',
                    'admin:h-10 admin:well admin:shadow-none',
                )}
            >
                <span
                    className={cn(
                        'truncate',
                        text ? 'tabular-nums' : 'text-muted-foreground',
                    )}
                >
                    {text ?? empty}
                </span>
                <span className="shrink-0 text-muted-foreground [&_svg]:size-4">
                    {icon}
                </span>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    data-slot="popover-content"
                    align="start"
                    sideOffset={6}
                    collisionPadding={12}
                    className="z-50 max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl bg-popover p-3 text-popover-foreground shadow-[0_18px_48px_-8px_rgb(0_0_0/0.35)] ring-1 ring-foreground/10 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                    {children}
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}

function Foot({ children }: { children: ReactNode }) {
    return (
        <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
            {children}
        </div>
    );
}

const quiet =
    'rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40';
const strong =
    'rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground';

/** One date, "2027-01-30". Replaces the browser's own date picker. */
export function DateField({
    value,
    onChange,
    min,
    max,
    clearable,
    birthday,
    ...props
}: FieldProps & { min?: string; max?: string; birthday?: boolean }) {
    const [open, setOpen] = useState(false);
    const today = dayKey(new Date());
    const choose = (day: string) => {
        onChange(day);
        setOpen(false);
    };

    return (
        <Field
            {...props}
            open={open}
            onOpen={setOpen}
            text={value ? readable(value) : null}
            empty="Pilih tanggal"
            icon={<CalendarDays />}
        >
            <div className="w-72 max-w-full">
                <Calendar
                    from={value || null}
                    min={min}
                    max={max}
                    birthday={birthday}
                    onChange={choose}
                    autoFocus
                />
                {(!birthday || value) && (
                    <Foot>
                        {birthday ? (
                            <span />
                        ) : (
                            <button
                                type="button"
                                className={quiet}
                                disabled={
                                    (!!min && today < min) ||
                                    (!!max && today > max)
                                }
                                onClick={() => choose(today)}
                            >
                                Hari ini
                            </button>
                        )}
                        {clearable && value && (
                            <button
                                type="button"
                                className={quiet}
                                onClick={() => choose('')}
                            >
                                Kosongkan
                            </button>
                        )}
                    </Foot>
                )}
            </div>
        </Field>
    );
}

/** Hours and minutes side by side, 24 hours. */
function Clockwork({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    const [hour, minute] = value ? value.slice(0, 5).split(':') : ['', ''];
    const box = useRef<HTMLDivElement>(null);
    // A time such as 08:03 from before stays in the list.
    const minutes =
        minute && !MINUTES.includes(minute)
            ? [...MINUTES, minute].sort()
            : MINUTES;

    // Open at the chosen time; an empty one at the morning services.
    useEffect(() => {
        box.current
            ?.querySelectorAll<HTMLElement>('[data-near="true"]')
            .forEach((item) => {
                const list = item.parentElement!;
                list.scrollTop =
                    item.offsetTop -
                    list.clientHeight / 2 +
                    item.clientHeight / 2;
            });
    }, []);

    const column = (
        title: string,
        list: string[],
        chosen: string,
        near: string,
        pick: (one: string) => void,
    ) => (
        <div className="min-w-16 flex-1">
            <p className="pb-1 text-center text-xs text-muted-foreground">
                {title}
            </p>
            <div
                role="listbox"
                aria-label={title}
                className="relative grid h-52 [scrollbar-width:none] content-start gap-0.5 overflow-y-auto overscroll-contain"
            >
                {list.map((one) => (
                    <button
                        key={one}
                        type="button"
                        role="option"
                        aria-selected={one === chosen}
                        data-near={one === (chosen || near)}
                        onClick={() => pick(one)}
                        className={cn(
                            'h-9 rounded-full text-sm tabular-nums transition-colors',
                            one === chosen
                                ? 'bg-primary font-semibold text-primary-foreground'
                                : 'hover:bg-muted',
                        )}
                    >
                        {one}
                    </button>
                ))}
            </div>
        </div>
    );

    return (
        <div ref={box} className="flex gap-2">
            {column('Jam', HOURS, hour, '08', (one) =>
                onChange(`${one}:${minute || '00'}`),
            )}
            {column('Menit', minutes, minute, '00', (one) =>
                onChange(`${hour || '08'}:${one}`),
            )}
        </div>
    );
}

/** One time of the day, "08:30". */
export function TimeField({
    value,
    onChange,
    clearable,
    ...props
}: FieldProps) {
    const [open, setOpen] = useState(false);

    return (
        <Field
            {...props}
            open={open}
            onOpen={setOpen}
            text={value ? value.slice(0, 5).replace(':', '.') : null}
            empty="Pilih jam"
            icon={<Clock />}
        >
            <div className="w-44">
                <Clockwork value={value} onChange={onChange} />
                <Foot>
                    {clearable && value ? (
                        <button
                            type="button"
                            className={quiet}
                            onClick={() => {
                                onChange('');
                                setOpen(false);
                            }}
                        >
                            Kosongkan
                        </button>
                    ) : (
                        <span />
                    )}
                    <button
                        type="button"
                        className={strong}
                        onClick={() => setOpen(false)}
                    >
                        Selesai
                    </button>
                </Foot>
            </div>
        </Field>
    );
}

/** A date with its time, "2027-01-30T08:30". */
export function DateTimeField({
    value,
    onChange,
    min,
    clearable,
    ...props
}: FieldProps & { min?: string }) {
    const [open, setOpen] = useState(false);
    const [day, time] = value ? value.split('T') : ['', ''];

    return (
        <Field
            {...props}
            open={open}
            onOpen={setOpen}
            text={
                day
                    ? `${readable(day)}, ${time.slice(0, 5).replace(':', '.')}`
                    : null
            }
            empty="Pilih tanggal dan jam"
            icon={<CalendarDays />}
        >
            <div className="grid gap-4 sm:flex">
                <div className="w-72 max-w-full">
                    <Calendar
                        from={day || null}
                        min={min}
                        onChange={(next) =>
                            onChange(`${next}T${time || '08:00'}`)
                        }
                        autoFocus
                    />
                </div>
                <div className="w-full sm:w-36">
                    <Clockwork
                        value={time}
                        onChange={(next) =>
                            onChange(`${day || dayKey(new Date())}T${next}`)
                        }
                    />
                </div>
            </div>
            <Foot>
                {clearable && value ? (
                    <button
                        type="button"
                        className={quiet}
                        onClick={() => {
                            onChange('');
                            setOpen(false);
                        }}
                    >
                        Kosongkan
                    </button>
                ) : (
                    <span />
                )}
                <button
                    type="button"
                    className={strong}
                    onClick={() => setOpen(false)}
                >
                    Selesai
                </button>
            </Foot>
        </Field>
    );
}
