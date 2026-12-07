// Screenshot service for HTML to Image.
// POST /screenshot with JSON { url, width, height, scale, fullPage, format, quality, transparent, waitUntil, hide }
// Returns the image bytes. Uses Cloudflare Browser Run (real headless Chrome) through the BROWSER binding.

const FORMATS = new Set(['png', 'jpeg', 'webp']);
const WAITS = new Set(['load', 'domcontentloaded', 'networkidle0', 'networkidle2']);

const clamp = (v, min, max, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : d;
};

// Browser Run runs on Cloudflare's network, but refuse obvious local/private targets anyway.
function isPrivateHost(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(0|10|127)\./.test(h) || /^169\.254\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true;
  return false;
}

function corsHeaders(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes('*') || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return {
    ok,
    headers: {
      'Access-Control-Allow-Origin': ok ? origin || '*' : allowed[0] || 'null',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Access-Key',
      'Access-Control-Expose-Headers': 'Retry-After',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  };
}

const json = (status, body, headers) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

export default {
  async fetch(req, env) {
    const { ok: originOk, headers: cors } = corsHeaders(req, env);
    const { pathname } = new URL(req.url);

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method === 'GET' && pathname === '/') return json(200, { ok: true, service: 'html-to-image screenshot' }, cors);
    if (req.method !== 'POST' || pathname !== '/screenshot') return json(404, { error: 'Not found' }, cors);

    // Access control: a key if one is set, otherwise only the allowed browser origins.
    if (env.ACCESS_KEY) {
      if (req.headers.get('X-Access-Key') !== env.ACCESS_KEY) return json(401, { error: 'Wrong or missing access key.' }, cors);
    } else if (!originOk) {
      return json(403, { error: 'This origin is not allowed. Add it to ALLOWED_ORIGINS.' }, cors);
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'Send a JSON body.' }, cors);
    }

    let target;
    try {
      target = new URL(String(body.url || '').trim());
    } catch {
      return json(400, { error: 'That is not a valid URL. Include https://' }, cors);
    }
    if (!/^https?:$/.test(target.protocol)) return json(400, { error: 'Only http and https URLs are supported.' }, cors);
    if (isPrivateHost(target.hostname) && env.ALLOW_PRIVATE !== 'true') {
      return json(400, { error: 'Local and private addresses are not allowed.' }, cors);
    }

    const format = FORMATS.has(body.format) ? body.format : 'png';
    const width = clamp(body.width, 320, 3840, 1440);
    const height = clamp(body.height, 200, 4000, 900);
    const scale = clamp(body.scale, 1, 3, 2);
    const waitUntil = WAITS.has(body.waitUntil) ? body.waitUntil : 'networkidle2';

    const screenshotOptions = { fullPage: !!body.fullPage, type: format };
    if (format !== 'png') screenshotOptions.quality = clamp(body.quality, 10, 100, 90);
    if (format === 'png' && body.transparent) screenshotOptions.omitBackground = true;

    const opts = {
      url: target.href,
      viewport: { width, height, deviceScaleFactor: scale },
      screenshotOptions,
      gotoOptions: { waitUntil, timeout: 30000 },
    };

    // Optional CSS selectors to hide (cookie banners, chat widgets, popups).
    const hide = String(body.hide || '')
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter((s) => s && s.length < 200 && !/[{}<]/.test(s))
      .slice(0, 30);
    if (hide.length) opts.addStyleTag = [{ content: `${hide.join(',')}{display:none!important;visibility:hidden!important}` }];

    let res;
    try {
      res = await env.BROWSER.quickAction('screenshot', opts);
    } catch (err) {
      return json(502, { error: `Browser Run failed: ${err && err.message ? err.message : err}` }, cors);
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const extra = res.headers.get('Retry-After') ? { 'Retry-After': res.headers.get('Retry-After') } : {};
      let msg = text.slice(0, 500) || `Browser Run returned ${res.status}`;
      if (res.status === 429) msg = 'Rate limited by Browser Run. On the free plan you can take one capture every 10 seconds and 10 minutes of browser time a day.';
      if (res.status === 422) msg = 'The page could not be captured (it timed out, crashed, or used too much memory). Try "Page load" instead of "Network idle".';
      return json(res.status, { error: msg }, { ...cors, ...extra });
    }

    return new Response(res.body, {
      status: 200,
      headers: { ...cors, 'Content-Type': `image/${format}`, 'Cache-Control': 'no-store' },
    });
  },
};
