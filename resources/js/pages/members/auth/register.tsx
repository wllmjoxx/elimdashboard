import { Form, Head, Link } from '@inertiajs/react';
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
};

const selectClass =
    'h-[52px] w-full rounded-md border border-[#dddfe2] bg-white px-4 text-[17px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-[#3e4042] dark:bg-[#3a3b3c]';

/**
 * Member registration (PRD 4.4). No password here: Admin approves the
 * account first, then the member creates a password from the email.
 */
export default function Register({ churches, defaultChurchId }: Props) {
    return (
        <>
            <Head title="Daftar" />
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
                                        className="text-xs font-normal text-[#606770] dark:text-[#b0b3b8]"
                                    >
                                        Cabang
                                    </Label>
                                    <select
                                        id="church_id"
                                        name="church_id"
                                        required
                                        defaultValue={defaultChurchId ?? ''}
                                        className={selectClass}
                                    >
                                        {churches.map((church) => (
                                            <option
                                                key={church.id}
                                                value={church.id}
                                            >
                                                {church.name}
                                            </option>
                                        ))}
                                    </select>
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

                            <p className="mt-1 text-xs leading-snug text-[#777] dark:text-[#b0b3b8]">
                                Pendaftaran ditinjau Admin. Setelah disetujui,
                                Anda menerima email untuk membuat password.
                            </p>
                            <PrivacyNote
                                action="mendaftar"
                                className="text-xs"
                            />

                            <div className="mt-2 flex justify-center">
                                <Button
                                    type="submit"
                                    className="w-auto min-w-48 !bg-[#42b72a] px-10 hover:!bg-[#36a420]"
                                >
                                    {processing && <Spinner />}
                                    Daftar
                                </Button>
                            </div>
                        </div>

                        <div className="mt-5 text-center text-[17px]">
                            <Link
                                href={login()}
                                className="font-medium text-flame hover:underline"
                            >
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
    description: 'Cepat dan mudah. Admin GGP Elim meninjau pendaftaran.',
};
