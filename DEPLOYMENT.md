# Deployment pipeline

PR → Vercel **preview**, merge → Vercel **production**. Everything runs in
GitHub Actions using the Vercel CLI (no Vercel Git integration needed).

## Flow

```
feature branch ──PR──► development ──merge──► production
                        │
                        ├── CI: lint + typecheck + build            (.github/workflows/ci.yml)
                        └── Deploy preview + PR comment             (.github/workflows/deploy-preview.yml)
                                                                    │
                                                  push to development ▼
                                              Deploy production     (.github/workflows/deploy-production.yml)
```

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `CI` | PR targeting `development` | `npm run lint`, `npm run typecheck`, `npm run build` |
| `Deploy preview (Vercel)` | PR opened / updated / reopened against `development` | `vercel pull` → `vercel build` → `vercel deploy --prebuilt`, then comments the preview URL on the PR |
| `Deploy production (Vercel)` | push to `development` (i.e. a merged PR) or manual `workflow_dispatch` | builds and runs `vercel deploy --prebuilt --prod` |

Every run writes the deployed URL into the workflow **Summary** tab.

## One-time setup

### 1. Create the `development` branch

The branch does not exist in the repo yet. Create it from `main` **after** this
pipeline PR is merged (so it already contains the workflow files):

```bash
git checkout main
git pull origin main
git branch development
git push origin development
```

Or in the GitHub UI: **Branches → New branch**, name `development`, source `main`.

### 2. Create / link the Vercel project

```bash
npm i -g vercel        # or use npx
vercel login
vercel link            # creates .vercel/project.json (git-ignored)
cat .vercel/project.json
```

`projectId` and `orgId` from that file are the two values needed below.
If you prefer no local link: **Vercel Dashboard → Project → Settings → General**
shows the Project ID, and the team ID is in the team settings.

### 3. Add the repository secrets (GitHub Actions)

The workflows need three secrets. They are **write-only** — GitHub never shows
the value again, only the name, so keep your own copy somewhere safe.

**Vercel Dashboard → Account Settings → Tokens → Create Token** (scope: the team
that owns the project), then either:

**Option A — GitHub web UI**

`https://github.com/<owner>/<repo>/settings/secrets/actions`
→ **New repository secret** → add each one:

| Secret name | Value comes from |
| --- | --- |
| `VERCEL_TOKEN` | the token you just created in Vercel |
| `VERCEL_ORG_ID` | `orgId` in `.vercel/project.json` (or Vercel team settings → Team ID) |
| `VERCEL_PROJECT_ID` | `projectId` in `.vercel/project.json` (or Project → Settings → General) |

**Option B — `gh` CLI** (prompts for the value so it never lands in your shell history):

```bash
gh secret set VERCEL_TOKEN          # paste the token, press Enter
gh secret set VERCEL_ORG_ID
gh secret set VERCEL_PROJECT_ID
```

Or non-interactive, from a local file (works in scripts/CI):

```bash
gh secret set VERCEL_TOKEN --body "$(cat ~/.vercel-token)"
gh secret list                      # prints names + updated dates only
```

The workflows fail fast with a clear `::error::` message if any of the three is
missing, so a misconfigured repo shows the reason instead of a confusing CLI prompt.

**Don't confuse the two secret stores:**

| Where | Holds | Used by |
| --- | --- | --- |
| **GitHub → Settings → Secrets → Actions** | `VERCEL_*` (deploy credentials) | the GitHub Actions workflows |
| **Vercel → Project → Settings → Environment Variables** | `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_ADMIN_*`, `NEXT_PUBLIC_APP_NAME` | the app itself at build & runtime |
| **`.env.local`** (git-ignored) | the same app variables | local `npm run dev` |

The Firebase values are **not** GitHub secrets — the Vercel build pulls them from
the Vercel project (`vercel pull` in the workflow). Add them once per environment
(Production + Preview) in the Vercel dashboard, or from the CLI:

```bash
vercel env add NEXT_PUBLIC_FIREBASE_API_KEY production
vercel env add NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN production
vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID production
vercel env add NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET production
vercel env add NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID production
vercel env add NEXT_PUBLIC_FIREBASE_APP_ID production
vercel env add FIREBASE_ADMIN_PROJECT_ID production
vercel env add FIREBASE_ADMIN_CLIENT_EMAIL production
vercel env add FIREBASE_ADMIN_PRIVATE_KEY production   # one line, keep the \n escapes
```

Repeat with `preview` instead of `production` if previews should sign in too.

### Does `.env.local` work on Vercel?

**No.** `.env.local` is git-ignored, so it never leaves your machine. Vercel only
reads the variables stored in the project itself:

| | Local (`npm run dev`) | Vercel |
| --- | --- | --- |
| Where values live | `.env.local` | Project → Settings → **Environment Variables** |
| Who loads them | Next.js dev server | Vercel, per environment (Production / Preview / Development) |
| Are they in git | never | never |

Two more details that trip people up:

- `NEXT_PUBLIC_*` values are **inlined at build time**, so they must exist in the
  environment *before* the build. Editing them later does nothing until you
  **redeploy** (Vercel → Deployments → ⋯ → Redeploy, or push a commit).
- `FIREBASE_ADMIN_*` are read at runtime by the API routes, but Vercel still
  needs a redeploy before new values take effect in existing deployments.

In this repo the deploy workflows run `vercel pull --environment=production`
(which downloads the Vercel env) and then `vercel build`, so **the Firebase
values come from the Vercel project, not from GitHub secrets**.

```bash
# add them (repeat for preview if you want previews to sign in)
vercel env add NEXT_PUBLIC_FIREBASE_API_KEY production        # paste when prompted
vercel env add FIREBASE_ADMIN_PRIVATE_KEY production          # one line, keep the \n escapes

# or sync the other way — pull the Vercel values into .env.local
vercel env pull .env.local
```

**Push them all at once** instead of pasting one by one:

```bash
npm run env:push -- .env.local production --dry-run   # preview what goes where
npm run env:push -- .env.local production             # push (adds/overwrites)
npm run env:push -- .env.local all                    # production + preview + development
```

It refuses to run until the folder is linked (`.vercel/project.json`) and you are
logged in, so you get a clear "run `npx vercel login` / `npx vercel link`" instead
of a wall of CLI errors. Then it reads `.env.local`, skips empty values, pushes everything through
`vercel env add --force`, redacts server-only values in its output, and reminds
you to redeploy. Requires `npx vercel login` (or `VERCEL_TOKEN` in the shell).

> There is no way to upload the `.env` file itself to Vercel, and you shouldn't
> commit it: `FIREBASE_ADMIN_PRIVATE_KEY` is a real secret. Keep `.env.local`
> local, push the values — never the file.

> ⚠️ `vercel env pull` **overwrites** the target file. Running it as
> `vercel env pull .env.local` replaces your Firebase values with whatever the
> Vercel project happens to have (plus `VERCEL_OIDC_TOKEN`). Use
> `npm run env:pull` instead — it writes to `.env.vercel` so nothing is lost, and
> copy across only what you need.

**How to tell whether it worked:** on the deployed site, open
`https://<your-domain>/api/profile` in a browser.

| Response | Meaning |
| --- | --- |
| `401 Missing bearer token.` | Admin credentials loaded ✅ (the route works, it just needs a sign-in token) |
| `503 Firebase Admin is not configured on the server.` | `FIREBASE_ADMIN_*` missing on Vercel, or you didn't redeploy |
| Login popup fails with `auth/unauthorized-domain` | The Vercel domain isn't in Firebase → Authentication → Settings → Authorized domains |

### Should `env:push` run in the pipeline?

**No — treat environment variables as configuration, not as a build step.**

| Reason | Detail |
| --- | --- |
| The pipeline already gets the values | `vercel pull --environment=production` downloads the project's variables before `vercel build`, so CI never needs to write them |
| `.env.local` isn't on the runner | It's git-ignored, so a CI step would have to rebuild it from GitHub secrets — a second copy of `FIREBASE_ADMIN_PRIVATE_KEY` in another system |
| Every run would overwrite | `vercel env add --force` replaces values, so a manual dashboard fix would be silently reverted by the next deploy |
| Nothing is gained | Vercel env changes only take effect on the next deployment anyway, and every deploy here builds fresh |

Use `npm run env:push` **once from your machine** when a value changes (or edit
it in the dashboard), then redeploy. If you ever want it automated, do it as a
separate `workflow_dispatch` job with a protected `production` environment —
never as part of the deploy job that runs on every push.

### 4. Open a PR against `development`

```bash
git push origin <your-branch>
gh pr create --base development --head <your-branch>
```

The `CI` and `Deploy preview` runs start automatically; the preview URL appears
as a PR comment (the comment is updated in place on each new push instead of
spamming new ones).

## Notes

- Node 22 is used everywhere; `npm ci` relies on the committed `package-lock.json`.
- Preview and production builds run `vercel build`, so Vercel environment
  variables (if you add any later) are pulled with `vercel pull` first — keep
  them in the Vercel project, not in the repo.
- To ship production from another branch, edit `branches:` in
  `deploy-production.yml`. To deploy previews for `main` PRs too, add `main`
  to the `branches:` list in `ci.yml` / `deploy-preview.yml`.
- `.vercel/` is git-ignored; never commit project IDs or tokens.

## Troubleshooting

| Error | Cause / fix |
| --- | --- |
| `The "--prebuilt" option was used with the target environment "production", but the prebuilt output found in ".vercel/output" was built with target environment "preview"` | `vercel build` defaults to the **preview** target. Build production artifacts with `vercel build --prod` (the workflow does this). Locally: `rm -rf .vercel/output && npx vercel build --prod` before `npx vercel deploy --prebuilt --prod`. |
| `Secret VERCEL_TOKEN is not set` | Add the three `VERCEL_*` repository secrets (Settings → Secrets and variables → **Actions**). |
| `Error: Project not found` | `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` belong to a different team than the token scope. Copy both from `.vercel/project.json` after `vercel link`. |
| Works locally, broken on Vercel | Variables exist in `.env.local` only — add them under Vercel → Settings → Environment Variables, then redeploy |
| `/api/profile` returns `503` on Vercel | `FIREBASE_ADMIN_*` not set there (or set only for Preview/Development, not Production) |
| Login works locally, `auth/unauthorized-domain` on Vercel | Add the deployed domain to Firebase → Authentication → Settings → Authorized domains |
| Preview comment never appears | The PR must target `development`; the workflow also needs `pull-requests: write` (already set) and a non-fork branch. |
