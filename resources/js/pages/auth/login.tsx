import { Form, Head, Link } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { register } from '@/routes';
import { create as otpLogin } from '@/routes/core/otp';
import { store } from '@/routes/login';
import { request } from '@/routes/password';
import PasskeyVerify from '@/components/passkey-verify';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    return (
        <>
            <Head title="Masuk" />

            <PasskeyVerify />

            {status && (
                <div className="mb-3 rounded-md bg-green-50 px-3 py-2 text-center text-sm font-medium text-green-700 dark:bg-green-950/40 dark:text-green-400">
                    {status}
                </div>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-3">
                            <div className="grid gap-1">
                                <Label htmlFor="email" className="sr-only">
                                    Alamat email
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="email"
                                    placeholder="Alamat email"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-1">
                                <Label htmlFor="password" className="sr-only">
                                    Password
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="Password"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <Button
                                type="submit"
                                className="w-full"
                                tabIndex={3}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Masuk
                            </Button>

                            <div className="flex items-center justify-center gap-2 text-sm">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    tabIndex={4}
                                />
                                <Label
                                    htmlFor="remember"
                                    className="font-normal"
                                >
                                    Ingat saya
                                </Label>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-col items-center gap-3 text-sm">
                            {canResetPassword && (
                                <Link
                                    href={request()}
                                    tabIndex={5}
                                    className="font-medium text-flame hover:underline"
                                >
                                    Lupa password?
                                </Link>
                            )}
                            <Link
                                href={otpLogin()}
                                tabIndex={6}
                                className="font-medium text-flame hover:underline"
                            >
                                Masuk dengan kode email
                            </Link>
                        </div>

                        <div className="my-5 border-t border-[#dadde1] dark:border-[#3e4042]" />

                        <div className="flex justify-center">
                            <Link
                                href={register()}
                                tabIndex={7}
                                className="inline-flex h-12 items-center rounded-md bg-[#42b72a] px-4 text-[17px] font-bold text-white hover:bg-[#36a420] focus-visible:ring-[3px] focus-visible:ring-[#42b72a]/40 focus-visible:outline-none"
                            >
                                Buat akun baru
                            </Link>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

// No card header: the sign-in card holds only the form.
Login.layout = { title: '' };
