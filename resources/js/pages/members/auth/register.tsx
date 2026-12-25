import { Form, Head, Link } from '@inertiajs/react';
import { SelectField } from '@/components/select-field';
import { GoogleButton } from '@/components/google-button';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { PrivacyNote } from '@/modules/landing/privacy-note';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    churches: { id: number; name: string }[];
    defaultChurchId: number | null;
    prefill: { name: string; email: string } | null;
};

/**
 * Member registration (PRD 4.4). No password here: Admin approves the
 * account first, then the member creates a password from the email.
 */
export default function Register({
    churches,
    defaultChurchId,
    prefill,
}: Props) {
    return (
        <>
            <Head title="Daftar" />
            {!prefill && (
                <GoogleButton className="mb-5">
                    Daftar dengan Google
                </GoogleButton>
            )}
            <Form
                {...store.form()}
                disableWhileProcessing
                className="flex flex-col"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-3">
                            <div className="grid gap-1">
                                <Label htmlFor="name" className="sr-only">
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="name"
                                    name="name"
                                    defaultValue={prefill?.name}
                                    required
                                    autoFocus
                                    autoComplete="name"
                                    placeholder="Nama lengkap (sesuai identitas)"
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-1">
                                <Label htmlFor="email" className="sr-only">
                                    Email
                                </Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    defaultValue={prefill?.email}
                                    required
                                    autoComplete="email"
                                    placeholder="Alamat email"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-1">
                                <Label htmlFor="phone" className="sr-only">
                                    Nomor HP/WA (opsional)
                                </Label>
                                <Input
                                    id="phone"
                                    name="phone"
                                    type="tel"
                                    autoComplete="tel"
                                    placeholder="Nomor HP/WA (opsional)"
                                />
                                <InputError message={errors.phone} />
                            </div>

                            {churches.length > 1 ? (
                                <div className="grid gap-1">
                                    <Label
                                        htmlFor="church_id"
                                        className="px-1 text-xs font-normal text-muted-foreground"
                                    >
                                        Cabang
                                    </Label>
                                    <SelectField
                                        id="church_id"
                                        name="church_id"
                                        defaultValue={defaultChurchId ?? ''}
                                        required
                                        options={churches.map((church) => ({
                                            value: String(church.id),
                                            label: church.name,
                                        }))}
                                    />
                                    <InputError message={errors.church_id} />
                                </div>
                            ) : (
                                <>
                                    <input
                                        type="hidden"
                                        name="church_id"
                                        value={
                                            churches[0]?.id ??
                                            defaultChurchId ??
                                            ''
                                        }
                                    />
                                    <InputError message={errors.church_id} />
                                </>
                            )}

                            <PrivacyNote
                                action="mendaftar"
                                className="text-xs"
                            />

                            <div className="mt-2">
                                <Button type="submit" className="w-full">
                                    {processing && <Spinner />}
                                    Daftar
                                </Button>
                            </div>
                        </div>

                        <div className="mt-4 flex justify-center">
                            <Link href={login()} className="auth-pill">
                                Sudah punya akun?
                            </Link>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Buat akun baru',
};
