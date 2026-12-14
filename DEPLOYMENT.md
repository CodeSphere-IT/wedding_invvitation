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

### 3. Add the three repository secrets

**Vercel Dashboard → Account Settings → Tokens → Create Token** (scope: the team
that owns the project), then:

```bash
gh secret set VERCEL_TOKEN        # paste the token
gh secret set VERCEL_ORG_ID       # orgId from .vercel/project.json
gh secret set VERCEL_PROJECT_ID   # projectId from .vercel/project.json
```

or add them in **GitHub → Settings → Secrets and variables → Actions → New repository secret**.

The workflows fail fast with a clear `::error::` message if any of the three is
missing, so a misconfigured repo shows the reason instead of a confusing CLI prompt.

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
