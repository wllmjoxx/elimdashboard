import { Minus } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

/** For `pattern`: nothing but digits. */
export const ONLY_DIGITS = "^\\d+$"

type Slot = { char: string | null; isActive: boolean; hasFakeCaret: boolean }

const SlotsContext = React.createContext<Slot[]>([])

type InputOTPProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "maxLength"
> & {
  maxLength: number
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** Called with the code once every box is filled. */
  onComplete?: (value: string) => void
  containerClassName?: string
}

/**
 * Boxes for a code, like a bank's app. It is one ordinary, invisible field
 * over the boxes: pasting and the code offered by the phone work, and one
 * press of delete removes one digit.
 */
const InputOTP = React.forwardRef<HTMLInputElement, InputOTPProps>(
  (
    {
      maxLength,
      value,
      defaultValue = "",
      onChange,
      onComplete,
      pattern,
      containerClassName,
      className,
      children,
      onFocus,
      onBlur,
      ...props
    },
    ref
  ) => {
    const [inner, setInner] = React.useState(defaultValue)
    const [focused, setFocused] = React.useState(false)
    const code = value ?? inner
    const at = Math.min(code.length, maxLength - 1)
    const allowed = pattern ? new RegExp(pattern) : null

    // The next digit always goes to the first empty box.
    const toEnd = (field: HTMLInputElement) => {
      const end = field.value.length

      if (field.selectionStart !== end || field.selectionEnd !== end) {
        field.setSelectionRange(end, end)
      }
    }

    return (
      <SlotsContext.Provider
        value={Array.from({ length: maxLength }, (_, index) => ({
          char: code[index] ?? null,
          isActive: focused && index === at,
          hasFakeCaret: focused && index === at && !code[index],
        }))}
      >
        <div
          className={cn(
            "relative flex items-center gap-2 has-[:disabled]:opacity-50",
            containerClassName
          )}
        >
          {children}
          <input
            ref={ref}
            inputMode="numeric"
            autoComplete="one-time-code"
            {...props}
            value={code}
            onChange={(event) => {
              // Codes are pasted with spaces or a dash in them too.
              const next = event.target.value
                .replace(/[\s-]/g, "")
                .slice(0, maxLength)

              if (next === code || (next && allowed && !allowed.test(next))) {
                return
              }

              setInner(next)
              onChange?.(next)

              if (next.length === maxLength) {
                onComplete?.(next)
              }
            }}
            onSelect={(event) => toEnd(event.currentTarget)}
            onFocus={(event) => {
              setFocused(true)
              toEnd(event.currentTarget)
              onFocus?.(event)
            }}
            onBlur={(event) => {
              setFocused(false)
              onBlur?.(event)
            }}
            className={cn(
              "absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed",
              className
            )}
          />
        </div>
      </SlotsContext.Provider>
    )
  }
)
InputOTP.displayName = "InputOTP"

const InputOTPGroup = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center gap-2", className)}
    {...props}
  />
))
InputOTPGroup.displayName = "InputOTPGroup"

const InputOTPSlot = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<"div"> & { index: number }
>(({ index, className, ...props }, ref) => {
  const slot = React.useContext(SlotsContext)[index]

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        "relative flex h-13 w-11 items-center justify-center rounded-xl border-[1.5px] border-transparent bg-muted text-2xl font-semibold tabular-nums transition-colors",
        slot?.isActive && "border-primary",
        className
      )}
      {...props}
    >
      {slot?.char}
      {slot?.hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-6 w-0.5 animate-caret-blink rounded-full bg-primary duration-1000" />
        </div>
      )}
    </div>
  )
})
InputOTPSlot.displayName = "InputOTPSlot"

const InputOTPSeparator = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<"div">
>(({ ...props }, ref) => (
  <div ref={ref} role="separator" {...props}>
    <Minus />
  </div>
))
InputOTPSeparator.displayName = "InputOTPSeparator"

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
