/* ============================================================================
 *
 *   >>>  SET YOUR PASSWORD HERE.  This block is the only thing you edit.  <<<
 *
 *   Everything below the block is the auth logic — you never need to touch it.
 *   Change a value, commit, push. Vercel redeploys and the new password is
 *   live. No Vercel dashboard settings, no environment variables.
 *
 * ========================================================================= */

const AUTH = {
  // Username shown in the browser's login prompt.
  user: 'petwise',

  // The password, in plain text. Replace CHANGE_ME with what you want.
  // Leave this as '' if you use passwordSha256 below instead.
  password: 'CHANGE_ME',

  // Optional and safer: the SHA-256 hash of your password instead of the
  // password itself, so the plain text never lands in your git history.
  // Generate and write it automatically:  npm run set-password -- "your password"
  // If this is filled in, it wins and `password` above is ignored.
  passwordSha256: '',

  // Set to true to switch auth off entirely — anyone with the URL gets in.
  // Only do this if you have decided the data is not confidential.
  disableAuth: false,
};

/* ========================================================================= *
 *   No edits needed past this line.
 * ========================================================================= */

/**
 * HTTP Basic Auth gate for the Walmart.com dashboard.
 *
 * This dashboard contains confidential PetWise portfolio data. Access is
 * DENIED BY DEFAULT: while `password` is still CHANGE_ME (and no hash is
 * set), every request returns a setup page instead of the dashboard. That is
 * deliberate — it makes "accidentally public" impossible.
 *
 * Optional escape hatch: if a DASHBOARD_PASSWORD / DASHBOARD_USER environment
 * variable happens to exist on the host, it overrides the values above. You do
 * not need to set them — this is only here so you can rotate the password
 * without a commit if you ever want to.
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
ol{font-size:14px;line-height:1.7;color:#52514e;padding-left:20px;margin:0 0 12px}</style></head><body>
<div class="c"><h1>This dashboard is not configured yet</h1>
<p>It holds confidential data, so it stays locked until you set a password.</p>
<ol><li>Open <code>middleware.js</code> in your repo</li>
<li>Find the <code>AUTH</code> block at the very top</li>
<li>Replace <code>CHANGE_ME</code> with the password you want</li>
<li>Commit and push — Vercel redeploys and the lock opens</li></ol>
<p>Nothing needs to be set in the Vercel dashboard.</p>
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

// SHA-256 → lowercase hex. Web Crypto is available in the Vercel edge runtime.
async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default async function middleware(request) {
  // Explicit opt-out.
  if (AUTH.disableAuth === true || process.env.DASHBOARD_PUBLIC === 'true') return;

  const hash = (AUTH.passwordSha256 || '').trim().toLowerCase();
  const password = process.env.DASHBOARD_PASSWORD || AUTH.password || '';
  const configured = hash.length === 64 || (password !== '' && password !== 'CHANGE_ME');

  if (!configured) {
    return new Response(setupPage(), {
      status: 503,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  }

  const user = process.env.DASHBOARD_USER || AUTH.user || 'petwise';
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

  const submittedUser = decoded.slice(0, i);
  const submittedPass = decoded.slice(i + 1);

  const okUser = safeEqual(submittedUser, user);
  const okPass =
    hash.length === 64
      ? safeEqual(await sha256Hex(submittedPass), hash)
      : safeEqual(submittedPass, password);

  if (!(okUser && okPass)) return unauthorized;

  return; // authenticated — serve the static file
}
