# fanflow-kick (Cloudflare Worker)

Starts the **Notify** and **Admin stats** workflows on time. GitHub's `schedule:` cron on this repo often
fires hours late or about once a day, so phone notifications went missing. This Worker (free plan) calls
the GitHub `workflow_dispatch` API from its own cron triggers instead. The `schedule:` lines in the
workflows stay as a backup.

| Cron trigger     | Starts            |
| ---------------- | ----------------- |
| `*/10 * * * *`   | `notify.yml`      |
| `41 * * * *`     | `admin-stats.yml` |

The Worker's URL answers 404, so nobody can trigger anything through it.

## Secret: `GITHUB_TOKEN`

A fine-grained personal access token named `fanflow-kick`:

- Resource owner `peemdiamond-design`, **Only select repositories → My-Period**
- Repository permissions: **Actions: Read and write** (Metadata read-only is added automatically)
- Created 2026-12-04, expires **2027-12-04**

### Renewing the token (before it expires)

1. GitHub → Settings → Developer settings → Fine-grained tokens → `fanflow-kick` → **Regenerate token**
   (or create a new one with the settings above). Copy it.
2. Cloudflare dashboard → Workers & Pages → `fanflow-kick` → Settings → Variables and secrets →
   `GITHUB_TOKEN` → Edit → paste → Deploy.
3. Check it worked: `gh run list --workflow notify.yml --limit 3` should show a `workflow_dispatch`
   run within 10 minutes.

If the token expires, nothing breaks loudly: Notify just falls back to GitHub's slow cron, and the admin
page's System tab shows the notifier-lag alert.

## Changing the code

Edit `worker.js`, then either paste it into the dashboard editor (Edit code → Deploy) or run
`npx wrangler deploy` from this folder (needs `wrangler login`). Cron changes go in `wrangler.toml`
and the dashboard's Trigger events.
