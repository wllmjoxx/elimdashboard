# GGP Elim website

Laravel 13 + Inertia 3 (React 19, TypeScript) + Tailwind 4. Two developers share
this repo; follow CONTRIBUTING.md (Bahasa Indonesia) to avoid merge conflicts.

## Rules

- Every feature is a module in `app/Modules/<Name>` (key = kebab-case name).
  Create one with `php artisan make:module <Name> --title="..." --icon=<LucideIcon>`.
- Keep module code inside its folders: `app/Modules/<Name>/**`,
  `resources/js/pages/<key>/**`, `resources/js/modules/<key>/**`,
  `tests/Modules/<Name>/**`.
- Register routes, migrations, permissions, sidebar items and seeders through
  the module's ServiceProvider. Never add them to shared files
  (`routes/web.php`, `app-sidebar.tsx`, `DatabaseSeeder.php`, `bootstrap/providers.php`).
- Route and permission names start with the module key (`prayer.index`, `prayer.view`).
- Never edit a migration that is already on `main`; add a new one in the
  module's `Database/Migrations`.
- Shared files (`app/Support`, `app/Providers`, `bootstrap`, `config`,
  `resources/js/components`, `resources/js/layouts`, `resources/css`,
  `composer.json`, `package.json`, `.github`) change only in small, separate PRs.
- Public (visitor) pages go in `resources/js/pages/<key>/public/` and get
  `PublicLayout` automatically. Their look follows the church's event
  slides: headings `font-display` (heavy, tight), labels `font-condensed`
  (uppercase, wide tracking), dark bands `bg-ember grain`, capsule buttons
  (`publicButton` from the layout), rounded iOS-style `Panel`s and grey
  filled fields (rules under `[data-public-site]` in `app.css`).
  Brand colors are `flame`, `gold`, `cross`, `sky`, `iris`.
- UI text is in Bahasa Indonesia; code and identifiers are in English.
- Admin pages (behind the sidebar) follow the `admin-ui` skill; UI text
  follows `indonesian-copy` (skills in `.claude/skills/`, written to be
  reused in other projects). Here: tokens under `.admin`/`.admin.dark` in
  `resources/css/app.css` (utilities `panel`, `frost`, `soft-backdrop`);
  components `PageHeader`, `SectionHeader`, `EmptyState`, `FormDialog`,
  `SegmentedTabs`, `StatCard` in `resources/js/components`,
  `ProgressSteps` in `resources/js/modules/schedules/progress.tsx`;
  sidebar sub-menus via `'parent' => 'Title'` in a module's `navigation()`.
- Feedback after an action on admin pages ("Tersimpan.") is
  `->with('status', '...')` in the controller, or `showInIsland()` from
  `resources/js/lib/island.ts`: it shows in the top bar (`Island`), on
  every page, sign-in too. Do not add banners to pages. Before a delete:
  `await ask('Hapus …?')` from `resources/js/lib/ask.ts`, never
  `window.confirm`. In the app: `<Notice tone="error" island>` for a failed
  action.
- After a sizeable feature (routes, permissions, forms, uploads, API,
  personal data) run the `security-check` skill, or ask the user whether
  to. Merging and the zip follow the `release` skill; here the zip is
  `composer package -- "<fitur>"` → `deploy-folder/<YYYYMMDD-HHmm>_<fitur>_<commit>.zip`
  (WIB). Commit it to branch `deploy-file` as `deploy_file/<name>.zip`
  (keep only the newest there); the user runs `composer ambil-zip` on the
  laptop to copy it into local `deploy_file/`, then uploads with
  `deploy/CPANEL.md`. Every deploy runs in a new session ("room baru"):
  open a session on this repo and type `/release` (or "deploy"); it ships
  GitHub `main` as described in the skill.
- Every new feature gets its own branch from `main` (`feat/<short-name>`,
  fixes `fix/<short-name>`); commit there, then merge into `main` per the
  `release` skill. Keep a visible work queue (task list) while working.
- Product requirements: PRD "Website GGP Elim – Semua Tahap" (Tahap 1 is in scope).

## Commands

- Checks (same as CI): `composer ci:check`
- Format: `composer lint` (Pint) and `npm run check:fix`
- Tests: `php artisan test` or `php artisan test tests/Modules/<Name>`
- Build: `npm run build` (tests render pages from the Vite manifest)
