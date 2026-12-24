import { Paperclip } from 'lucide-react';
import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';
import type { InputHTMLAttributes } from 'react';
import { formatBytes } from '@/lib/bytes';
import { cn } from '@/lib/utils';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * File picker in the site's style instead of the browser's "Choose File /
 * No file chosen": a capsule "Pilih file" button with the chosen file's
 * name and size beside it. Behaves like <input type="file"> (same props,
 * ref and change event), so it drops into existing forms.
 */
export const FileInput = forwardRef<HTMLInputElement, Props>(function FileInput(
    { className, onChange, multiple, disabled, ...props },
    ref,
) {
    const input = useRef<HTMLInputElement>(null);
    const [chosen, setChosen] = useState<File[]>([]);

    useImperativeHandle(ref, () => input.current as HTMLInputElement);

    // Forms that clear the field (value = '' or form.reset()) clear the
    // label too.
    useEffect(() => {
        const element = input.current;
        const form = element?.form;
        const clear = () => setChosen([]);
        form?.addEventListener('reset', clear);

        const watch = window.setInterval(() => {
            if (element && element.files?.length === 0) {
                setChosen((current) => (current.length ? [] : current));
            }
        }, 500);

        return () => {
            form?.removeEventListener('reset', clear);
            window.clearInterval(watch);
        };
    }, []);

    const total = chosen.reduce((sum, file) => sum + file.size, 0);
    const summary =
        chosen.length === 0
            ? 'Belum ada file dipilih'
            : chosen.length === 1
              ? chosen[0].name
              : `${chosen.length} file dipilih`;

    return (
        <label
            data-slot="file-input"
            className={cn(
                'file-input group flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl bg-foreground/[0.06] p-1.5 pr-3 text-sm transition-colors hover:bg-foreground/[0.09] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                className,
            )}
        >
            <input
                ref={input}
                type="file"
                className="sr-only"
                multiple={multiple}
                disabled={disabled}
                onChange={(event) => {
                    setChosen(Array.from(event.target.files ?? []));
                    onChange?.(event);
                }}
                {...props}
            />
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-background px-3.5 py-1.5 font-semibold shadow-xs ring-1 ring-foreground/10 group-hover:bg-background/80">
                <Paperclip className="size-3.5" />
                Pilih file
            </span>
            <span
                className={cn(
                    'min-w-0 flex-1 truncate',
                    chosen.length === 0 && 'text-muted-foreground',
                )}
            >
                {summary}
            </span>
            {chosen.length > 0 && (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatBytes(total)}
                </span>
            )}
        </label>
    );
});
