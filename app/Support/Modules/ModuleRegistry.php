<?php

namespace App\Support\Modules;

use Illuminate\Contracts\Auth\Access\Authorizable;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Seeder;
use LogicException;

/**
 * Collects every registered module so shared parts of the app (sidebar,
 * seeders, permission sync) can read from modules instead of a shared list.
 */
final class ModuleRegistry
{
    /**
     * @var array<string, ModuleServiceProvider>
     */
    private array $modules = [];

    public function add(ModuleServiceProvider $module): void
    {
        $key = $module->key();
        $existing = $this->modules[$key] ?? null;

        if ($existing !== null && $existing::class !== $module::class) {
            throw new LogicException(sprintf(
                'Module key [%s] is used by both %s and %s.',
                $key,
                $existing::class,
                $module::class,
            ));
        }

        $this->modules[$key] = $module;
    }

    /**
     * @return array<string, ModuleServiceProvider>
     */
    public function all(): array
    {
        return $this->modules;
    }

    /**
     * @return array<string, ModuleServiceProvider>
     */
    public function enabled(): array
    {
        return array_filter($this->modules, fn (ModuleServiceProvider $module) => $module->enabled());
    }

    public function find(string $key): ?ModuleServiceProvider
    {
        return $this->modules[$key] ?? null;
    }

    /**
     * @return list<string>
     */
    public function permissions(): array
    {
        $permissions = [];

        foreach ($this->modules as $module) {
            array_push($permissions, ...$module->permissions());
        }

        $permissions = array_values(array_unique($permissions));
        sort($permissions);

        return $permissions;
    }

    /**
     * Dashboard cards from enabled modules that the given user may see, with
     * their values computed.
     *
     * @return list<array{module: string, key: string, title: string, description: string|null, value: int, href: string, icon: string|null, highlight: bool}>
     */
    public function dashboardCards(?Authenticatable $user, ?string $portal = null): array
    {
        $cards = [];

        foreach ($this->enabled() as $key => $module) {
            foreach ($module->dashboardCards() as $card) {
                $permission = $card['permission'] ?? null;

                if ($permission !== null && ! ($user instanceof Authorizable && $user->can($permission))) {
                    continue;
                }

                if (! $this->inPortal($card['portal'] ?? null, $permission, $portal)) {
                    continue;
                }

                $value = (int) ($card['value'])();

                $cards[] = [
                    'module' => $key,
                    'key' => $card['key'],
                    'title' => $card['title'],
                    'description' => $card['description'] ?? null,
                    'value' => $value,
                    'href' => route($card['route'], $card['query'] ?? [], absolute: false),
                    'icon' => $card['icon'] ?? null,
                    'highlight' => ($card['highlight'] ?? false) && $value > 0,
                    'order' => $card['order'] ?? 100,
                ];
            }
        }

        usort($cards, fn (array $a, array $b) => [$a['order'], $a['title']] <=> [$b['order'], $b['title']]);

        return array_map(function (array $card) {
            unset($card['order']);

            return $card;
        }, $cards);
    }

    /**
     * @return list<class-string<Seeder>>
     */
    public function seeders(): array
    {
        $seeders = [];

        foreach ($this->modules as $module) {
            array_push($seeders, ...$module->seeders());
        }

        return $seeders;
    }

    /**
     * Sitemap entries from every enabled module.
     *
     * @return list<array{loc: string, lastmod?: \DateTimeInterface|null}>
     */
    public function sitemap(): array
    {
        $entries = [];

        foreach ($this->enabled() as $module) {
            foreach ($module->sitemap() as $entry) {
                $entries[] = $entry;
            }
        }

        return $entries;
    }

    /**
     * Sidebar items from enabled modules that the given user may see, in the
     * portal they chose after signing in (see the Teams module):
     *
     * - null: no choice made; every item except those reserved for a portal
     * - "jemaat": only items open to everyone (no permission)
     * - "staf": every item except those reserved for another portal
     * - any other: only the items reserved for that portal ('portal' => ...)
     *
     * @return list<array{module: string, title: string, href: string, icon: string|null, group: string}>
     */
    public function navigation(?Authenticatable $user, ?string $portal = null): array
    {
        $items = [];

        foreach ($this->enabled() as $key => $module) {
            foreach ($module->navigation() as $item) {
                $permission = $item['permission'] ?? null;

                if ($permission !== null && ! ($user instanceof Authorizable && $user->can($permission))) {
                    continue;
                }

                if (! $this->inPortal($item['portal'] ?? null, $permission, $portal)) {
                    continue;
                }

                $items[] = [
                    'module' => $key,
                    'title' => $item['title'],
                    'href' => route($item['route'], absolute: false),
                    'icon' => $item['icon'] ?? null,
                    'group' => $item['group'] ?? 'Menu',
                    'order' => $item['order'] ?? 100,
                    // Items sharing a parent fold under one entry in the sidebar.
                    ...(isset($item['parent']) ? ['parent' => $item['parent']] : []),
                ];
            }
        }

        usort($items, fn (array $a, array $b) => [$a['order'], $a['title']] <=> [$b['order'], $b['title']]);

        return array_map(function (array $item) {
            unset($item['order']);

            return $item;
        }, $items);
    }

    /**
     * Whether a sidebar item or card belongs in the chosen portal; see navigation().
     */
    private function inPortal(?string $itemPortal, ?string $permission, ?string $portal): bool
    {
        return match (true) {
            $itemPortal !== null => $portal === null || $portal === $itemPortal,
            $portal === null, $portal === 'staf' => true,
            $portal === 'jemaat' => $permission === null,
            default => false,
        };
    }
}
