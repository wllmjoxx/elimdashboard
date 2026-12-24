---
name: release
description: Ship finished work - run the checks, merge the branch into main (directly, without waiting for review, when the user asks), make local main equal to GitHub, then build the upload/deploy zip. Use when the user says merge ke main, rilis, deploy, or buat zip. Works for any git project.
---

# Release: merge to main and build the zip

Only when the user asks in this conversation ("merge ke main", "rilis",
"buat zip"). Merging without review is the user's decision; do it when
asked and mention it in the report.

## Deploy in a fresh session

Some teams start a new Claude session for every deploy ("buat room baru
setiap mau deploy"). Such a session has no work branch of its own, so:

1. Start from GitHub: `git fetch origin main && git checkout main &&
   git reset --hard origin/main`. Say which commit is being shipped
   (`git log -1 --oneline`) and what changed since the last zip
   (`git log --oneline <last-release-tag>..HEAD` when tags exist).
2. Skip the merge steps; run the checks (step 1 below) on main.
3. Build the zip (step 4), send it, and tag the commit
   (`git tag release-YYYYMMDD-HHMM && git push origin --tags`) so the next
   deploy session can list what is new.
4. Give the upload steps from the project's deploy guide, including any
   commands to run on the host after upload (migrations, cache clear).

## Branches

When the project asks for it (see its CLAUDE.md), start each new feature on
a fresh branch from up-to-date `main` (`feat/<short-name>`), and merge that
branch here when it is done.

## Steps

1. **Checks pass on the branch**: the same commands as CI (formatter,
   linter, type check, tests, production build). The project's CLAUDE.md
   lists them. For a sizeable feature run the `security-check` skill first
   (or ask the user).
2. **Merge into main.**
   ```bash
   git fetch origin main
   git checkout main
   git reset --hard origin/main      # local main = GitHub main
   git merge --no-edit <branch>      # fast-forward when possible
   git push origin main
   ```
   On conflicts: stop, show them, ask. Never force-push main.
3. **Local = GitHub.** `git fetch origin`, then confirm `main` and
   `origin/main` point to the same commit and the working tree is clean.
   Move the work branch to that commit too and push it.
4. **Build the zip** from the merged main:
   - Use the project's own package/deploy script when there is one (the
     project's CLAUDE.md names it).
   - Otherwise: `git archive --format=zip -o release-<commit>.zip HEAD`,
     plus the built assets and dependencies the host needs.
   - Never put `.env`, secrets, tests or `.git` in the zip.
5. **Report**: merged commit, local and GitHub main match, zip path and
   size, anything skipped. Send the zip to the user when the session can
   send files.
