<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

/**
 * People with an account who can still be added to a team, for the picker.
 * Admin sees whole addresses. Team leaders choose by name: they get the
 * address half hidden and cannot search through addresses piece by piece.
 */
class TeamCandidates
{
    private const LIMIT = 30;

    public function __construct(
        private readonly TeamAccess $access,
        private readonly TeamInvites $invites,
    ) {}

    /**
     * @return array{people: list<array{id: int, name: string, email: string, pending: bool}>, more: bool, email: array<string, mixed>|null}
     */
    public function search(Team $team, User $by, string $search): array
    {
        $search = trim($search);
        $admin = $this->access->isAdmin($by);
        $like = '%'.addcslashes($search, '%_\\').'%';

        $people = $this->query($team, $by)
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $any) => $any
                ->whereRaw("name like ? escape '\\'", [$like])
                ->when(
                    $admin,
                    fn (Builder $q) => $q->orWhereRaw("email like ? escape '\\'", [$like]),
                    fn (Builder $q) => $q->orWhere('email', mb_strtolower($search)),
                )))
            ->orderBy('name')
            ->orderBy('id')
            ->limit(self::LIMIT + 1)
            ->get();

        // A whole address of nobody in the list: invite it, or say why not.
        $address = $people->isEmpty() && filter_var($search, FILTER_VALIDATE_EMAIL)
            ? $this->invites->check($team, $this->invites->parse([$search]))[0]
            : null;

        return [
            'people' => $people->take(self::LIMIT)->map(fn (Member $member) => [
                'id' => $member->id,
                'name' => $member->name,
                'email' => $admin ? $member->email : self::mask($member->email),
                'pending' => $member->status === MemberStatus::Pending,
            ])->values()->all(),
            'more' => $people->count() > self::LIMIT,
            'email' => $address,
        ];
    }

    /**
     * Addresses of the chosen people; only of those the picker offers.
     *
     * @param  list<int>  $ids
     * @return list<string>
     */
    public function emails(Team $team, User $by, array $ids): array
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        $emails = $this->query($team, $by)->whereKey($ids)->pluck('email')->all();

        if (count($emails) !== count($ids)) {
            throw ValidationException::withMessages(['emails' => 'Ada orang yang sudah tidak bisa ditambahkan. Buka ulang daftarnya.']);
        }

        return array_values($emails);
    }

    /**
     * @return Builder<Member>
     */
    private function query(Team $team, User $by): Builder
    {
        $church = $team->church_id ?? ($this->access->isAdmin($by) ? null : $by->getAttribute('church_id'));

        return Member::query()
            ->whereIn('status', [MemberStatus::Active, MemberStatus::Pending])
            ->when($church !== null, fn (Builder $query) => $query->where(fn (Builder $any) => $any->where('church_id', $church)->orWhereNull('church_id')))
            ->whereNotIn('email', $team->members()->where('status', '!=', TeamMemberStatus::Left)->select('email'));
    }

    /** jonathan@gmail.com → jo•••@gmail.com */
    private static function mask(string $email): string
    {
        [$name, $domain] = explode('@', $email, 2) + [1 => ''];

        return mb_substr($name, 0, mb_strlen($name) > 3 ? 2 : 1).'•••@'.$domain;
    }
}
