import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Fingerprint,
    KeyRound,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRef } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { edit } from '@/routes/security';
import type { Props as ManagePasskeysProps } from '@/components/manage-passkeys';
import ManagePasskeys from '@/components/manage-passkeys';
import type { Props as ManageTwoFactorProps } from '@/components/manage-two-factor';
import ManageTwoFactor from '@/components/manage-two-factor';

// oxfmt-ignore
type Props = {
    passwordRules: string;
} & ManagePasskeysProps &
    ManageTwoFactorProps;

type Section = 'password' | '2fa' | 'passkey' | 'hapus';

const sectionTitles: Record<Section, string> = {
    password: 'Ubah password',
    '2fa': 'Autentikasi dua langkah',
    passkey: 'Passkey',
    hapus: 'Hapus akun',
};

/**
 * Security settings as an iOS-style list: one row per option with its
 * current state; a row opens only that option. The open option lives in
 * the address (?bagian=...), so a refresh or Back keeps the place.
 */
export default function Security(props: Props) {
    const { url } = usePage();
    const params = new URLSearchParams(url.split('?')[1] ?? '');
    const current = params.get('bagian') as Section | null;
    const section = current && current in sectionTitles ? current : null;
    const twoFactorOn = props.twoFactorEnabled ?? false;
    const passkeyCount = props.passkeys?.length ?? 0;

    if (section === null) {
        return (
            <>
                <Head title="Pengaturan keamanan" />
                <h1 className="sr-only">Pengaturan keamanan</h1>

                <div className="!p-2">
                    <ul className="divide-y divide-foreground/[0.07]">
                        <Row
                            to="password"
                            icon={KeyRound}
                            tone="bg-sky-500"
                            title="Ubah password"
                            detail="Ganti password masuk Anda"
                        />
                        {props.canManageTwoFactor && (
                            <Row
                                to="2fa"
                                icon={ShieldCheck}
                                tone="bg-emerald-500"
                                title="Autentikasi dua langkah"
                                detail="Kode dari aplikasi autentikator saat masuk"
                                value={twoFactorOn ? 'Aktif' : 'Mati'}
                            />
                        )}
                        {props.canManagePasskeys && (
                            <Row
                                to="passkey"
                                icon={Fingerprint}
                                tone="bg-violet-500"
                                title="Passkey"
                                detail="Masuk dengan sidik jari atau wajah"
                                value={
                                    passkeyCount > 0
                                        ? `${passkeyCount} passkey`
                                        : 'Belum ada'
                                }
                            />
                        )}
                        <Row
                            to="hapus"
                            icon={Trash2}
                            tone="bg-red-500"
                            title="Hapus akun"
                            detail="Hapus akun dan datanya secara permanen"
                            danger
                        />
                    </ul>
                </div>
            </>
        );
    }

    return (
        <>
            <Head title={sectionTitles[section]} />
            <h1 className="sr-only">{sectionTitles[section]}</h1>

            <Link
                href="?"
                preserveScroll
                className="inline-flex w-fit items-center gap-1 !rounded-full !px-3 !py-1.5 text-sm font-medium text-flame-strong"
            >
                <ChevronLeft className="size-4" />
                Keamanan
            </Link>

            {section === 'password' && (
                <PasswordForm passwordRules={props.passwordRules} />
            )}

            {section === '2fa' && (
                <ManageTwoFactor
                    canManageTwoFactor={props.canManageTwoFactor}
                    requiresConfirmation={props.requiresConfirmation}
                    twoFactorEnabled={props.twoFactorEnabled}
                />
            )}

            {section === 'passkey' && (
                <ManagePasskeys
                    canManagePasskeys={props.canManagePasskeys}
                    passkeys={props.passkeys}
                />
            )}

            {section === 'hapus' && <DeleteUser />}
        </>
    );
}

function Row({
    to,
    icon: Icon,
    tone,
    title,
    detail,
    value,
    danger,
}: {
    to: Section;
    icon: LucideIcon;
    tone: string;
    title: string;
    detail: string;
    value?: string;
    danger?: boolean;
}) {
    return (
        <li>
            <Link
                href={`?bagian=${to}`}
                preserveScroll
                className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-foreground/[0.05] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
                <span
                    className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-lg text-white',
                        tone,
                    )}
                >
                    <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                    <span
                        className={cn(
                            'block text-sm font-medium',
                            danger && 'text-destructive',
                        )}
                    >
                        {title}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                        {detail}
                    </span>
                </span>
                {value && (
                    <span className="shrink-0 text-sm text-muted-foreground">
                        {value}
                    </span>
                )}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
            </Link>
        </li>
    );
}

function PasswordForm({ passwordRules }: { passwordRules: string }) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    return (
        <div className="space-y-6">
            <Heading
                variant="small"
                title="Ubah password"
                description="Pakai password yang panjang dan sulit ditebak."
            />

            <Form
                {...SecurityController.update.form()}
                options={{
                    preserveScroll: true,
                }}
                resetOnError={[
                    'password',
                    'password_confirmation',
                    'current_password',
                ]}
                resetOnSuccess
                onError={(errors) => {
                    if (errors.password) {
                        passwordInput.current?.focus();
                    }

                    if (errors.current_password) {
                        currentPasswordInput.current?.focus();
                    }
                }}
                className="space-y-6"
            >
                {({ errors, processing }) => (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor="current_password">
                                Password saat ini
                            </Label>

                            <PasswordInput
                                id="current_password"
                                ref={currentPasswordInput}
                                name="current_password"
                                className="mt-1 block w-full"
                                autoComplete="current-password"
                                placeholder="Password saat ini"
                            />

                            <InputError message={errors.current_password} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password">Password baru</Label>

                            <PasswordInput
                                id="password"
                                ref={passwordInput}
                                name="password"
                                className="mt-1 block w-full"
                                autoComplete="new-password"
                                placeholder="Password baru"
                                passwordrules={passwordRules}
                            />

                            <InputError message={errors.password} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password_confirmation">
                                Konfirmasi password
                            </Label>

                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                className="mt-1 block w-full"
                                autoComplete="new-password"
                                placeholder="Konfirmasi password"
                                passwordrules={passwordRules}
                            />

                            <InputError
                                message={errors.password_confirmation}
                            />
                        </div>

                        <div className="flex items-center gap-4">
                            <Button
                                disabled={processing}
                                data-test="update-password-button"
                            >
                                Simpan
                            </Button>
                        </div>
                    </>
                )}
            </Form>
        </div>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Pengaturan keamanan',
            href: edit(),
        },
    ],
};
