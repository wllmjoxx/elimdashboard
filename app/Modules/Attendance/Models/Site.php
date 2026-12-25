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
 * @property list<string>|null $wifi_macs
 */
class Site extends Model
{
    use BelongsToChurch;

    protected $table = 'attendance_sites';

    protected $fillable = ['name', 'latitude', 'longitude', 'radius_m', 'max_accuracy_m', 'wifi_ips', 'wifi_macs'];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'radius_m' => 'integer',
            'max_accuracy_m' => 'integer',
            'wifi_ips' => 'array',
            'wifi_macs' => 'array',
        ];
    }

    /**
     * "A4-2B-B0-..." as "a4:2b:b0:...", or null when it is no router's
     * address (phones report 02:00:00:00:00:00 when they may not say).
     */
    public static function mac(?string $value): ?string
    {
        $mac = strtolower(str_replace('-', ':', trim((string) $value)));

        return preg_match('/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/', $mac) === 1
            && ! in_array($mac, ['02:00:00:00:00:00', '00:00:00:00:00:00', 'ff:ff:ff:ff:ff:ff'], true) ? $mac : null;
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
