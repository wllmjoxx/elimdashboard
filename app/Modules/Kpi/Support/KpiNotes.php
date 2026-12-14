<?php

namespace App\Modules\Kpi\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Kpi\Enums\KpiNoteType;
use App\Modules\Kpi\Models\KpiNote;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * Teguran, kesalahan fatal and perilaku kurang baik notes.
 */
class KpiNotes
{
    /**
     * @param  array{user_id: int, type: string, occurred_on: string, note: string}  $data
     */
    public function add(Team $team, User $by, array $data): KpiNote
    {
        $isMember = TeamMember::query()->where('team_id', $team->id)->where('user_id', $data['user_id'])->exists();

        if (! $isMember) {
            throw ValidationException::withMessages(['user_id' => 'Orang ini bukan anggota tim.']);
        }

        $note = new KpiNote($data);
        $note->team_id = $team->id;
        $note->created_by = $by->id;
        $note->save();
        AuditLog::record('kpi.note.created', $note, ['type' => $note->type->value]);

        $servant = User::query()->find($data['user_id']);
        $servant?->notify(new ScheduleNotification(
            "{$note->type->label()} dari {$team->name}",
            "{$note->type->label()} ({$this->date($data['occurred_on'])}): {$note->note}",
            route('teams.home'),
            '/pelayan',
            'Buka Pelayanan',
        ));

        return $note;
    }

    public function remove(KpiNote $note): void
    {
        AuditLog::record('kpi.note.deleted', $note, ['type' => $note->type->value]);
        $note->delete();
    }

    /**
     * @return array<string, list<mixed>>
     */
    public static function rules(): array
    {
        return [
            'user_id' => ['required', 'integer'],
            'type' => ['required', 'in:'.implode(',', array_column(KpiNoteType::cases(), 'value'))],
            'occurred_on' => ['required', 'date', 'before_or_equal:today'],
            'note' => ['required', 'string', 'max:1000'],
        ];
    }

    private function date(string $value): string
    {
        return Carbon::parse($value)->locale('id')->translatedFormat('j F Y');
    }
}
