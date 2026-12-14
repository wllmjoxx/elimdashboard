<?php

namespace App\Modules\Kpi\Enums;

/**
 * A note a leader writes about a servant; each type has its own weight.
 */
enum KpiNoteType: string
{
    case Warning = 'warning';
    case Fatal = 'fatal';
    case Behavior = 'behavior';

    public function label(): string
    {
        return match ($this) {
            self::Warning => 'Teguran',
            self::Fatal => 'Kesalahan fatal',
            self::Behavior => 'Perilaku kurang baik',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $type) => ['value' => $type->value, 'label' => $type->label()], self::cases());
    }
}
