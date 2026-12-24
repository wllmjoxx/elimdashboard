import * as SelectPrimitive from '@radix-ui/react-select';
import { CheckIcon, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
};

// Radix refuses an empty item value, so "" (Semua / Tidak ada) travels
// under this stand-in and is turned back into "" on the way out.
const EMPTY = '__empty__';

/**
 * Dropdown in the site's own style instead of the browser's: a filled
 * field that opens a rounded glass list with a check on the chosen item.
 * Works inside plain and Inertia forms through `name` (Radix keeps a hidden
 * native select in sync), and controlled through `value` + `onChange`.
 */
export function SelectField({
    id,
    name,
    value,
    defaultValue,
    onChange,
    options,
    placeholder = 'Pilih',
    required,
    disabled,
    invalid,
    className,
    size = 'default',
    'aria-label': ariaLabel,
}: {
    id?: string;
    name?: string;
    value?: string | number | null;
    defaultValue?: string | number | null;
    onChange?: (value: string) => void;
    options: SelectOption[];
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    invalid?: boolean;
    className?: string;
    size?: 'sm' | 'default';
    'aria-label'?: string;
}) {
    const wrap = (v: string | number | null | undefined) =>
        v === undefined
            ? undefined
            : v === null || v === ''
              ? EMPTY
              : String(v);
    const hasEmpty = options.some((option) => option.value === '');
    const controlled = value !== undefined;
    // Without an "" option an empty value means "nothing chosen yet", which
    // Radix shows as the placeholder only when the value is "" itself.
    const shown = (v: string | undefined) =>
        v === EMPTY && !hasEmpty ? '' : v;

    return (
        <SelectPrimitive.Root
            name={name}
            required={required}
            disabled={disabled}
            {...(controlled
                ? { value: shown(wrap(value)) }
                : { defaultValue: shown(wrap(defaultValue)) })}
            onValueChange={(next) => onChange?.(next === EMPTY ? '' : next)}
        >
            <SelectPrimitive.Trigger
                id={id}
                aria-label={ariaLabel}
                aria-invalid={invalid || undefined}
                data-slot="select-trigger"
                data-size={size}
                className={cn(
                    'select-field flex w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-left text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[placeholder]:text-muted-foreground data-[size=default]:h-9 data-[size=sm]:h-8 dark:bg-input/30 admin:rounded-md admin:well',
                    className,
                )}
            >
                <span className="min-w-0 flex-1 truncate">
                    <SelectPrimitive.Value placeholder={placeholder} />
                </span>
                <SelectPrimitive.Icon asChild>
                    <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                </SelectPrimitive.Icon>
            </SelectPrimitive.Trigger>
            <SelectPrimitive.Portal>
                <SelectPrimitive.Content
                    data-slot="select-content"
                    position="popper"
                    sideOffset={6}
                    className="select-glass z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) overflow-hidden rounded-2xl text-popover-foreground data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                    <SelectPrimitive.Viewport className="p-1.5">
                        {options.map((option) => (
                            <SelectPrimitive.Item
                                key={option.value || EMPTY}
                                value={
                                    option.value === '' ? EMPTY : option.value
                                }
                                disabled={option.disabled}
                                className="relative flex cursor-default items-center rounded-xl py-2.5 pr-3 pl-9 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-foreground/[0.07] data-[state=checked]:font-semibold"
                            >
                                <span className="absolute left-3 flex size-4 items-center justify-center">
                                    <SelectPrimitive.ItemIndicator>
                                        <CheckIcon className="size-4 text-flame-strong" />
                                    </SelectPrimitive.ItemIndicator>
                                </span>
                                <SelectPrimitive.ItemText>
                                    {option.label}
                                </SelectPrimitive.ItemText>
                            </SelectPrimitive.Item>
                        ))}
                    </SelectPrimitive.Viewport>
                </SelectPrimitive.Content>
            </SelectPrimitive.Portal>
        </SelectPrimitive.Root>
    );
}
