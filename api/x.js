/* Mass Maintenance Tools v34.0.7 · OPTUM Alpha NextGen Eclipse · server (Vercel + Neon)
   Uses the same Neon database as Blended DRG, with its own tables (mmt_*).
   No need to change this file. Settings: config/settings.json · Users/Admin: Control Room V7.7.7 */
import { neon } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';
import { stampXlsm } from './_stamp.js';

const DB = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL;
const ROOT = process.cwd();
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let sql = null, ready = null, core = null;
const q = (text, params) => sql.query(text, params || []);
function init() {
  if (!ready) ready = (async () => {
    await q('CREATE TABLE IF NOT EXISTS mmt_kv (k text PRIMARY KEY, v text NOT NULL, exp timestamptz)');
    await q('CREATE TABLE IF NOT EXISTS mmt_hash (k text NOT NULL, f text NOT NULL, v text NOT NULL, PRIMARY KEY (k, f))');
    await q('CREATE TABLE IF NOT EXISTS mmt_log (id bigserial PRIMARY KEY, k text NOT NULL, v text NOT NULL)');
    await q('DELETE FROM mmt_kv WHERE exp IS NOT NULL AND exp < now()');
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
/* small key-value store on top of Neon (the core talks to this) */
const store = {
  get: async (k) => { const r = await q('SELECT v FROM mmt_kv WHERE k = $1 AND (exp IS NULL OR exp > now())', [k]); return r.length ? r[0].v : null; },
  set: (k, v, ex) => q("INSERT INTO mmt_kv (k, v, exp) VALUES ($1, $2, CASE WHEN $3::int > 0 THEN now() + ($3::int * interval '1 second') ELSE NULL END) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, exp = EXCLUDED.exp", [k, String(v), ex ? Math.floor(ex) : 0]),
  del: async (k) => { await q('DELETE FROM mmt_kv WHERE k = $1', [k]); await q('DELETE FROM mmt_hash WHERE k = $1', [k]); await q('DELETE FROM mmt_log WHERE k = $1', [k]); },
  hget: async (k, f) => { const r = await q('SELECT v FROM mmt_hash WHERE k = $1 AND f = $2', [k, f]); return r.length ? r[0].v : null; },
  hset: (k, f, v) => q('INSERT INTO mmt_hash (k, f, v) VALUES ($1, $2, $3) ON CONFLICT (k, f) DO UPDATE SET v = EXCLUDED.v', [k, f, String(v)]),
  hdel: (k, f) => q('DELETE FROM mmt_hash WHERE k = $1 AND f = $2', [k, f]),
  hgetall: async (k) => { const r = await q('SELECT f, v FROM mmt_hash WHERE k = $1', [k]); const o = {}; r.forEach((x) => { o[x.f] = x.v; }); return o; },
  lpush: (k, v) => q('INSERT INTO mmt_log (k, v) VALUES ($1, $2)', [k, String(v)]),
  ltrim: (k, a, b) => q('DELETE FROM mmt_log WHERE k = $1 AND id NOT IN (SELECT id FROM mmt_log WHERE k = $1 ORDER BY id DESC OFFSET $2 LIMIT $3)', [k, a, b - a + 1]),
  lrange: async (k, a, b) => {
    let r;
    if (a >= 0) r = await q('SELECT v FROM mmt_log WHERE k = $1 ORDER BY id DESC OFFSET $2' + (b < 0 ? '' : ' LIMIT ' + (b - a + 1)), [k, a]);
    else { r = await q('SELECT v FROM mmt_log WHERE k = $1 ORDER BY id ASC OFFSET $2 LIMIT $3', [k, -b - 1, b - a + 1]); r.reverse(); }
    return r.map((x) => x.v);
  },
  rpop: async (k) => { const r = await q('DELETE FROM mmt_log WHERE id = (SELECT min(id) FROM mmt_log WHERE k = $1) RETURNING v', [k]); return r.length ? r[0].v : null; }
};
/* send live events to the Control Room (hub). Key = Vercel env CONTROL_KEY (never on GitHub) */
const CKEY = process.env.CONTROL_KEY || '';
let waitUntil = null;
try { ({ waitUntil } = await import('@vercel/functions')); } catch (e) { waitUntil = null; }
function hubSender(SET) {
  const h = SET.hub || {};
  if (!h.on || !h.url || !CKEY) return null;
  return async (e) => {
    const body = JSON.stringify({ tool: h.tool || 'MASS MAINT', key: CKEY, who: e.who, act: e.act, res: e.detail, pw: e.pw, pc: e.pc, rows: e.rows || 0 });
    const send = async () => {
      for (let i = 0; i < 2; i++) {
        try { const r = await fetch(String(h.url).replace(/\/$/, '') + '/api/log', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, signal: AbortSignal.timeout(12000) }); if (r.ok) return; } catch (err) { /* the tool keeps working even if the hub is down */ }
      }
    };
    if (waitUntil) waitUntil(send()); else await send();
  };
}
function load() {
  if (core) return core;
  const SET = JSON.parse(rd('config/settings.json'));
  const USERS = JSON.parse(rd('config/users.json')).users;
  const makeCore = new Function(rd('js/core.js') + '\nreturn makeCore;')();
  const stamp = (inner) => stampXlsm(fs.readFileSync(path.join(ROOT, 'template', SET.excelFile || 'Mass_Maintenance_Tools_v34.0.7.xlsm')), inner).toString('base64');
  core = makeCore(store, USERS, { settings: SET, onLog: hubSender(SET), controlKey: CKEY.length >= 12 ? CKEY : '', stamp });
  return core;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!DB) throw Object.assign(new Error('Database not connected. In Vercel open Storage → connect Neon → Redeploy.'), { code: 500 });
    if (!sql) sql = neon(DB);
    await init();
    const c = load();
    if (req.method !== 'POST') return res.status(200).json({ ok: 1, r: { ok: 1 } });
    let b = req.body; if (typeof b === 'string') b = JSON.parse(b || '{}'); b = b || {};
    const r = await c.run(b.a, b.p || {});
    res.status(200).json({ ok: 1, r });
  } catch (e) { res.status(200).json({ ok: 0, err: e.message || 'Error', code: e.code || 400 }); }
}
