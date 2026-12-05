/* Options Desk headless server: runs the SAME app code (www/) 24/7 inside a virtual browser (jsdom).
   - trades and monitors with the phone switched off
   - alerts you on Telegram (set tgToken / tgChat in settings.json)
   - read-only status page for any phone browser (password protected)
   Settings: server/settings.json (re-read every minute) or environment variables. EDUCATIONAL TOOL. */
const fs = require('fs'), path = require('path'), http = require('http');
const { JSDOM, ResourceLoader } = require('jsdom');

const WWW = path.join(__dirname, '..', 'www');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const STORE = path.join(DATA, 'state.json');
const SETF = process.env.SETTINGS_FILE || path.join(__dirname, 'settings.json');
const PORT = +process.env.PORT || 8080;
const PASS = process.env.DASH_PASS || '', USER = process.env.DASH_USER || 'admin';
const CLOUD = !!process.env.K_SERVICE; // set by Google Cloud Run
if (CLOUD && !PASS) { console.error('Cloud Run needs DASH_PASS (the status page is public): set it and redeploy.'); process.exit(1); }
fs.mkdirSync(DATA, { recursive: true });
const log = (...a) => console.log(new Date().toISOString(), ...a);

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
function fileSettings() {
  const s = readJson(SETF, {});
  const env = { UPSTOX_TOKEN: 'token', BROKER_TOKEN: 'brokerToken', TG_TOKEN: 'tgToken', TG_CHAT: 'tgChat' };
  try { Object.assign(s, JSON.parse(process.env.SETTINGS_JSON || '{}')); } catch (e) { console.error('SETTINGS_JSON is not valid JSON'); }
  for (const [k, v] of Object.entries(env)) if (process.env[k]) s[v] = process.env[k];
  if (!s.mode) s.mode = s.token ? 'live' : 'demo';
  return s;
}

const state = readJson(STORE, {});
const cfg = { ...JSON.parse(state.qt_cfg4 || '{}'), ...fileSettings(), eduAccepted: true, cfgVer: 7 };
state.qt_cfg4 = JSON.stringify(cfg);

class Loader extends ResourceLoader {
  fetch(url) { const p = path.join(WWW, new URL(url).pathname); return fs.existsSync(p) ? Promise.resolve(fs.readFileSync(p)) : Promise.resolve(null); }
}
const dom = new JSDOM(fs.readFileSync(path.join(WWW, 'index.html'), 'utf8'), {
  url: 'http://localhost/', runScripts: 'dangerously', resources: new Loader(), pretendToBeVisual: true,
  beforeParse(w) {
    w.fetch = (u, o) => fetch(u, o);
    w.confirm = () => true; w.alert = () => {}; w.prompt = () => null;
    for (const [k, v] of Object.entries(state)) w.localStorage.setItem(k, v);
    w.console.error = (...a) => log('[app error]', ...a);
  },
});
const win = dom.window;

function persist() {
  const out = {};
  for (let i = 0; i < win.localStorage.length; i++) { const k = win.localStorage.key(i); if (/^qt_/.test(k)) out[k] = win.localStorage.getItem(k); }
  const body = JSON.stringify(out), tmp = STORE + '.tmp';
  try { fs.writeFileSync(tmp, body); fs.renameSync(tmp, STORE); } catch (e) { try { fs.writeFileSync(STORE, body); } catch (e2) { log('could not save state:', e2.message); } }
}
setInterval(persist, 20000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { persist(); } catch (e) {} process.exit(0); });
process.on('unhandledRejection', (e) => log('unhandledRejection', e && e.message));
process.on('uncaughtException', (e) => log('uncaughtException', e && e.message));

// pick up edits of settings.json (e.g. a refreshed broker token) without restarting
let lastSet = JSON.stringify(fileSettings());
setInterval(() => {
  const now = JSON.stringify(fileSettings());
  if (now === lastSet || !win.QT || !win.QT.app) return;
  lastSet = now; const S = win.QT.app.S(); Object.assign(S, JSON.parse(now));
  win.localStorage.setItem('qt_cfg4', JSON.stringify(S)); win.QT.app.A.feed = null; win.QT.app.A.snap = null; log('settings.json reloaded');
}, 60000);

// ---------- read-only status page ----------
const css = fs.readFileSync(path.join(WWW, 'style.css'), 'utf8');
function page(tab) {
  const QT = win.QT, A = QT.app.A;
  A.tab = ['watch', 'agents', 'orders', 'pos', 'hist', 'more'].includes(tab) ? tab : 'pos'; A.sheet = null; A.modal = null; QT.app.render();
  const d = win.document, hdr = d.getElementById('hdr').innerHTML, view = d.getElementById('view').innerHTML;
  const names = [['watch', 'Watch'], ['agents', 'Agents'], ['orders', 'Orders'], ['pos', 'Positions'], ['hist', 'History'], ['more', 'More']];
  const nav = names.map(([k, l]) => `<a class="nb ${A.tab === k ? 'on' : ''}" href="/?tab=${k}">${l}</a>`).join('');
  return `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="30"><title>Options Desk (server)</title><style>${css}
    #nav a{flex:1;text-align:center;text-decoration:none;color:var(--mut);padding:12px 2px;font-size:12px}#nav a.on{color:var(--ac);font-weight:700}body{max-width:620px;margin:0 auto}#view{overflow:visible}</style></head>
    <body><header id="hdr">${hdr}<div class="edu">SERVER VIEW - read-only. Educational purpose only.</div></header><main id="view">${view}</main><nav id="nav" style="display:flex;position:sticky;bottom:0">${nav}</nav></body></html>`.replace(/<button[^>]*data-act[^>]*>.*?<\/button>/gs, '');
}
const srv = http.createServer((req, res) => {
  if (PASS) {
    const m = /^Basic (.+)$/.exec(req.headers.authorization || ''), [u, p] = m ? Buffer.from(m[1], 'base64').toString().split(':') : [];
    if (u !== USER || p !== PASS) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Options Desk"' }); return res.end('Login required'); }
  }
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') { const A = win.QT && win.QT.app && win.QT.app.A; res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ ok: true, mode: win.QT.app.S().mode, lastUpdate: A && A.last, status: A && A.status, open: win.QT.Paper.open().length })); }
  try { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page(url.searchParams.get('tab'))); } catch (e) { res.statusCode = 500; res.end('error ' + e.message); }
});
srv.listen(PORT, PASS || CLOUD ? '0.0.0.0' : '127.0.0.1', () => log(`status page on port ${PORT} (${PASS ? 'password protected, all interfaces' : 'localhost only - set DASH_PASS to open it to your phone'})`));
win.addEventListener('load', () => log('app loaded; mode =', win.QT.app.S().mode, '| auto-trade =', win.QT.app.S().autoTrade, '| exec =', win.QT.app.S().execMode));
