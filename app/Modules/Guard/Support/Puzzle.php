<?php

namespace App\Modules\Guard\Support;

use GdImage;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Random\Randomizer;

/**
 * A small puzzle for people, a different kind and a new picture each time:
 *
 * - `slide`: push a piece into the hole it was cut from;
 * - `pair`: tap the two shapes that are the same;
 * - `pictures`: tap every picture of one kind (cars, fruit, ...).
 *
 * Everything is drawn here into one picture. The answer stays in the session
 * on the server and holds for one try and three minutes.
 */
class Puzzle
{
    private const WIDTH = 320;

    private const PIECE = 56;

    /** The picture is drawn this many times larger than it is shown. */
    private const SCALE = 2;

    private const SLIDE_SHAPES = ['jigsaw', 'star', 'heart', 'hexagon', 'cross', 'drop'];

    private const PAIR_SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'cross', 'moon', 'bolt'];

    /**
     * Noto Emoji (Apache 2.0), side by side in one file per kind.
     */
    private const PICTURES = [
        'mobil' => 'mobil', 'kapal' => 'kapal', 'buah' => 'buah', 'bunga' => 'bunga', 'burung' => 'burung',
        'ikan' => 'ikan', 'alat-musik' => 'alat musik', 'bola' => 'bola', 'rumah' => 'rumah', 'sepatu' => 'sepatu',
    ];

    private const KEY = 'guard.puzzle';

    /**
     * @return array<string, mixed> what the browser may know
     */
    public function make(Request $request): array
    {
        $last = $request->session()->get(self::KEY.'.kind');
        $kinds = array_values(array_diff(['slide', 'pair', 'pictures'], [$last]));
        $kind = $kinds[random_int(0, count($kinds) - 1)];
        [$shown, $answer] = match ($kind) {
            'slide' => $this->slide(),
            'pair' => $this->pair(),
            'pictures' => $this->pictures(),
        };
        $id = Str::random(24);
        $request->session()->put(self::KEY, ['id' => $id, 'kind' => $kind, 'answer' => $answer, 'at' => now()->getTimestampMs()]);

        return ['id' => $id, 'kind' => $kind, 'width' => self::WIDTH, ...$shown];
    }

    /**
     * @param  array<int, array<int, int|float|string>>  $points
     */
    public function solves(Request $request, string $id, array $points): bool
    {
        $puzzle = $request->session()->get(self::KEY);
        // One try, whatever comes of it; the kind stays, so another follows.
        $request->session()->put(self::KEY, ['kind' => $puzzle['kind'] ?? null]);

        if (! is_array($puzzle) || ! isset($puzzle['id'], $puzzle['answer']) || ! hash_equals($puzzle['id'], $id)) {
            return false;
        }

        $age = now()->getTimestampMs() - $puzzle['at'];

        // Nobody looks, understands and answers within a second.
        if ($age < 900 || $age > 180_000) {
            return false;
        }

        $points = array_values(array_map(fn (array $point) => array_map(floatval(...), array_values($point)), $points));
        $answer = $puzzle['answer'];

        return match ($puzzle['kind']) {
            'slide' => count($points) === 1 && abs($points[0][0] - $answer) <= 5,
            'pair' => count($points) === 2 && $this->hits($points, $answer),
            'pictures' => $this->cells($points) === $answer,
            default => false,
        };
    }

    /**
     * @param  list<array<int, float>>  $points
     * @param  array<int, array{0: int, 1: int}>  $centres
     */
    private function hits(array $points, array $centres): bool
    {
        $near = fn (array $point, array $centre) => hypot($point[0] - $centre[0], $point[1] - $centre[1]) <= 34;

        return ($near($points[0], $centres[0]) && $near($points[1], $centres[1]))
            || ($near($points[0], $centres[1]) && $near($points[1], $centres[0]));
    }

    /**
     * @param  list<array<int, float>>  $points
     * @return list<int>
     */
    private function cells(array $points): array
    {
        $size = self::WIDTH / 3;
        $cells = array_unique(array_map(
            fn (array $point) => min(2, max(0, (int) floor($point[1] / $size))) * 3 + min(2, max(0, (int) floor($point[0] / $size))),
            $points,
        ));
        sort($cells);

        return $cells;
    }

    /**
     * @return array{0: array<string, mixed>, 1: int}
     */
    private function slide(): array
    {
        $height = 180;
        $image = $this->ground(self::WIDTH, $height, 16);
        $shapes = self::SLIDE_SHAPES;
        $shapes = $this->shuffled($shapes);
        $size = self::PIECE * self::SCALE;
        $x = random_int(96, self::WIDTH - self::PIECE - 8);
        $y = random_int(10, $height - self::PIECE - 10);
        $mask = $this->mask($shapes[0], $size, $shapes[0] === 'hexagon' ? random_int(0, 59) : 0);
        $piece = imagecreatetruecolor($size, $size);
        imagealphablending($piece, false);
        imagesavealpha($piece, true);
        $tone = random_int(-10, 10);

        for ($i = 0; $i < $size; $i++) {
            for ($j = 0; $j < $size; $j++) {
                $cover = $this->cover($mask, $i, $j);
                $color = (int) imagecolorat($image, $x * self::SCALE + $i, $y * self::SCALE + $j);
                // A light rim, so the piece is seen on any ground.
                $rim = $cover > 0.5 && min($this->cover($mask, $i - 3, $j), $this->cover($mask, $i + 3, $j), $this->cover($mask, $i, $j - 3), $this->cover($mask, $i, $j + 3)) < 0.5;
                $channel = fn (int $shift) => $rim ? 255 : max(0, min(255, (($color >> $shift) & 255) + $tone));
                imagesetpixel($piece, $i, $j, (int) round(127 * (1 - $cover)) << 24 | $channel(16) << 16 | $channel(8) << 8 | $channel(0));
            }
        }

        $this->hole($image, $mask, $x, $y, random_int(50, 62) / 100);

        // A second hole of another shape: which one it is takes a look.
        do {
            $otherX = random_int(70, self::WIDTH - self::PIECE - 4);
            $otherY = random_int(6, $height - self::PIECE - 6);
            $tries = ($tries ?? 0) + 1;
        } while (abs($otherX - $x) < self::PIECE + 8 && abs($otherY - $y) < self::PIECE + 8 && $tries < 60);

        if ($tries < 60) {
            $this->hole($image, $this->mask($shapes[1], $size, 0), $otherX, $otherY, random_int(40, 60) / 100);
        }

        return [[
            'title' => 'Geser potongan ke tempatnya',
            'height' => $height,
            'image' => $this->jpeg($image),
            'piece' => ['image' => $this->png($piece), 'size' => self::PIECE, 'top' => $y],
        ], $x];
    }

    /**
     * @return array{0: array<string, mixed>, 1: array<int, array{0: int, 1: int}>}
     */
    private function pair(): array
    {
        $height = 210;
        $image = $this->ground(self::WIDTH, $height, 20);
        $shapes = self::PAIR_SHAPES;
        $shapes = $this->shuffled($shapes);
        $shapes = [...array_slice($shapes, 0, 5), $shapes[0]];
        $order = range(0, 5);
        $order = $this->shuffled($order);
        $centres = [];

        foreach ($order as $cell => $which) {
            $size = random_int(50, 72);
            $x = ($cell % 3) * 106 + 54 + random_int(-14, 14);
            $y = intdiv($cell, 3) * 104 + 53 + random_int(-12, 12);
            $this->stamp($image, $this->mask($shapes[$which], $size * self::SCALE, random_int(0, 359)), $x, $y, $this->color(random_int(0, 359), 0.75, 0.95));

            // The first and the last shape are the same.
            if ($which === 0 || $which === 5) {
                $centres[] = [$x, $y];
            }
        }

        return [['title' => 'Ketuk dua bentuk yang sama', 'height' => $height, 'image' => $this->jpeg($image)], $centres];
    }

    /**
     * @return array{0: array<string, mixed>, 1: list<int>}
     */
    private function pictures(): array
    {
        $kinds = array_keys(self::PICTURES);
        $kinds = $this->shuffled($kinds);
        $wanted = array_shift($kinds);
        $answer = array_slice($this->shuffled(range(0, 8)), 0, random_int(3, 4));
        sort($answer);
        $image = imagecreatetruecolor(self::WIDTH * self::SCALE, self::WIDTH * self::SCALE);
        $cell = self::WIDTH * self::SCALE / 3;
        /** @var array<string, list<int>> $left pictures not used yet, so none comes twice */
        $left = [];

        for ($i = 0; $i < 9; $i++) {
            $kind = in_array($i, $answer, true) ? $wanted : $kinds[random_int(0, count($kinds) - 1)];
            $sheet = imagecreatefrompng(dirname(__DIR__)."/resources/puzzle/{$kind}.png");
            $left[$kind] = ($left[$kind] ?? []) ?: $this->shuffled(range(0, intdiv(imagesx($sheet), 112) - 1));
            $number = array_shift($left[$kind]);
            $ground = $this->ground(108, 108, 5);
            $one = imagecreatetruecolor(112, 112);
            imagealphablending($one, false);
            imagefill($one, 0, 0, 127 << 24);
            imagecopy($one, $sheet, 0, 0, $number * 112, 0, 112, 112);

            if (random_int(0, 1) === 1) {
                imageflip($one, IMG_FLIP_HORIZONTAL);
            }

            $turned = imagerotate($one, random_int(-22, 22), 127 << 24);
            imagealphablending($ground, true);
            $size = random_int(140, 176);
            $at = fn () => (int) ((216 - $size) / 2) + random_int(-14, 14);
            imagecopyresampled($ground, $turned, $at(), $at(), 0, 0, $size, $size, imagesx($turned), imagesy($turned));
            imagecopyresampled($image, $ground, (int) round(($i % 3) * $cell), (int) round(intdiv($i, 3) * $cell), 0, 0, (int) ceil($cell), (int) ceil($cell), 216, 216);
        }

        $this->dust($image, 500);

        return [[
            'title' => 'Pilih semua gambar '.self::PICTURES[$wanted],
            'height' => self::WIDTH,
            'image' => $this->jpeg($image),
        ], $answer];
    }

    /**
     * Shuffled with secure random numbers: the order cannot be worked out
     * from earlier puzzles.
     *
     * @template T
     *
     * @param  list<T>  $list
     * @return list<T>
     */
    private function shuffled(array $list): array
    {
        return array_values((new Randomizer)->shuffleArray($list));
    }

    /** Soft colours with bubbles and lines, never the same twice. */
    private function ground(int $width, int $height, int $bubbles): GdImage
    {
        [$w, $h] = [$width * self::SCALE, $height * self::SCALE];
        $image = imagecreatetruecolor($w, $h);
        $hue = random_int(0, 359);
        $from = $this->color($hue, 0.45, 0.72);
        $to = $this->color($hue + random_int(40, 110), 0.5, 0.88);

        for ($y = 0; $y < $h; $y++) {
            $part = $y / $h;
            $mix = fn (int $i) => (int) round($from[$i] + ($to[$i] - $from[$i]) * $part);
            imageline($image, 0, $y, $w, $y, $mix(0) << 16 | $mix(1) << 8 | $mix(2));
        }

        for ($i = 0; $i < $bubbles; $i++) {
            [$r, $g, $b] = $this->color($hue + random_int(-60, 160), random_int(30, 80) / 100, random_int(60, 100) / 100);
            $size = random_int(24, 120) * self::SCALE;
            imagefilledellipse($image, random_int(0, $w), random_int(0, $h), $size, $size, random_int(70, 105) << 24 | $r << 16 | $g << 8 | $b);
        }

        $this->dust($image, intdiv($w * $h, 180));

        return $image;
    }

    private function dust(GdImage $image, int $dots): void
    {
        [$w, $h] = [imagesx($image) - 1, imagesy($image) - 1];

        for ($i = 0; $i < $dots; $i++) {
            [$x, $y] = [random_int(0, $w), random_int(0, $h)];
            imageline($image, $x, $y, $x + random_int(0, 2), $y, random_int(75, 110) << 24 | (random_int(0, 1) === 1 ? 0xFFFFFF : 0));
        }
    }

    private function hole(GdImage $image, GdImage $mask, int $x, int $y, float $dark): void
    {
        $size = imagesx($mask);

        for ($i = 0; $i < $size; $i++) {
            for ($j = 0; $j < $size; $j++) {
                $cover = $this->cover($mask, $i, $j);

                if ($cover > 0) {
                    $part = 1 - $cover * $dark;
                    $color = (int) imagecolorat($image, $x * self::SCALE + $i, $y * self::SCALE + $j);
                    $channel = fn (int $shift) => (int) ((($color >> $shift) & 255) * $part);
                    imagesetpixel($image, $x * self::SCALE + $i, $y * self::SCALE + $j, $channel(16) << 16 | $channel(8) << 8 | $channel(0));
                }
            }
        }
    }

    /**
     * @param  array{0: int, 1: int, 2: int}  $color
     */
    private function stamp(GdImage $image, GdImage $mask, int $x, int $y, array $color): void
    {
        $size = imagesx($mask);
        [$left, $top] = [$x * self::SCALE - intdiv($size, 2), $y * self::SCALE - intdiv($size, 2)];

        foreach ([[6, 0x000000, 0.28], [0, null, 1.0]] as [$shift, $tone, $strength]) {
            for ($i = 0; $i < $size; $i++) {
                for ($j = 0; $j < $size; $j++) {
                    $cover = $this->cover($mask, $i, $j) * $strength;
                    [$px, $py] = [$left + $i, $top + $j + $shift];

                    if ($cover > 0 && $px >= 0 && $py >= 0 && $px < imagesx($image) && $py < imagesy($image)) {
                        // Lighter at the top, so it looks round.
                        $lift = $tone === null ? 1.12 - 0.3 * $j / $size : 0;
                        $to = array_map(fn (int $one) => min(255, (int) ($one * $lift)), $color);
                        $alpha = (int) round(127 * (1 - $cover));
                        imagesetpixel($image, $px, $py, $alpha << 24 | $to[0] << 16 | $to[1] << 8 | $to[2]);
                    }
                }
            }
        }
    }

    /** A white shape on black with soft edges; how white is how covered. */
    private function mask(string $shape, int $size, int $turn): GdImage
    {
        $large = $size * 3;
        $image = imagecreatetruecolor($large, $large);
        $points = $this->outline($shape);
        $reach = max(array_map(fn (array $point) => hypot($point[0], $point[1]), $points));
        // Only a turned shape needs the room for its corners.
        $reach = $turn === 0 ? max(array_map(fn (array $point) => max(abs($point[0]), abs($point[1])), $points)) : $reach;
        [$sin, $cos] = [sin(deg2rad($turn)), cos(deg2rad($turn))];
        $flat = [];

        foreach ($points as [$x, $y]) {
            $flat[] = (int) round($large / 2 + ($x * $cos - $y * $sin) / $reach * $large * 0.48);
            $flat[] = (int) round($large / 2 + ($x * $sin + $y * $cos) / $reach * $large * 0.48);
        }

        imagefilledpolygon($image, $flat, 0xFFFFFF);
        $mask = imagecreatetruecolor($size, $size);
        imagecopyresampled($mask, $image, 0, 0, 0, 0, $size, $size, $large, $large);

        return $mask;
    }

    private function cover(GdImage $mask, int $x, int $y): float
    {
        return $x < 0 || $y < 0 || $x >= imagesx($mask) || $y >= imagesy($mask) ? 0 : (((int) imagecolorat($mask, $x, $y)) & 255) / 255;
    }

    /**
     * @return list<array{0: float, 1: float}>
     */
    private function outline(string $shape): array
    {
        $arc = fn (float $cx, float $cy, float $r, float $from, float $to, int $steps = 24) => array_map(
            fn (int $i) => [$cx + $r * cos(deg2rad($from + ($to - $from) * $i / $steps)), $cy + $r * sin(deg2rad($from + ($to - $from) * $i / $steps))],
            range(0, $steps),
        );
        $corners = fn (int $count, float $first) => array_map(
            fn (int $i) => [cos(deg2rad($first + 360 / $count * $i)), sin(deg2rad($first + 360 / $count * $i))],
            range(0, $count - 1),
        );

        return match ($shape) {
            'circle' => $arc(0, 0, 1, 0, 360, 60),
            'square' => [[-1, -1], [1, -1], [1, 1], [-1, 1]],
            'triangle' => $corners(3, -90),
            'hexagon' => $corners(6, 0),
            'star' => array_map(fn (int $i) => [($i % 2 ? 0.44 : 1) * cos(deg2rad(-90 + 36 * $i)), ($i % 2 ? 0.44 : 1) * sin(deg2rad(-90 + 36 * $i))], range(0, 9)),
            'cross' => [[-0.34, -1], [0.34, -1], [0.34, -0.34], [1, -0.34], [1, 0.34], [0.34, 0.34], [0.34, 1], [-0.34, 1], [-0.34, 0.34], [-1, 0.34], [-1, -0.34], [-0.34, -0.34]],
            'heart' => array_map(function (int $i): array {
                $t = 2 * M_PI * $i / 60;

                return [16 * sin($t) ** 3 / 17, -(13 * cos($t) - 5 * cos(2 * $t) - 2 * cos(3 * $t) - cos(4 * $t)) / 17];
            }, range(0, 59)),
            'moon' => [...$arc(0, 0, 1, 50, 310, 40), ...array_reverse($arc(0.52, 0, 0.78, 78, 282, 40))],
            'bolt' => [[0.2, -1], [-0.6, 0.15], [-0.08, 0.15], [-0.25, 1], [0.6, -0.25], [0.08, -0.25]],
            'drop' => [[0, -1], ...$arc(0, 0.32, 0.68, -28, 208, 40)],
            default => [
                // A square with a knob on top and right, and a bay below.
                [-0.8, -0.6], [-0.3, -0.6], ...$arc(-0.1, -0.76, 0.24, 140, 400), [0.1, -0.6], [0.6, -0.6],
                [0.6, -0.1], ...$arc(0.76, 0.1, 0.24, -130, 130), [0.6, 0.3], [0.6, 0.8],
                [0.1, 0.8], ...array_reverse($arc(-0.1, 0.66, 0.22, -220, 40)), [-0.3, 0.8], [-0.8, 0.8],
            ],
        };
    }

    /**
     * @return array{0: int, 1: int, 2: int}
     */
    private function color(int $hue, float $saturation, float $value): array
    {
        $part = fmod((($hue % 360) + 360) % 360 / 60, 6);
        $chroma = $value * $saturation;
        $middle = $chroma * (1 - abs(fmod($part, 2) - 1));
        [$r, $g, $b] = match ((int) $part) {
            0 => [$chroma, $middle, 0], 1 => [$middle, $chroma, 0], 2 => [0, $chroma, $middle],
            3 => [0, $middle, $chroma], 4 => [$middle, 0, $chroma], default => [$chroma, 0, $middle],
        };
        $up = fn (float $one) => (int) round(($one + $value - $chroma) * 255);

        return [$up($r), $up($g), $up($b)];
    }

    private function jpeg(GdImage $image): string
    {
        ob_start();
        imagejpeg($image, null, 82);

        return 'data:image/jpeg;base64,'.base64_encode((string) ob_get_clean());
    }

    private function png(GdImage $image): string
    {
        ob_start();
        imagepng($image);

        return 'data:image/png;base64,'.base64_encode((string) ob_get_clean());
    }
}
