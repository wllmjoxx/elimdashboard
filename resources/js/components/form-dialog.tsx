import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const sizes = {
    sm: 'sm:max-w-md',
    md: 'sm:max-w-lg',
    lg: 'sm:max-w-2xl',
    xl: 'sm:max-w-4xl',
};

/**
 * A form in a modal: title, fields, and a Batal/Simpan footer. Pages keep
 * only their list on screen and open this from an Add or Edit button; close
 * it from the request's onSuccess.
 */
export function FormDialog({
    open = true,
    onClose,
    title,
    description,
    onSubmit,
    processing = false,
    submitLabel = 'Simpan',
    submitVariant = 'default',
    canSubmit = true,
    size = 'md',
    footer,
    children,
}: {
    open?: boolean;
    onClose: () => void;
    title: ReactNode;
    description?: ReactNode;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
    processing?: boolean;
    submitLabel?: ReactNode;
    submitVariant?: 'default' | 'destructive';
    canSubmit?: boolean;
    size?: keyof typeof sizes;
    /** Extra content on the left of the footer (a note, a delete button). */
    footer?: ReactNode;
    children: ReactNode;
}) {
    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent
                className={cn(
                    'flex max-h-[calc(100svh-2rem)] flex-col gap-0 p-0',
                    sizes[size],
                )}
            >
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        onSubmit(event);
                    }}
                    className="flex min-h-0 flex-col"
                >
                    <DialogHeader className="border-b border-border px-6 pt-5 pr-12 pb-4">
                        <DialogTitle className="text-lg font-medium">
                            {title}
                        </DialogTitle>
                        {description ? (
                            <DialogDescription>{description}</DialogDescription>
                        ) : (
                            <DialogDescription className="sr-only">
                                Isi formulir lalu simpan.
                            </DialogDescription>
                        )}
                    </DialogHeader>
                    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 py-5">
                        {children}
                    </div>
                    <DialogFooter className="items-center border-t border-border bg-muted/50 px-6 py-4">
                        {footer && (
                            <div className="mr-auto text-sm text-muted-foreground">
                                {footer}
                            </div>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            variant={submitVariant}
                            disabled={processing || !canSubmit}
                        >
                            {submitLabel}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
