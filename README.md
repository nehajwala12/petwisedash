# PetWise — Walmart.com Daily Dashboard

Daily gross sales on Walmart.com by sub-category, 12 Mar 2025 – 4 Aug 2026.
Static single-page dashboard, no build step, no runtime dependencies.

> **Confidential.** This contains PetWise portfolio data. The deployment is
> password-gated by default and blocked from search indexing. The password
> lives in `middleware.js`, not in Vercel — so **keep this repo private**.
> Read [Access control](#access-control) before you share the URL.

---

## Deploy in three minutes

### Option A — Vercel CLI (fastest)

```bash
npm i -g vercel          # if you don't have it
cd petwise-walmart-dashboard
vercel                   # first run: links/creates the project, deploys a preview
vercel --prod            # promote to production
```

### Option B — Git

```bash
cd petwise-walmart-dashboard
git init && git add -A && git commit -m "Walmart.com daily dashboard"
gh repo create petwise-walmart-dashboard --private --source=. --push
```

Then in Vercel: **Add New → Project → Import** that repo. Leave every build
setting at its default — there is no framework and no build command.

### Then set the password

The dashboard will **not** serve until you do this — but it happens in the
repo, not in Vercel. Nothing is configured in the Vercel dashboard.

Open `middleware.js`. The first block in the file is this:

```js
const AUTH = {
  user: 'petwise',
  password: 'CHANGE_ME',
  passwordSha256: '',
  disableAuth: false,
};
```

Replace `CHANGE_ME` with the password you want, commit, push. Vercel redeploys
and the lock opens. To change the password later, edit the same line again.

Until you do, every request returns a setup page explaining these steps. That
is intentional: it makes an accidentally-public deploy impossible.

#### Better: store a hash instead of the password

`password` puts the plain text into your git history, where it stays even
after you change it. To avoid that, store a SHA-256 hash instead:

```bash
npm run set-password -- "your password here"
```

That writes the hash into `middleware.js`, blanks the plain-text field, and
tells you what to commit. The hash cannot be reversed into the password, so
the repo never contains the secret itself. Pass `--user vidya` to set the
username at the same time. Either field works — if the hash is filled in it
wins and `password` is ignored.

Either way: **keep this repo private.** Whoever can read the repo can read the
password field, or brute-force a weak hash.

---

## Access control

`middleware.js` runs on every request and enforces HTTP Basic Auth against the
`AUTH` block at the top of that file.

| Field | Purpose |
|---|---|
| `user` | Username. Defaults to `petwise`. |
| `password` | Plain-text password. Still `CHANGE_ME` ⇒ dashboard stays locked. |
| `passwordSha256` | SHA-256 hex of the password. If set, this wins. |
| `disableAuth` | `true` disables auth and serves to anyone with the URL. |

If a `DASHBOARD_PASSWORD` or `DASHBOARD_USER` environment variable happens to
exist on the host it overrides these — but you do not need to set them, and
the file works entirely on its own. That path only exists so you can rotate
the password without a commit if you ever want to.

Basic Auth is transmitted over HTTPS (Vercel enforces it) but is a shared
secret, not per-user access. If you need per-person access with an audit
trail, use **Vercel Deployment Protection** (Settings → Deployment Protection
→ Vercel Authentication) instead — it ties access to your Vercel team members.
You can run both; Deployment Protection is checked first.

Also applied: `X-Robots-Tag: noindex, nofollow, noarchive`, a `robots.txt`
disallow, `nosniff`, `SAMEORIGIN` framing, `no-referrer`, and a
`default-src 'none'` CSP. Nothing is loaded from any external origin.

---

## What's in the box

```
index.html        the entire dashboard — HTML, CSS, JS and data inlined
middleware.js     Basic Auth gate + the AUTH block you edit. Edge runtime.
set-password.mjs  optional helper: writes a password hash into middleware.js
vercel.json       security + caching headers
package.json      "type": "module" so middleware.js parses as ESM. No deps.
robots.txt        disallow all
```

`index.html` is genuinely self-contained: no CDN, no fonts, no analytics, no
network calls at all. Open it directly with `open index.html` and it works
identically to the deployed version.

---

## The data is a snapshot, not a live feed

The figures are baked into `index.html`. They do not update.

The source is the `petwise` MySQL database, table `WalmartSales`, reachable
only from inside your network — Vercel cannot connect to it. Making the
dashboard live would require:

1. Exposing that MySQL to the internet, or replicating it to a hosted database
   (PlanetScale, Neon, Vercel Postgres, RDS)
2. A `/api/daily` serverless function that runs the aggregation query
3. Swapping the inlined `RAW` constant in `index.html` for a `fetch()` of that
   endpoint

That is a real project with a real security surface — not a config change.
For a board dashboard refreshed monthly, regenerating this snapshot is
cheaper and safer.

### Refreshing the snapshot

`index.html` contains one data block:

```js
const RAW = `2025-03-12|78|8|48|78|20|0|0|0|0|0
...`;
```

Pipe-delimited, one row per day, columns in this order:

`date | beds | toys | scratchers | litter | treats | textiles | hardGoods | carriers | other | cancelled`

All values are whole dollars of gross sales. `cancelled` is the total cancelled
amount for that day across all sub-categories (99.6% of it sits in beds, which
is why the "Excluded" toggle subtracts it from beds only). Replace the block,
and update `MIN` / `MAX` immediately below it to the new first and last dates.

The generating SQL is in [`QUERY.sql`](./QUERY.sql).

---

## Reading the dashboard

- **Range / Smoothing** — daily values on a ~$700/day channel are noisy; the
  7-day centred rolling average is the default for a reason.
- **Cancelled orders** — toggle this. Nov–Dec 2025 gross is inflated by a ~$76K
  cancelled block that never shipped, and the August year-over-year comparison
  moves from −36% (inclusive) to −17.7% (excluding). The excluding basis is the
  honest read of demand.
- **Gaps in the lines are real.** 31 Dec 2025 – 7 Jan 2026 has no orders in the
  feed. Lines break rather than interpolate across it.
- **Sub-categories are derived** from product names — `WalmartSales` has no
  category column. Coverage is 100%, zero unclassified dollars, but the
  boundaries are judgement calls. See `QUERY.sql` for the exact rules.

### Scope caveat

This is the **Walmart.com dropship channel only** — roughly $632K over 17
months, against a $44.9M total Walmart account. About 1.4% of the
relationship. It says nothing about brick-and-mortar.
