<?php

namespace App\Modules\ActivityLog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\ActivityLog\Support\Presenter;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Support\CurrentChurch;
use App\Modules\Guard\Support\IpGuard;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    private const ZONE = 'Asia/Jakarta';

    /** Most entries one day shows. */
    private const PER_DAY = 300;

    private const KINDS = ['all', 'login', 'change', 'security'];

    /**
     * Superadmin sees everything; others what belongs to their branch, plus
     * attacks without a known account, which are aimed at the whole site.
     */
    public function index(Request $request, CurrentChurch $current, Presenter $presenter): Response
    {
        $kind = in_array($request->query('kind'), self::KINDS, true) ? $request->query('kind') : 'all';
        $search = mb_substr(trim($request->string('q')->toString()), 0, 100);
        $hidden = array_keys(array_filter(
            config('modules.activity-log.restricted_actions'),
            fn (string $ability) => ! $request->user()->can($ability),
        ));
        $visible = fn (): Builder => AuditLog::query()
            ->where(function (Builder $query) use ($hidden): void {
                foreach ($hidden as $prefix) {
                    $query->where('action', 'not like', $prefix.'%');
                }
            })
            ->when($current->restricts(), fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('church_id', $current->id())
                ->orWhere(fn (Builder $query) => $query->whereNull('church_id')->where('action', 'like', 'security.%'))));

        $matching = fn (): Builder => $visible()
            ->tap(fn (Builder $query) => $this->ofKind($query, $kind))
            ->when($search !== '', function (Builder $query) use ($search): void {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(fn (Builder $query) => $query
                    ->where('ip', $search)
                    ->orWhereHas('user', fn (Builder $user) => $user->where('name', 'like', $like)->orWhere('email', 'like', $like)));
            });
        $day = $this->dayExpression();
        $date = $this->date($request);

        $since = now()->subDay();
        $count = fn (string $kind): int => $this->ofKind($visible()->where('created_at', '>=', $since), $kind)->count();

        return Inertia::render('activity-log/index', [
            'kind' => $kind,
            'search' => $search,
            // One row per day; what happened on it only once it is opened.
            'days' => fn () => $matching()
                ->selectRaw("{$day} as day, count(*) as total")
                ->selectRaw("sum(case when action like 'auth.%' then 1 else 0 end) as logins")
                ->selectRaw("sum(case when action like 'security.%' then 1 else 0 end) as security")
                ->groupByRaw($day)
                ->orderByDesc('day')
                ->toBase()
                ->paginate(15)
                ->withQueryString()
                ->through(fn (object $row) => [
                    'date' => (string) $row->day,
                    'logins' => (int) $row->logins,
                    'security' => (int) $row->security,
                    'changes' => (int) $row->total - (int) $row->logins - (int) $row->security,
                ]),
            'date' => $date?->toDateString(),
            'entries' => fn () => $date === null ? null : $matching()
                ->with('user:id,name,email')
                ->whereBetween('created_at', [$date->utc(), $date->addDay()->subSecond()->utc()])
                ->latest('id')
                ->limit(self::PER_DAY)
                ->get()
                ->map(fn (AuditLog $log) => $presenter->present($log)),
            'today' => [
                'logins' => $visible()->where('created_at', '>=', $since)->where('action', 'auth.login')->count(),
                'changes' => $count('change'),
                'failed' => $visible()->where('created_at', '>=', $since)->where('action', 'security.login_failed')->count(),
                'security' => $count('security'),
            ],
            // Marked, blocked and trusted addresses (Penjaga Situs).
            'addresses' => fn () => $kind === 'security' && config('modules.guard.enabled') && $request->user()->can('guard.view')
                ? app(IpGuard::class)->panel($request)
                : null,
            'suspects' => $visible()
                ->where('action', 'like', 'security.%')
                ->where('created_at', '>=', now()->subWeek())
                ->whereNotNull('ip')
                ->selectRaw('ip, count(*) as total, max(created_at) as last_at')
                ->groupBy('ip')
                ->havingRaw('count(*) >= 3')
                ->orderByDesc('total')
                ->limit(5)
                ->get()
                ->map(fn (AuditLog $row) => ['ip' => $row->ip, 'total' => (int) $row->getAttribute('total')])
                ->values(),
        ]);
    }

    /** The day in Jakarta an entry belongs to; times are stored in UTC. */
    private function dayExpression(): string
    {
        return DB::connection()->getDriverName() === 'sqlite'
            ? "date(created_at, '+7 hours')"
            : 'date(date_add(created_at, interval 7 hour))';
    }

    private function date(Request $request): ?CarbonImmutable
    {
        $text = $request->string('tanggal')->toString();

        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $text) === 1 && checkdate((int) substr($text, 5, 2), (int) substr($text, 8), (int) substr($text, 0, 4))
            ? CarbonImmutable::parse($text, self::ZONE)
            : null;
    }

    /**
     * @param  Builder<AuditLog>  $query
     * @return Builder<AuditLog>
     */
    private function ofKind(Builder $query, string $kind): Builder
    {
        return match ($kind) {
            'login' => $query->where('action', 'like', 'auth.%'),
            'security' => $query->where('action', 'like', 'security.%'),
            'change' => $query->where('action', 'not like', 'auth.%')->where('action', 'not like', 'security.%'),
            default => $query,
        };
    }
}
