<?php

namespace App\Modules\Presenter\Models;

use App\Modules\Presenter\Enums\Billing;
use App\Modules\Presenter\Enums\PlanKey;
use Illuminate\Database\Eloquent\Model;

/**
 * A package. The team edits price and wording; `bible` really opens the
 * feature in the app, the benefits are only text for the customer.
 *
 * @property int $id
 * @property PlanKey $key
 * @property int|null $monthly_price
 * @property int $free_months
 * @property string $summary
 * @property list<string> $benefits
 * @property bool $bible
 */
class Plan extends Model
{
    protected $table = 'presenter_plans';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'key' => PlanKey::class,
            'monthly_price' => 'integer',
            'free_months' => 'integer',
            'benefits' => 'array',
            'bible' => 'boolean',
        ];
    }

    /**
     * The package, created with its starting text the first time.
     */
    public static function for(PlanKey $key): self
    {
        $church = $key === PlanKey::Church;

        return static::query()->firstOrCreate(['key' => $key->value], [
            'monthly_price' => null,
            'free_months' => 2,
            'summary' => $church
                ? 'Harga khusus gereja, sudah termasuk Alkitab.'
                : 'Untuk sekolah, komunitas, dan acara. Tanpa Alkitab.',
            'benefits' => [
                'Lirik lagu, gambar, dan video',
                'Layar Audience dan Stage',
                'Impor PowerPoint dan ProPresenter',
                'Props, lower third, dan output NDI',
                '1 akun di 1 PC',
            ],
            'bible' => $church,
        ]);
    }

    public function amount(Billing $billing): ?int
    {
        if ($this->monthly_price === null) {
            return null;
        }

        return $this->monthly_price * ($billing === Billing::Yearly ? 12 - $this->free_months : 1);
    }

    /**
     * Everything the customer reads under the price.
     *
     * @return list<string>
     */
    public function features(): array
    {
        return [...($this->bible ? ['Alkitab Terjemahan Baru: cari ayat, langsung tampil'] : []), ...$this->benefits];
    }
}
