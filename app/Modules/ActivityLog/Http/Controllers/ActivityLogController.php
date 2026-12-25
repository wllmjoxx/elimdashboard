<?php

namespace App\Modules\ActivityLog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\ActivityLog\Support\Presenter;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Support\CurrentChurch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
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

        $logs = $visible()
            ->with('user:id,name,email')
            ->tap(fn (Builder $query) => $this->ofKind($query, $kind))
            ->when($search !== '', function (Builder $query) use ($search): void {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(fn (Builder $query) => $query
                    ->where('ip', $search)
                    ->orWhereHas('user', fn (Builder $user) => $user->where('name', 'like', $like)->orWhere('email', 'like', $like)));
            })
            ->latest('id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (AuditLog $log) => $presenter->present($log));

        $since = now()->subDay();
        $count = fn (string $kind): int => $this->ofKind($visible()->where('created_at', '>=', $since), $kind)->count();

        return Inertia::render('activity-log/index', [
            'kind' => $kind,
            'search' => $search,
            'logs' => $logs,
            'today' => [
                'logins' => $visible()->where('created_at', '>=', $since)->where('action', 'auth.login')->count(),
                'changes' => $count('change'),
                'failed' => $visible()->where('created_at', '>=', $since)->where('action', 'security.login_failed')->count(),
                'security' => $count('security'),
            ],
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
            'retentionDays' => (int) config('modules.activity-log.retention_days'),
        ]);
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
