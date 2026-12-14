---
name: security-check
description: Security review and light pentest for GGP Elim after building a sizeable feature (new routes, forms, uploads, API endpoints, roles or permissions, anything touching personal data). Use it before saying such a feature is done; if you skip it, ask the user whether to run it.
---

# Security check after a big feature

The site holds personal data of church members (names, phone numbers,
prayer requests, attendance, KPI notes). Every sizeable feature gets a
security pass before it is called done.

## When

Run this when a change adds or changes any of:

- routes or controllers (web or `/api/v1` for the mobile app)
- who can see or change something (roles, permissions, policies, team
  levels, portals)
- forms, file uploads, imports (Excel), exports (PDF, Excel)
- emails, notifications, signed links, invitations
- personal data shown in Inertia props or API responses

If you finish such a feature without running it, end your reply by asking:
"Fitur ini cukup besar. Mau saya jalankan pentest dan security check
sekarang?" so the user remembers. Small UI or copy changes do not need it.

## Checklist

1. **Access control**: every new route has `auth`/`verified` (or is
   intentionally public), the right permission/policy/team-level check, and
   stays inside the user's church (`church_id` scope). Try it as a user
   without the right: expect 403/404, not data.
2. **IDOR**: route model binding with another team's/church's id must
   fail (`abort_unless($x->team_id === $team->id, 404)` and similar).
3. **Validation**: every input validated server side (types, lengths,
   dates, enums); no `$request->all()` into `create()`/`update()`; models
   use `$fillable`. UI checks are mirrored on the server.
4. **Data exposure**: Inertia props and API JSON only carry what the page
   needs; no emails/phones/notes of people the viewer may not see.
5. **XSS**: no `dangerouslySetInnerHTML` with user text; Blade uses
   `{{ }}`, `{!! !!}` only for trusted HTML.
6. **Uploads/imports**: type and size limits, stored outside `public`
   unless meant to be public, images re-encoded, Excel rows validated.
7. **Rate limits**: mail-sending, login/OTP, uploads and API writes use a
   `throttle:` middleware.
8. **Signed and one-time links**: `signed` middleware, expiry, cannot be
   reused to act for someone else.
9. **CSRF/session**: state changes are POST/PUT/DELETE through Inertia
   (CSRF included); no state change on GET.
10. **Secrets and logs**: no keys in code, `.env` stays out of git, logs
    and audit entries do not store passwords or tokens.
11. **Dependencies**: `composer audit` and `npm audit --omit=dev`.

## How

- Run the `security-review` skill on the branch's changes.
- Read `php artisan route:list --path=<prefix> -v` to see middleware.
- Write feature tests for the access rules you checked (wrong role,
  other team, other church, guest) in `tests/Modules/<Name>/`; they stay
  as regression tests.
- Report findings by severity, fix the real ones, and say plainly what was
  not checked.
