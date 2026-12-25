<?php

namespace App\Modules\Presenter\Console;

use App\Models\User;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Staff;
use App\Modules\Presenter\Support\Access;
use App\Modules\Presenter\Support\History;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/**
 * First people on the list, run on the server. Later changes go through
 * Lisensi Cabang › Penyetuju, where another approver has to agree.
 */
#[Signature('presenter:staff {email? : Email of an existing account} {level? : penyetuju, pengaju or hapus}')]
#[Description('Set who may request and approve in Elim Presenter; without arguments, show the list')]
class SetStaffCommand extends Command
{
    public function handle(History $history, Access $access): int
    {
        if ($this->argument('email') === null) {
            return $this->show($access);
        }

        $user = User::query()->where('email', Str::lower(trim((string) $this->argument('email'))))->first();

        if (! $user || ($user->getAttribute('status') ?? 'active') !== 'active') {
            $this->error('Tidak ada akun aktif dengan email itu. Buat akunnya dulu di dashboard.');

            return self::FAILURE;
        }

        $wanted = Str::lower((string) ($this->argument('level') ?? $this->choice('Level', ['penyetuju', 'pengaju', 'hapus'])));
        $level = match ($wanted) {
            'penyetuju' => StaffLevel::Approver,
            'pengaju' => StaffLevel::Requester,
            'hapus' => null,
            default => false,
        };

        if ($level === false) {
            $this->error('Level harus penyetuju, pengaju, atau hapus.');

            return self::FAILURE;
        }

        $level === null
            ? Staff::query()->where('user_id', $user->id)->delete()
            : Staff::query()->updateOrCreate(['user_id' => $user->id], ['level' => $level, 'email' => $user->email]);

        $history->record('presenter.level.seeded', $user, "{$user->name}: ".($level?->label() ?? 'Tanpa akses'), tellApprovers: true);

        return $this->show($access);
    }

    private function show(Access $access): int
    {
        $this->table(['Nama', 'Email untuk kode', 'Level'], Staff::query()->with('user')->get()
            ->map(fn (Staff $staff) => [$staff->user->name, $staff->email, $staff->level->label()]));

        if ($access->approvers()->count() < 2) {
            $this->warn('Perlu minimal dua penyetuju: pengajuan sendiri harus disetujui orang lain.');
        }

        return self::SUCCESS;
    }
}
