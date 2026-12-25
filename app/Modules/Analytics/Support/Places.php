<?php

namespace App\Modules\Analytics\Support;

/**
 * The town nearest to a position someone agreed to share. Looked up in a
 * list on this server, so the position goes to nobody else, and only the
 * town's name is kept.
 */
class Places
{
    /** Further than this from every known town: not in Indonesia. */
    private const REACH_KM = 60;

    /**
     * @return array{country: string, region: string|null, city: string}|null
     */
    public static function nearest(float $latitude, float $longitude): ?array
    {
        $best = null;
        $least = self::REACH_KM ** 2;
        // Good enough for short distances: a degree is 111 km, narrower
        // east to west away from the equator.
        $narrow = cos(deg2rad($latitude));

        foreach (require __DIR__.'/data/places-id.php' as $place) {
            $distance = (($place[0] - $latitude) * 111) ** 2 + (($place[1] - $longitude) * 111 * $narrow) ** 2;

            if ($distance < $least) {
                $least = $distance;
                $best = $place;
            }
        }

        return $best === null ? null : ['country' => 'ID', 'region' => $best[3] ?: null, 'city' => $best[2]];
    }
}
