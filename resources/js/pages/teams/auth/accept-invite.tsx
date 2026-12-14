import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    email: string;
    team: string;
    inviter: string | null;
    level: string;
    /** Signed URL of this page; the form posts back to it. */
    action: string;
};

/** "Gabung tim" from the invitation email: no Admin review needed. */
export default function AcceptInvite({
    email,
    team,
    inviter,
    level,
    action,
}: Props) {
    return (
        <>
            <Head title={`Gabung ${team}`} />
            <Form
                action={action}
                method="post"
                resetOnError={['password', 'password_confirmation']}
                disableWhileProcessing
                className="grid gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <p className="text-sm text-muted-foreground">
                            {inviter
                                ? `${inviter} mengundang Anda`
                                : 'Anda diundang'}{' '}
                            sebagai <strong>{level}</strong> di{' '}
                            <strong>{team}</strong>. Lengkapi data di bawah,
                            akun langsung aktif.
                        </p>

                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={email}
                                autoComplete="username"
                                readOnly
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="name">Nama lengkap</Label>
                            <Input
                                id="name"
                                name="name"
                                required
                                autoFocus
                                autoComplete="name"
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="phone">
                                Nomor HP/WA{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="phone"
                                name="phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                placeholder="08xxxxxxxxxx"
                            />
                            <InputError message={errors.phone} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password">Password</Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                required
                                autoComplete="new-password"
                            />
                            <InputError message={errors.password} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password_confirmation">
                                Ulangi password
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                required
                                autoComplete="new-password"
                            />
                        </div>

                        <Button type="submit" className="w-full">
                            {processing && <Spinner />}
                            Gabung dan masuk
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}

AcceptInvite.layout = {
    title: 'Gabung tim pelayanan',
    description: 'Undangan dari Ketua tim GGP Elim.',
};
