# PetWise — Walmart.com Daily Dashboard

Daily gross sales on Walmart.com by sub-category, 12 Mar 2025 – 4 Aug 2026.
Static single-page dashboard, no build step, no runtime dependencies.

> **Confidential, and not access-controlled.** This contains PetWise portfolio
> data and there is no password on it — anyone who has the URL can read it.
> Search engines are asked not to index it, but that is a request, not a lock.
> Treat the URL itself as the secret. See [Access control](#access-control).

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

---

## Access control

There is none. The dashboard serves to anyone who requests the URL.

What is still in place is discouragement of indexing, not access control:
`X-Robots-Tag: noindex, nofollow, noarchive`, a `robots.txt` disallow,
`nosniff`, `SAMEORIGIN` framing, `no-referrer`, and a `default-src 'none'`
CSP. Nothing is loaded from any external origin. Well-behaved crawlers will
skip it; anyone you send the link to, or anyone they forward it to, gets in.

If you later want to lock it, the two options are:

- **Vercel Deployment Protection** — Settings → Deployment Protection → Vercel
  Authentication. Ties access to your Vercel team members, gives you an audit
  trail, and needs no code.
- **A `middleware.js` Basic Auth gate** — a shared username and password
  checked on every request. This repo used to have one; ask and it comes back.

---

## What's in the box

```
index.html      the entire dashboard — HTML, CSS, JS and data inlined
vercel.json     security + caching headers
package.json    project metadata. No dependencies, no build step.
robots.txt      disallow all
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
