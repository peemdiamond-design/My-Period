// fanflow-kick: Cloudflare Worker that starts GitHub Actions workflows on time.
// GitHub's own `schedule:` cron often runs hours late (or about once a day) on this repo, so this Worker's
// cron triggers call the workflow_dispatch API instead. See README.md next to this file.
//
// Secret GITHUB_TOKEN: fine-grained PAT for peemdiamond-design/My-Period only, Actions: Read and write.
const REPO = 'peemdiamond-design/My-Period';

// Cron trigger (as set on the Worker) → workflow file to start.
const BY_CRON = {
  '*/10 * * * *': 'notify.yml',
  '41 * * * *': 'admin-stats.yml',
};

async function dispatch(env, workflow) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'fanflow-kick',
    },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (r.status !== 204) console.log(`${workflow}: GitHub answered ${r.status}`);
}

export default {
  async scheduled(event, env, ctx) {
    const wf = BY_CRON[event.cron];
    if (!env.GITHUB_TOKEN) { console.log('GITHUB_TOKEN secret missing'); return; }
    if (wf) ctx.waitUntil(dispatch(env, wf));
  },
  // No public endpoint: nobody can trigger workflows through the Worker's URL.
  async fetch() {
    return new Response('not found', { status: 404 });
  },
};
