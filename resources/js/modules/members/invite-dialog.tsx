import { useForm } from '@inertiajs/react';
import { CircleCheck, CircleHelp, CircleX, LoaderCircle } from 'lucide-react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { SelectField } from '@/components/select-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useEmailCheck } from './use-email-check';

const icons = {
    checking: LoaderCircle,
    exists: CircleCheck,
    missing: CircleX,
    unknown: CircleHelp,
};

/** Admin fills in the details; the person only chooses a password. */
export function InviteDialog({
    churches,
    onClose,
}: {
    churches: { id: number; name: string }[];
    onClose: () => void;
}) {
    const form = useForm({
        name: '',
        email: '',
        phone: '',
        church_id: churches[0] ? String(churches[0].id) : '',
    });
    const found = useEmailCheck(form.data.email);
    const FoundIcon = icons[found?.state ?? 'checking'];
    const field = (
        key: 'name' | 'email' | 'phone',
        label: string,
        type: string,
    ) => (
        <div className="grid gap-2">
            <Label htmlFor={`invite-${key}`}>{label}</Label>
            <Input
                id={`invite-${key}`}
                type={type}
                autoComplete="off"
                value={form.data[key]}
                onChange={(event) => {
                    form.setData(key, event.target.value);
                    form.clearErrors(key);
                }}
            />
            <InputError message={form.errors[key]} />
            {key === 'email' && found && !form.errors.email && (
                <p
                    role="status"
                    className={cn(
                        'flex items-center gap-1.5 text-sm',
                        found.state === 'missing'
                            ? 'text-destructive'
                            : found.state === 'exists'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-muted-foreground',
                    )}
                >
                    <FoundIcon
                        className={cn(
                            'size-4 shrink-0',
                            found.state === 'checking' && 'animate-spin',
                        )}
                    />
                    {found.message}
                </p>
            )}
        </div>
    );

    return (
        <FormDialog
            onClose={onClose}
            title="Invite pengguna"
            description="Akunnya langsung aktif. Orangnya cukup membuat password dari email."
            onSubmit={() =>
                form.post('/admin/members/undang', {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
            canSubmit={
                !!form.data.name.trim() &&
                !!form.data.email.trim() &&
                found?.state !== 'checking' &&
                found?.state !== 'missing'
            }
            submitLabel="Invite"
        >
            {field('name', 'Nama lengkap', 'text')}
            {field('email', 'Email', 'email')}
            {field('phone', 'Nomor HP (opsional)', 'tel')}
            {churches.length > 1 && (
                <div className="grid gap-2">
                    <Label>Cabang</Label>
                    <SelectField
                        aria-label="Cabang"
                        value={form.data.church_id}
                        options={churches.map((church) => ({
                            value: String(church.id),
                            label: church.name,
                        }))}
                        onChange={(value) => form.setData('church_id', value)}
                    />
                    <InputError message={form.errors.church_id} />
                </div>
            )}
        </FormDialog>
    );
}
