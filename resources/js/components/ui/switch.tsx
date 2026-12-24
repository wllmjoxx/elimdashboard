import * as React from "react";
import { cn } from "@/lib/utils";

type SwitchProps = Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "onChange" | "value" | "defaultChecked"
> & {
    checked?: boolean;
    defaultChecked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    /** Form field name; sends "1" when on, nothing when off (like a checkbox). */
    name?: string;
    value?: string;
};

/**
 * iOS-style on/off switch for settings (green when on). Same props as
 * Checkbox, so a setting can swap one for the other.
 */
function Switch({
    checked,
    defaultChecked,
    onCheckedChange,
    name,
    value = "1",
    className,
    disabled,
    onClick,
    ...props
}: SwitchProps) {
    const [inner, setInner] = React.useState(defaultChecked ?? false);
    const on = checked ?? inner;

    return (
        <>
            <button
                type="button"
                role="switch"
                aria-checked={on}
                data-slot="switch"
                data-state={on ? "checked" : "unchecked"}
                disabled={disabled}
                onClick={(event) => {
                    onClick?.(event);

                    if (event.defaultPrevented) {
                        return;
                    }

                    if (checked === undefined) {
                        setInner(!on);
                    }

                    onCheckedChange?.(!on);
                }}
                className={cn(
                    "peer relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full bg-[rgb(120_120_128/0.32)] p-[2px] transition-colors duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-[#34c759] dark:bg-[rgb(120_120_128/0.42)] dark:data-[state=checked]:bg-[#30d158]",
                    className,
                )}
                {...props}
            >
                <span
                    aria-hidden="true"
                    className={cn(
                        "block size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_3px_1px_rgb(0_0_0/0.06)] transition-transform duration-200 ease-out",
                        on ? "translate-x-5" : "translate-x-0",
                    )}
                />
            </button>
            {name && on && <input type="hidden" name={name} value={value} />}
        </>
    );
}

export { Switch };
