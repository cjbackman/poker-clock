# 0006. CI-gated deploys to GitHub Pages

Status: Accepted (2026-12-05). Replaces manual `npm run deploy` to the `gh-pages` branch.

## Context
Deploys were manual and there was no CI. The local Husky pre-commit hook (tests, lint, format check) never runs for changes merged in the GitHub UI, such as Dependabot PRs. So unchecked code could reach `main` and then the live site.

## Decision
- `.github/workflows/ci.yml` runs tests, lint, format check and build on every PR and every push to `main`.
- On `main` only, a separate deploy job publishes `dist/` with `actions/deploy-pages`, and only after those checks pass. The repo's Pages source is set to "GitHub Actions". The `gh-pages` branch and package were removed so there is one deploy path.
- Branch protection on `main` requires the **Test, lint, build** check, and blocks force pushes and deletion. Admins can bypass it. "Require branches to be up to date" is off so Dependabot PRs don't need a rebase before each merge.
- Node is pinned in `.nvmrc`.

## Consequences
- A failed run on `main` means the change is not live. Pages keeps serving the last successful build.
- The required check is matched by the job's display **name**. If the `check` job's `name:` in `ci.yml` is renamed, update the branch protection rule too. Otherwise every PR waits forever for a check that never reports.
- To redeploy without a new commit, use Actions → CI → Run workflow.
