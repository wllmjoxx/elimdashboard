---
name: admin-ui
description: Design and UX rules for the GGP Elim admin app (every page behind the sidebar, resources/js/pages/** except */public/** and */auth/**). Use it whenever you build or change an admin page, dialog, form, list, menu item or admin copy.
---

# Admin UI rules (GGP Elim)

The admin app must look hand-made and calm, not like a generated template.
Public pages (`*/public/*`, PublicLayout) follow their own style and are out
of scope here.

## Look

- **Monochrome only.** Ink, paper and greys. No brand colors, gradients,
  purple, orange, green "success" or amber "warning" tints in admin pages.
  Red is allowed only for errors and destructive buttons.
- Same structure in light and dark: light = grey canvas `#f4f5f7`, white
  cards, ink buttons; dark = near-black canvas, charcoal cards, paper
  buttons. Never hard-code a color that only works in one theme; use the
  tokens (`bg-card`, `bg-muted`, `text-muted-foreground`, `bg-primary`,
  `text-primary-foreground`, `border-border`).
- Tokens live under `.admin` / `.admin.dark` in `resources/css/app.css`
  (AppLayout adds `admin` to `<html>`). Change colors there, not in pages.
- One typeface: Ubuntu. Do not use `font-display`, `font-condensed`, wide
  letter-spacing or uppercase labels for content (uppercase only for small
  sidebar group labels).
- Surfaces: `panel` utility (white/charcoal card, soft shadow, 10px
  radius). Frosted `frost` + `soft-backdrop` only for Pengaturan.
- Buttons: `Button` default = solid ink/paper, `outline` = flat with thin
  border, `ghost` for icon actions. Rounded `md`, height 40px.
- Inputs: flat, thin border, rounded `md`, height 40px.

## Page structure

- Start every page with `PageHeader` (`@/components/page-header`): icon
  badge, title, at most one short description line, actions on the right.
  The main action (Tambah …) is the solid button; others are `outline` or
  live in a `…` `DropdownMenu`.
- **One job per page.** Do not stack unrelated blocks (settings + list,
  two lists, list + history). Split them into tabs (`SegmentedTabs`),
  separate pages, or a sidebar sub-menu (`navigation()` item with
  `'parent' => '…'`).
- Lists go top to bottom (`flex flex-col gap-3`), not side-by-side cards,
  unless they are pictures (albums) or short summary tiles.
- Empty list → `EmptyState` with icon, short title and the add button.
- Forms never sit open on a list page. Add/edit opens `FormDialog`
  (Batal/Simpan footer) and closes on success; big forms (map pins, long
  content) get their own page with Kembali/Simpan in the header.
- Edit things where they live: e.g. people per position is edited inside
  the service's own edit dialog, not in a separate settings tab.
- Status of a request (izin, tukar, persetujuan jadwal) is shown with
  `ProgressSteps` (`@/modules/schedules/progress`): who it waits for, then
  the outcome (Disetujui / Ditolak / Dibatalkan).
- Numbers: `StatCard` (plain card, big number).

## Behaviour

- Check rules before the user submits: disable Simpan until the form is
  valid, and show what will happen (e.g. the izin dialog lists the services
  in the chosen dates and refuses dates without a service). Mirror every
  check on the server.
- Required fields (alasan, nama, …) are required both in the UI and in
  validation.
- Keep routes, props and permissions stable; backend tests rely on them.

## Copy (Bahasa Indonesia)

- Short, plain, natural. One line per description at most; drop it when
  the title says enough.
- Write like a person in the church office would say it: "Belum ada
  izin", "Menunggu persetujuan", "Disetujui", "Pilih petugas", "Jadwal
  ditukar". Avoid stiff or invented phrases ("Bebas tugas"), marketing
  tone, exclamation marks, emoji and "Anda akan …" explanations.
- Buttons are verbs: Tambah, Simpan, Batalkan, Kirim, Setujui, Tolak.
- Code and identifiers stay in English.

## Before you finish

Build (`npm run build`), then take Playwright screenshots of the changed
pages in light and dark mode and check: no color outside the palette, no
stacked blocks, no form left open on a list page, copy reads naturally.
