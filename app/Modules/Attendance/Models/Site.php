<?php

namespace App\Modules\Attendance\Models;

use App\Modules\Core\Models\Concerns\BelongsToChurch;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int|null $church_id
 * @property string $name
 * @property float $latitude
 * @property float $longitude
 * @property int $radius_m
 * @property int $max_accuracy_m
 * @property list<string>|null $wifi_ips
 */
class Site extends Model
{
    use BelongsToChurch;

    protected $table = 'attendance_sites';

    protected $fillable = ['name', 'latitude', 'longitude', 'radius_m', 'max_accuracy_m', 'wifi_ips'];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'radius_m' => 'integer',
            'max_accuracy_m' => 'integer',
            'wifi_ips' => 'array',
        ];
    }

    /**
     * Meters between this site and a point (haversine).
     */
    public function distanceTo(float $latitude, float $longitude): int
    {
        $earth = 6371000;
        $dLat = deg2rad($latitude - $this->latitude);
        $dLng = deg2rad($longitude - $this->longitude);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($this->latitude)) * cos(deg2rad($latitude)) * sin($dLng / 2) ** 2;

        return (int) round($earth * 2 * atan2(sqrt($a), sqrt(1 - $a)));
    }
}
