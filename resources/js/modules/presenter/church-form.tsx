import { useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { publicButton } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { church } from '@/routes/presenter/public';

const fields = [
    { name: 'name', label: 'Nama gereja', type: 'text' },
    { name: 'church_address', label: 'Alamat gereja', type: 'text' },
    {
        name: 'church_link',
        label: 'Link Google Maps, Instagram, atau website',
        type: 'url',
        placeholder: 'https://',
    },
    { name: 'whatsapp', label: 'WhatsApp pengurus gereja', type: 'tel' },
] as const;

/**
 * Church details the team checks before the church price applies. Never
 * prefilled: anyone holding the link can open this page.
 */
export function ChurchForm({
    code,
    open,
    note,
    onOpenChange,
}: {
    code: string;
    open: boolean;
    note?: string;
    onOpenChange: (open: boolean) => void;
}) {
    const form = useForm({
        name: '',
        church_address: '',
        church_link: '',
        whatsapp: '',
    });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                data-public-site
                className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-[1.75rem] border-0 bg-card p-6 text-foreground sm:max-w-md sm:p-8"
            >
                <DialogTitle className="pr-8 font-display text-2xl font-black tracking-tight">
                    Data gereja
                </DialogTitle>
                <DialogDescription className="mt-1.5 text-base">
                    {note ?? 'Tim memeriksanya sebelum harga Gereja berlaku.'}
                </DialogDescription>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(church.url(code), {
                            preserveScroll: true,
                            onSuccess: () => onOpenChange(false),
                        });
                    }}
                    className="mt-6 grid gap-4"
                >
                    {fields.map((field) => (
                        <div key={field.name} className="grid gap-1.5">
                            <Label htmlFor={field.name}>{field.label}</Label>
                            <Input
                                id={field.name}
                                name={field.name}
                                type={field.type}
                                placeholder={
                                    'placeholder' in field
                                        ? field.placeholder
                                        : undefined
                                }
                                required
                                maxLength={
                                    field.name === 'name'
                                        ? 120
                                        : field.name === 'whatsapp'
                                          ? 30
                                          : 255
                                }
                                value={form.data[field.name]}
                                onChange={(event) =>
                                    form.setData(field.name, event.target.value)
                                }
                            />
                            <InputError message={form.errors[field.name]} />
                        </div>
                    ))}
                    <button
                        type="submit"
                        disabled={form.processing}
                        className={cn(
                            publicButton.solid,
                            'mt-2 cursor-pointer',
                        )}
                    >
                        Kirim data
                    </button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
