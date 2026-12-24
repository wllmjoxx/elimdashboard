<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Add, edit and remove branches (Superadmin, core.churches.manage). The
 * default branch keeps its slug and stays active: visitors and users
 * without a branch belong to it.
 */
class ChurchController extends Controller
{
    public const TIMEZONES = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];

    public function store(Request $request): RedirectResponse
    {
        $church = Church::query()->create($this->validated($request));

        AuditLog::record('core.church.created', $church);

        return back()->with('status', "Cabang {$church->name} ditambahkan.");
    }

    public function update(Request $request, Church $church): RedirectResponse
    {
        $data = $this->validated($request, $church);

        if ($this->isDefault($church)) {
            if ($data['slug'] !== $church->slug) {
                throw ValidationException::withMessages(['slug' => 'Kode cabang utama tidak bisa diubah.']);
            }

            if (! $data['is_active']) {
                throw ValidationException::withMessages(['is_active' => 'Cabang utama harus tetap aktif.']);
            }
        }

        $church->update($data);

        AuditLog::record('core.church.updated', $church);

        return back()->with('status', "Cabang {$church->name} disimpan.");
    }

    public function destroy(Church $church): RedirectResponse
    {
        if ($this->isDefault($church)) {
            return back()->with('status', 'Cabang utama tidak bisa dihapus.');
        }

        if ($this->hasData($church)) {
            return back()->with('status', "Cabang {$church->name} masih punya akun atau konten. Nonaktifkan saja, atau pindahkan dulu isinya.");
        }

        AuditLog::record('core.church.deleted', $church, ['name' => $church->name, 'slug' => $church->slug]);
        $church->delete();

        return back()->with('status', "Cabang {$church->name} dihapus.");
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, ?Church $church = null): array
    {
        $request->merge([
            'slug' => Str::slug((string) ($request->input('slug') ?: $request->input('name'))),
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'max:60', 'alpha_dash', Rule::unique('churches', 'slug')->ignore($church?->id)],
            'address' => ['nullable', 'string', 'max:255'],
            'whatsapp' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'timezone' => ['required', Rule::in(self::TIMEZONES)],
            'is_active' => ['boolean'],
        ], [], [
            'name' => 'nama cabang',
            'slug' => 'kode cabang',
            'address' => 'alamat',
            'whatsapp' => 'WhatsApp',
            'phone' => 'telepon',
            'timezone' => 'zona waktu',
        ]);

        $contact = array_filter([
            ...($church?->contact ?? []),
            'whatsapp' => $data['whatsapp'] ?? null,
            'phone' => $data['phone'] ?? null,
            'email' => $data['email'] ?? null,
        ], fn ($value) => filled($value));

        return [
            'name' => $data['name'],
            'slug' => $data['slug'],
            'address' => $data['address'] ?? null,
            'contact' => $contact ?: null,
            'timezone' => $data['timezone'],
            'is_active' => (bool) ($data['is_active'] ?? true),
        ];
    }

    private function isDefault(Church $church): bool
    {
        return $church->slug === config('modules.core.default_church');
    }

    /**
     * Whether any account or content still points at the branch. Deleting
     * it would remove that content too (cascade), so it is refused.
     */
    private function hasData(Church $church): bool
    {
        if ($church->users()->exists()) {
            return true;
        }

        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            if ($table === 'audit_logs' || ! Schema::hasColumn($table, 'church_id')) {
                continue;
            }

            if (DB::table($table)->where('church_id', $church->id)->exists()) {
                return true;
            }
        }

        return false;
    }
}
