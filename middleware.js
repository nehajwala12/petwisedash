/**
 * HTTP Basic Auth gate for the Walmart.com dashboard.
 *
 * This dashboard contains confidential PetWise portfolio data. Access is
 * DENIED BY DEFAULT: until you set DASHBOARD_PASSWORD in the project's
 * environment variables, every request returns a setup page instead of
 * the dashboard. That is deliberate — it makes "accidentally public"
 * impossible.
 *
 * Environment variables (Vercel → Project → Settings → Environment Variables):
 *   DASHBOARD_PASSWORD   required. The password. No default.
 *   DASHBOARD_USER       optional. Username. Defaults to "petwise".
 *   DASHBOARD_PUBLIC     optional. Set to exactly "true" to disable auth
 *                        entirely and serve the dashboard to anyone with
 *                        the URL. Only do this if you have decided the
 *                        data is not confidential.
 *
 * Returning undefined lets the request continue to the static file.
 */

export const config = {
  // Run on everything except the favicon, so a missing icon never 401s.
  matcher: '/((?!favicon.ico).*)',
};

const REALM = 'PetWise Walmart Dashboard';

function setupPage() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Setup required</title>
<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f9f9f7;color:#0b0b0b;
margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
.c{background:#fcfcfb;border:1px solid rgba(11,11,11,.1);border-radius:12px;padding:28px 32px;max-width:520px}
h1{font-size:18px;margin:0 0 10px}p{font-size:14px;line-height:1.6;color:#52514e;margin:0 0 12px}
code{background:#f0efec;padding:2px 6px;border-radius:4px;font-size:13px}
ol{font-size:14px;line-height:1.7;color:#52514e;padding-left:20px;margin:0}</style></head><body>
<div class="c"><h1>This dashboard is not configured yet</h1>
<p>It holds confidential data, so it stays locked until you set a password.</p>
<ol><li>Open your Vercel project → <b>Settings</b> → <b>Environment Variables</b></li>
<li>Add <code>DASHBOARD_PASSWORD</code> with a value of your choosing</li>
<li>Optionally add <code>DASHBOARD_USER</code> (defaults to <code>petwise</code>)</li>
<li><b>Redeploy</b> — env var changes only apply to new deployments</li></ol>
</div></body></html>`;
}

// Length-independent comparison, so response time doesn't leak the password.
function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export default function middleware(request) {
  if (process.env.DASHBOARD_PUBLIC === 'true') return; // explicit opt-out

  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) {
    return new Response(setupPage(), {
      status: 503,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  }

  const user = process.env.DASHBOARD_USER || 'petwise';
  const header = request.headers.get('authorization') || '';
  const unauthorized = new Response('Authentication required.', {
    status: 401,
    headers: {
      'www-authenticate': `Basic realm="${REALM}", charset="UTF-8"`,
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });

  if (!header.toLowerCase().startsWith('basic ')) return unauthorized;

  let decoded;
  try {
    decoded = atob(header.slice(6).trim());
  } catch {
    return unauthorized;
  }

  const i = decoded.indexOf(':');
  if (i < 0) return unauthorized;

  const okUser = safeEqual(decoded.slice(0, i), user);
  const okPass = safeEqual(decoded.slice(i + 1), password);
  if (!(okUser && okPass)) return unauthorized;

  return; // authenticated — serve the static file
}
