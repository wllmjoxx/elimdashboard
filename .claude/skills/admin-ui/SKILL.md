---
name: admin-ui
description: Design and UX rules for admin panels and dashboards (pages behind a login and sidebar). Use whenever you build or change an admin page, dialog, form, list, menu item or its copy, in any project.
---

# Admin UI rules

An admin panel must look hand-made and calm, not like a generated
template (no stock shadcn look, no purple gradients, no emoji, no
marketing hero banners). Public/visitor pages are out of scope.

## Look

- **Monochrome.** Ink, paper and greys only. No brand colors, gradients,
  purple, orange, or green/amber/blue status tints. Red only for errors
  and destructive buttons.
- **Same structure in both themes.** Light: grey canvas (`#f4f5f7`), white
  cards, ink buttons. Dark: near-black canvas (`#101214`), charcoal cards
  (`#181b1e`), paper buttons. Never hard-code a color that only works in
  one theme; use design tokens (background, card, muted, primary, border).
- **One typeface** (a plain humanist sans such as Ubuntu). No display/condensed faces, no wide
  letter-spacing; uppercase only for tiny sidebar group labels.
- **Surfaces:** flat cards, 10px radius, very soft shadow, no visible
  border in light mode. Frosted glass (translucent + 24px blur on a soft
  grey backdrop) only for account settings.
- **Buttons:** solid ink/paper for the main action, flat outlined for the
  rest, ghost for icon actions; 40px high, medium radius.
- **Inputs:** flat, thin border, 40px high.
- **Sidebar:** flush, white/charcoal, icon + label rows 44px high, active
  row tinted grey. Related pages fold under a collapsible parent with
  sub-items (e.g. "Izin & Tukar" → Izin, Tukar jadwal) instead of tabs
  on one page. Top bar: page
  path (breadcrumb), clock, theme toggle, profile menu with avatar.
- **Dropdowns:** no border, large soft shadow, 8px radius, roomy items.

## Page structure

- Every page starts with a page header: icon badge, title, actions on the
  right. Page and section titles are plain nouns for what is there
  ("Detail pengguna"), with no sentence under them that explains the page
  or how a number is counted. One solid main action; other
  actions outlined or inside a `…` menu.
- **One job per page.** Never stack unrelated blocks (settings + list,
  list + history, two tables). Split into tabs, separate pages, or a
  sidebar sub-menu.
- **Lists go top to bottom**, one item per row. Side-by-side cards only
  for pictures (albums) or short number tiles.
- **Empty list** → empty state with icon, short title and the add button.
  If something must exist first, offer the ways to create it as choices
  (e.g. "From template / Manual / Import Excel").
- **Forms are never open on a list page.** Add/edit opens a modal with
  Batal/Simpan and closes on success. Big forms (map pins, long text) get
  their own page with Kembali/Simpan in the header.
- **Edit things where they live.** A detail of one item (e.g. how many
  people each role needs at one event) is edited in that item's own
  dialog, not in a separate "settings" tab.
- **Approval and request status** shows as a step progress bar: what
  happened, who it waits for, the outcome (see wording below).
- **Numbers:** plain cards with a big number, no colored tiles.

## Behaviour

- Check the rules before submit and show the result in the form: disable
  Simpan until valid, preview what will happen (e.g. a leave form lists
  the shifts inside the chosen dates and refuses dates without any).
  Every client check is repeated on the server.
- Required fields are required in the UI and in validation.
- Keep existing routes, props and permissions stable; tests rely on them.

## Copy

Follow the `indonesian-copy` skill. Progress wording that reads naturally:

- Request needing approval: Diajukan → Menunggu persetujuan (who) →
  Disetujui; once decided: Diajukan → Diperiksa (name) → Disetujui /
  Ditolak; cancelled: Diajukan → Dibatalkan.
- Request to a colleague: Diminta → Menunggu jawaban (name) → done step
  named after the result (e.g. "Jadwal ditukar"); or Ditolak / Dibatalkan.
- Multi-step approval: one step per approver, then the result (e.g.
  Disusun → Ketua → Koordinator → Terbit).

## Before you finish

Build, take screenshots (Playwright) of the changed pages in light and
dark, and check: only palette colors, nothing stacked, no form open on a
list page, copy reads naturally. Look at every admin page when the change
touches shared tokens or components.

## Applying it to a project

Put the color tokens in one place (e.g. CSS variables under an `admin`
class that the app layout adds to `<html>`, so portalled dialogs get them
too) and build the shared pieces once: page header, section header, empty
state, form dialog, segmented tabs, stat card, progress steps. Pages use
only those pieces and tokens. Note where they live in the project's
CLAUDE.md.
