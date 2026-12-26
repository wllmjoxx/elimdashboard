<?php

namespace App\Modules\Schedules\Support;

use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\EventPosition;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use GdImage;
use RuntimeException;

/**
 * The month's schedule as a JPG to share in the team's WhatsApp group.
 *
 * The look changes every month without anyone choosing it: the month
 * number picks one of twelve themes (colours, background pattern, header
 * layout) and the year shifts the pattern, so a month always gives the same
 * picture and the next month always a different one.
 */
class RosterImage
{
    /** Portrait (4:5 and longer) for a short month. */
    private const PORTRAIT = 1080;

    /** Wide (16:9) when the portrait would be longer than 9:16. */
    private const WIDE = 1920;

    private const COLUMNS = 3;

    private const GAP = 36;

    private const PAD = 84;

    private int $width = self::PORTRAIT;

    /** Width of one service card. */
    private int $card = self::PORTRAIT - self::PAD * 2;

    /**
     * One theme per month: background from/to, accent, text, soft text,
     * card fill (with alpha 0-127), pattern and header layout.
     *
     * @var list<array{0: string, 1: string, 2: string, 3: string, 4: string, 5: string, 6: string, 7: string}>
     */
    private const THEMES = [
        ['#1a0b05', '#4a1606', '#ff7a2f', '#fff6ee', '#f5c7a8', '#ffffff:118', 'rays', 'big'],      // Januari: api
        ['#120a24', '#2f1a5e', '#b69cff', '#f6f2ff', '#cbbcf5', '#ffffff:118', 'rings', 'left'],     // Februari: iris
        ['#04172b', '#0b4a7a', '#5cc8ff', '#eef8ff', '#a9d8f5', '#ffffff:118', 'waves', 'center'],   // Maret: langit
        ['#0c1f14', '#1f5a34', '#7be3a1', '#effcf3', '#b5e8c7', '#ffffff:118', 'dots', 'big'],       // April: tunas
        ['#fff7ea', '#ffe1b8', '#c2410c', '#2a1406', '#7a4a2a', '#000000:121', 'grid', 'left'],      // Mei: fajar
        ['#1d0710', '#5c1230', '#ff6f91', '#fff0f4', '#f3b5c6', '#ffffff:118', 'diagonal', 'center'], // Juni: mawar
        ['#06161a', '#0c4f57', '#ffd166', '#effafa', '#a7dcdc', '#ffffff:118', 'rays', 'left'],      // Juli: teduh
        ['#1a1204', '#5a3d07', '#ffcc33', '#fffaea', '#ecd9a0', '#ffffff:118', 'rings', 'big'],      // Agustus: emas
        ['#f2f5ff', '#d9e2ff', '#3b5bdb', '#0d1533', '#4a5788', '#000000:121', 'waves', 'center'],   // September: pagi
        ['#16060a', '#4f0f17', '#ff9f43', '#fff4ec', '#f0c3a6', '#ffffff:118', 'diagonal', 'left'],  // Oktober: bara
        ['#0d0f14', '#272c38', '#e0bf73', '#f7f5ef', '#c9c3b2', '#ffffff:118', 'grid', 'big'],       // November: arang
        ['#06140d', '#0f3d26', '#ff5a5f', '#f2fbf6', '#b9dec9', '#ffffff:118', 'dots', 'center'],    // Desember: Natal
    ];

    /**
     * @return string JPEG bytes
     */
    public function render(Roster $roster): string
    {
        if (! function_exists('imagettftext')) {
            throw new RuntimeException('Server belum mendukung pembuatan gambar (GD FreeType).');
        }

        $month = (int) $roster->month->format('n');
        $year = (int) $roster->month->format('Y');
        $theme = self::THEMES[$month - 1];
        $blocks = $this->blocks($roster);

        // Measure first: the picture grows with the number of services.
        $headerHeight = $theme[7] === 'big' ? 520 : 440;
        $this->width = self::PORTRAIT;
        $this->card = self::PORTRAIT - self::PAD * 2;
        $columns = [$blocks];
        $listHeight = array_sum(array_map(fn (array $block) => $this->blockHeight($block), $blocks));

        // Too long for a phone screen: lay the services out in three
        // columns on a 16:9 picture, so everything still fits.
        if ($headerHeight + $listHeight + 180 > 1920) {
            $this->width = self::WIDE;
            $this->card = intdiv(self::WIDE - self::PAD * 2 - self::GAP * (self::COLUMNS - 1), self::COLUMNS);
            $columns = $this->columns($blocks);
            $listHeight = max(array_map(fn (array $column) => array_sum(array_map(fn (array $block) => $this->blockHeight($block), $column)), $columns));
        }

        $height = max($this->width === self::WIDE ? 1080 : 1350, $headerHeight + $listHeight + 180);

        $image = imagecreatetruecolor($this->width, $height);
        imagealphablending($image, true);
        imagesavealpha($image, false);

        $this->gradient($image, $theme[0], $theme[1], $height);
        $this->pattern($image, $theme[6], $this->rgba($image, $theme[2], 112), $year, $height);

        $top = $this->header($image, $theme, $roster, $month, $year);

        if ($blocks === []) {
            $this->text($image, 'Belum ada ibadah di bulan ini.', 'medium', 34, self::PAD, $top + 40, $theme[4]);
        }

        foreach ($columns as $index => $column) {
            $x = self::PAD + $index * ($this->card + self::GAP);
            $y = $top;

            foreach ($column as $block) {
                $y = $this->drawBlock($image, $theme, $block, $x, $y);
            }
        }

        $this->text($image, 'GGP ELIM CIPUTAT · RUMAH KASIH KARUNIA', 'label', 22, self::PAD, $height - 70, $theme[4], 6);

        ob_start();
        imagejpeg($image, null, 90);

        return (string) ob_get_clean();
    }

    /**
     * Splits the services, in date order, into columns of about the same
     * height (read top to bottom, then the next column).
     *
     * @param  list<array<string, mixed>>  $blocks
     * @return list<list<array<string, mixed>>>
     */
    private function columns(array $blocks): array
    {
        $heights = array_map(fn (array $block) => $this->blockHeight($block), $blocks);
        $target = array_sum($heights) / self::COLUMNS;
        $columns = [[]];
        $filled = 0;

        foreach ($blocks as $i => $block) {
            $last = count($columns) - 1;

            if ($columns[$last] !== [] && $last < self::COLUMNS - 1 && $filled + $heights[$i] / 2 > $target) {
                $columns[] = [];
                $last++;
                $filled = 0;
            }

            $columns[$last][] = $block;
            $filled += $heights[$i];
        }

        return $columns;
    }

    /**
     * @return list<array{date: string, title: string, rows: list<array{0: string, 1: string}>}>
     */
    private function blocks(Roster $roster): array
    {
        $events = ScheduleEvent::query()
            ->with(['needs.position', 'assignments.user:id,name'])
            ->where('roster_id', $roster->id)
            ->orderBy('starts_at')
            ->get();

        return $events->map(function (ScheduleEvent $event) {
            $start = $event->local('starts_at');
            $rows = $event->needs
                ->sortBy(fn (EventPosition $need) => $need->position->sort)
                ->map(function (EventPosition $need) use ($event) {
                    $names = $event->assignments
                        ->where('position_id', $need->position_id)
                        ->where('status', '!=', AssignmentStatus::Swapped)
                        ->map(fn (Assignment $a) => $a->user?->name)
                        ->filter()
                        ->values()
                        ->all();

                    return [$need->position->name, $names === [] ? 'Belum diassign' : implode(', ', $names)];
                })
                ->values()
                ->all();

            return [
                'date' => mb_strtoupper($start->translatedFormat('D')).' '.$start->format('j'),
                'title' => $event->name.' · '.$start->format('H.i'),
                'rows' => $rows,
            ];
        })->values()->all();
    }

    /**
     * @param  array{date: string, title: string, rows: list<array{0: string, 1: string}>}  $block
     */
    private function blockHeight(array $block): int
    {
        $lines = 0;

        foreach ($block['rows'] as [, $names]) {
            $lines += 34 + 40 * count($this->wrap($names, 'medium', 27, $this->namesWidth()));
        }

        return 118 + max(40, $lines) + 26;
    }

    /**
     * @param  array<int, string>  $theme
     */
    private function header(GdImage $image, array $theme, Roster $roster, int $month, int $year): int
    {
        $team = mb_strtoupper($roster->team->name);
        $monthName = mb_strtoupper($roster->month->locale('id')->translatedFormat('F'));

        if ($theme[7] === 'big') {
            // Huge month number in the corner, title on the left.
            // Faint, behind the title, flush right.
            $number = str_pad((string) $month, 2, '0', STR_PAD_LEFT);
            $box = imagettfbbox(320, 0, $this->font('black'), $number);
            $this->text($image, $number, 'black', 320, $this->width - 30 - ($box[2] - $box[0]), 380, $theme[2], 0, 100);
            $this->text($image, 'JADWAL PELAYANAN', 'label', 26, self::PAD, 150, $theme[2], 8);
            $this->text($image, $team, 'black', $this->fit($team, 'black', 72, $this->width - self::PAD * 2), self::PAD, 250, $theme[3]);
            $this->text($image, "{$monthName} {$year}", 'bold', 44, self::PAD, 320, $theme[4]);
            imagefilledrectangle($image, self::PAD, 380, self::PAD + 120, 388, $this->rgba($image, $theme[2]));

            return 450;
        }

        if ($theme[7] === 'center') {
            $this->centered($image, 'JADWAL PELAYANAN', 'label', 26, 140, $theme[2], 8);
            $this->centered($image, $monthName, 'black', $this->fit($monthName, 'black', 104, $this->width - self::PAD * 2), 260, $theme[3]);
            $this->centered($image, "{$team} · {$year}", 'bold', $this->fit("{$team} · {$year}", 'bold', 36, $this->width - self::PAD * 2), 320, $theme[4]);
            $mid = intdiv($this->width, 2);
            imagefilledrectangle($image, $mid - 60, 352, $mid + 60, 358, $this->rgba($image, $theme[2]));

            return 410;
        }

        // Left: label above a stacked month and year.
        imagefilledrectangle($image, self::PAD, 110, self::PAD + 10, 330, $this->rgba($image, $theme[2]));
        $this->text($image, 'JADWAL PELAYANAN · '.$team, 'label', 24, self::PAD + 40, 145, $theme[2], 6);
        $this->text($image, $monthName, 'black', $this->fit($monthName, 'black', 110, $this->width - self::PAD * 2 - 40), self::PAD + 36, 265, $theme[3]);
        $this->text($image, (string) $year, 'bold', 46, self::PAD + 40, 325, $theme[4]);

        return 400;
    }

    /**
     * @param  array<int, string>  $theme
     * @param  array{date: string, title: string, rows: list<array{0: string, 1: string}>}  $block
     */
    private function drawBlock(GdImage $image, array $theme, array $block, int $left, int $y): int
    {
        $height = $this->blockHeight($block) - 26;
        [$fill, $alpha] = explode(':', $theme[5]);
        $this->roundedRect($image, $left, $y, $left + $this->card, $y + $height, 34, $fill, (int) $alpha);

        // Date badge.
        $this->roundedRect($image, $left + 28, $y + 28, $left + 28 + 150, $y + 28 + 62, 31, $theme[2]);
        $this->text($image, $block['date'], 'label', 22, $left + 46, $y + 69, $this->onAccent($theme), 1);
        $this->text($image, $block['title'], 'bold', $this->fit($block['title'], 'bold', 32, $this->card - 245), $left + 205, $y + 72, $theme[3]);

        // Each position: a small label, the names under it.
        $line = $y + 134;
        $x = $left + 205;

        foreach ($block['rows'] as [$position, $names]) {
            $this->text($image, mb_strtoupper($position), 'label', 18, $x, $line, $theme[4], 3);
            $line += 40;

            foreach ($this->wrap($names, 'medium', 27, $this->namesWidth()) as $part) {
                $this->text($image, $part, 'medium', 27, $x, $line, $theme[3]);
                $line += 40;
            }

            $line -= 6;
        }

        return $y + $height + 26;
    }

    /** Largest size up to $size at which the text fits the width. */
    private function fit(string $text, string $font, int $size, int $width): int
    {
        while ($size > 14) {
            $box = imagettfbbox($size, 0, $this->font($font), $text);

            if ($width >= $box[2] - $box[0]) {
                break;
            }

            $size -= 2;
        }

        return $size;
    }

    private function namesWidth(): int
    {
        return $this->card - 205 - 40;
    }

    /**
     * @param  array<int, string>  $theme
     */
    private function onAccent(array $theme): string
    {
        [$r, $g, $b] = $this->hex($theme[2]);

        return ($r * 299 + $g * 587 + $b * 114) / 1000 > 150 ? '#141318' : '#ffffff';
    }

    private function gradient(GdImage $image, string $from, string $to, int $height): void
    {
        [$r1, $g1, $b1] = $this->hex($from);
        [$r2, $g2, $b2] = $this->hex($to);

        for ($y = 0; $y < $height; $y++) {
            $t = $y / max(1, $height - 1);
            $color = imagecolorallocate($image, (int) ($r1 + ($r2 - $r1) * $t), (int) ($g1 + ($g2 - $g1) * $t), (int) ($b1 + ($b2 - $b1) * $t));
            imageline($image, 0, $y, $this->width, $y, $color);
        }
    }

    private function pattern(GdImage $image, string $kind, int $color, int $year, int $height): void
    {
        // The year moves the pattern, so the same month next year differs.
        $shift = ($year * 37) % 120;
        imagesetthickness($image, 2);

        switch ($kind) {
            case 'rays':
                $cx = $this->width - 80 - $shift;
                for ($a = 0; $a < 360; $a += 12) {
                    $rad = deg2rad($a + $shift);
                    imageline($image, $cx, -40, (int) ($cx + cos($rad) * 1600), (int) (-40 + sin($rad) * 1600), $color);
                }
                break;
            case 'rings':
                for ($r = 120; $r < 1800; $r += 90) {
                    imageellipse($image, $this->width - 120 + $shift, 120, $r, $r, $color);
                }
                break;
            case 'waves':
                for ($row = 60 + $shift; $row < $height; $row += 110) {
                    $previous = null;
                    for ($x = 0; $x <= $this->width; $x += 12) {
                        $point = [$x, (int) ($row + sin(($x + $shift * 3) / 80) * 18)];
                        if ($previous) {
                            imageline($image, $previous[0], $previous[1], $point[0], $point[1], $color);
                        }
                        $previous = $point;
                    }
                }
                break;
            case 'dots':
                for ($y = 30 + $shift % 60; $y < $height; $y += 60) {
                    for ($x = 30 + ($y / 60 % 2) * 30; $x < $this->width; $x += 60) {
                        imagefilledellipse($image, (int) $x, (int) $y, 7, 7, $color);
                    }
                }
                break;
            case 'grid':
                for ($x = $shift % 90; $x < $this->width; $x += 90) {
                    imageline($image, $x, 0, $x, $height, $color);
                }
                for ($y = $shift % 90; $y < $height; $y += 90) {
                    imageline($image, 0, $y, $this->width, $y, $color);
                }
                break;
            default: // diagonal
                for ($x = -$height + $shift; $x < $this->width; $x += 46) {
                    imageline($image, $x, 0, $x + $height, $height, $color);
                }
        }

        imagesetthickness($image, 1);
    }

    /**
     * A rounded box. See-through fills are drawn solid on a scratch image
     * and merged once, so the overlapping pieces leave no seams.
     */
    private function roundedRect(GdImage $image, int $x1, int $y1, int $x2, int $y2, int $r, string $hex, int $alpha = 0): void
    {
        $w = $x2 - $x1 + 1;
        $h = $y2 - $y1 + 1;
        $shape = imagecreatetruecolor($w, $h);
        $key = imagecolorallocate($shape, 255, 0, 255);
        imagefill($shape, 0, 0, $key);
        imagecolortransparent($shape, $key);
        [$red, $green, $blue] = $this->hex($hex);
        $color = imagecolorallocate($shape, $red, $green, $blue);

        imagefilledrectangle($shape, $r, 0, $w - 1 - $r, $h - 1, $color);
        imagefilledrectangle($shape, 0, $r, $w - 1, $h - 1 - $r, $color);
        imagefilledellipse($shape, $r, $r, $r * 2, $r * 2, $color);
        imagefilledellipse($shape, $w - 1 - $r, $r, $r * 2, $r * 2, $color);
        imagefilledellipse($shape, $r, $h - 1 - $r, $r * 2, $r * 2, $color);
        imagefilledellipse($shape, $w - 1 - $r, $h - 1 - $r, $r * 2, $r * 2, $color);

        imagecopymerge($image, $shape, $x1, $y1, 0, 0, $w, $h, (int) round((127 - $alpha) / 127 * 100));
    }

    private function text(GdImage $image, string $text, string $font, int $size, int $x, int $y, string $color, int $tracking = 0, int $alpha = 0): void
    {
        $fill = $this->rgba($image, $color, $alpha);

        if ($tracking === 0) {
            imagettftext($image, $size, 0, $x, $y, $fill, $this->font($font), $text);

            return;
        }

        // Wide letter spacing for the small uppercase labels.
        foreach (mb_str_split($text) as $char) {
            $box = imagettftext($image, $size, 0, $x, $y, $fill, $this->font($font), $char);
            $x = $box[2] + $tracking;
        }
    }

    private function centered(GdImage $image, string $text, string $font, int $size, int $y, string $color, int $tracking = 0): void
    {
        $box = imagettfbbox($size, 0, $this->font($font), $text);
        $width = $box[2] - $box[0] + $tracking * max(0, mb_strlen($text) - 1);
        $this->text($image, $text, $font, $size, intdiv($this->width - $width, 2), $y, $color, $tracking);
    }

    /**
     * @return list<string>
     */
    private function wrap(string $text, string $font, int $size, int $width): array
    {
        $lines = [];
        $current = '';

        foreach (preg_split('/\s+/', trim($text)) ?: [] as $word) {
            $try = $current === '' ? $word : "{$current} {$word}";
            $box = imagettfbbox($size, 0, $this->font($font), $try);

            if ($current !== '' && $width < $box[2] - $box[0]) {
                $lines[] = $current;
                $current = $word;
            } else {
                $current = $try;
            }
        }

        $lines[] = $current;

        return $lines;
    }

    private function font(string $name): string
    {
        return __DIR__.'/../Resources/fonts/'.match ($name) {
            'black' => 'Archivo_900Black.ttf',
            'bold' => 'Archivo_700Bold.ttf',
            'label' => 'Montserrat_700Bold.ttf',
            default => 'Archivo_500Medium.ttf',
        };
    }

    private function rgba(GdImage $image, string $hex, int $alpha = 0): int
    {
        [$r, $g, $b] = $this->hex($hex);

        return imagecolorallocatealpha($image, $r, $g, $b, $alpha);
    }

    /**
     * @return array{0: int, 1: int, 2: int}
     */
    private function hex(string $hex): array
    {
        $hex = ltrim($hex, '#');

        return [hexdec(substr($hex, 0, 2)), hexdec(substr($hex, 2, 2)), hexdec(substr($hex, 4, 2))];
    }
}
