/* ===== MASS MAINTENANCE TOOLS v34.0.7 · CORE · OPTUM Alpha NextGen Eclipse =====
   Server logic (run by Vercel). No need to change this file.
   Settings: config/settings.json · Users / loudspeaker / logs / rules: Control Room V7.7.7 */
function makeCore(store, SEED_USERS, OPT) {
  OPT = OPT || {};
  const SET = OPT.settings || {};
  const P = 'mmt:';
  const VER = SET.version || 'v34.0.7';
  const TITLE = SET.toolName || 'MASS MAINTENANCE TOOLS';
  const SHEETS = { main: 'MASS MAINTENANCE' };
  const FEATURES = ['users', 'resetPc', 'resetPw', 'loudspeaker', 'logs', 'settings', 'stats'];
  const ROLES = ['Employee', 'SME', 'Manager', 'Admin'];
  const SALT = 'AK|NGE|Mass-Maint|v34.0.7|Dwk';
  const enc = new TextEncoder();
  const hex = (b) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const rnd = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
  const J = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  const now = () => new Date().toISOString();
  function E(m, code) { const e = new Error(m); e.code = code || 400; return e; }
  async function hash(msid, pw) {
    const k = await crypto.subtle.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('MMT|' + String(msid).toLowerCase()), iterations: 20000, hash: 'SHA-256' }, k, 256);
    return hex(b);
  }
  let LOG_DAYS = +SET.logDays || 9125;
  async function cfg() {
    let c = J(await store.get(P + 'cfg'));
    if (!c) { c = { users: SEED_USERS.map(u => Object.assign({}, u)), ann: { on: false, text: '' }, opt: {} }; await store.set(P + 'cfg', JSON.stringify(c)); }
    c.opt = c.opt || {}; if (+c.opt.logDays) LOG_DAYS = +c.opt.logDays;
    return c;
  }
  const saveCfg = (c) => store.set(P + 'cfg', JSON.stringify(c));
  const rules = (c) => ({
    hours: +c.opt.hours || +SET.copyHours || 120,
    till: c.opt.till || SET.portalTill || '2030-12-31',
    dl: c.opt.dl !== undefined ? !!c.opt.dl : SET.downloads !== false,
    clock: SET.clockLock !== false
  });
  const pub = (u) => ({ msid: u.msid, name: u.name, id: u.id || '', role: u.role, active: u.active !== false, sheets: ['main'] });
  const isA = (u) => u.role === 'Admin';
  const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); /* India date */
  /* every event goes live to the Control Room + this tool's own log (kept LOG_DAYS) */
  async function log(u, a, d, pc, rows) {
    if (OPT.onLog) { try { await OPT.onLog({ who: u || '-', act: a, detail: d || '', pw: '', pc: pc || '', rows: rows || 0 }); } catch (e) {} }
    try {
      await store.lpush(P + 'log', JSON.stringify({ at: now(), u: u || '-', a, d: d || '', pc: pc || '' })); await store.ltrim(P + 'log', 0, 199999);
      const cut = new Date(Date.now() - LOG_DAYS * 86400000).toISOString();
      for (let i = 0; i < 20; i++) { const last = J(((await store.lrange(P + 'log', -1, -1)) || [])[0]); if (!last || last.at >= cut) break; await store.rpop(P + 'log'); }
    } catch (e) {}
  }
  const CR = { msid: 'control-room', name: 'CONTROL ROOM', role: 'Admin', active: true };
  async function auth(p) {
    if (p && p.ck && OPT.controlKey && String(p.ck) === String(OPT.controlKey)) return { c: await cfg(), u: CR, cr: true };
    const t = p && p.t; if (!t) throw E('Please log in.', 401);
    const m = await store.get(P + 's:' + t); if (!m) throw E('Session ended. Please log in again.', 401);
    const c = await cfg(); const u = c.users.find(x => x.msid === m);
    if (!u || u.active === false) throw E('Your access is OFF. Contact Admin.', 401);
    return { c, u };
  }
  async function admin(p) { const r = await auth(p); if (!isA(r.u)) throw E('Admin only.'); return r; }
  /* stamp: the Excel (VBA Mod_License) checks it the same way */
  function sig(s) { s += SALT; let h = 0; for (let i = 0; i < s.length; i++) { h = h * 31 + s.charCodeAt(i); h = h % 1000000007; } return String(h); }
  const pad = (n) => String(n).padStart(2, '0');
  const stTime = (d) => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds());
  const clean = (s) => String(s || '').replace(/[|~\][<>&"']/g, '');

  const A = {
    async ping() { return { ok: 1, ver: VER }; },
    async boot() { const c = await cfg(); const R = rules(c); return { ann: c.ann, ver: VER, title: TITLE, cr: (SET.hub && SET.hub.url) || '', hours: R.hours, till: R.till }; },
    async login(p) {
      const typed = String(p.msid || '').trim().toLowerCase(), pw = String(p.pw || ''), dev = String(p.dev || '').slice(0, 64);
      if (!typed) throw E('Enter your MSID or Employee ID.');
      const c = await cfg();
      const norm = (v) => String(v || '').replace(/\D/g, '').replace(/^0+/, '');
      const u = c.users.find(x => x.msid === typed) || (/^\d{4,}$/.test(typed) ? c.users.find(x => norm(x.id) && norm(x.id) === norm(typed)) : null);
      const msid = u ? u.msid : typed;
      const fk = P + 'fail:' + msid; const f = +(await store.get(fk) || 0);
      if (f >= 5) throw E('Too many wrong attempts. Please wait 5 minutes.');
      if (!u) { await log(typed, 'WRONG ID', 'MSID / Employee ID not on the list', dev); throw E('This MSID or Employee ID has no access. Contact Akshay Ranjan (PCRL).'); }
      if (u.active === false) { await log(msid, 'LOGIN BLOCKED', 'Access OFF', dev); throw E('Your access is OFF. Contact Admin.'); }
      const R = rules(c); let ph = null;
      if (isA(u)) {
        if (!pw) return { needPw: true };
        ph = await store.hget(P + 'pw', msid);
        const ok = ph ? (await hash(msid, pw)) === ph : (!!OPT.controlKey && pw === OPT.controlKey);
        if (!ok) { await store.set(fk, String(f + 1), 300); await log(msid, 'WRONG PASSWORD', 'Admin password wrong', dev); throw E('Wrong password.' + (ph ? '' : ' First time: use your CONTROL_KEY, then set your own password.')); }
      } else {
        if (today() > R.till) { await log(msid, 'LOGIN BLOCKED', 'Portal expired (' + R.till + ')', dev); throw E('This portal has expired. Contact Akshay Ranjan (PCRL).'); }
        if (!dev) throw E('Please refresh the page and try again.');
        const bound = await store.hget(P + 'dev', msid);
        if (bound && bound !== dev) { await log(msid, 'ID IN USE', 'MSID used on another PC', dev); throw E('This MSID is already linked to another PC. Contact Admin to reset it.'); }
        if (!bound) { await store.hset(P + 'dev', msid, dev); await log(msid, 'PC LINKED', 'MSID linked to this PC', dev); }
      }
      await store.del(fk);
      const t = rnd(24); await store.set(P + 's:' + t, msid, p.rem ? 30 * 86400 : 12 * 3600);
      await log(msid, 'LOGIN', isA(u) ? 'Admin login' : 'ok', dev);
      return { t, must: isA(u) && !ph };
    },
    async logout(p) { if (p.t) await store.del(P + 's:' + p.t); return {}; },
    async me(p) {
      const { c, u } = await auth(p); const R = rules(c);
      const must = isA(u) && !(await store.hget(P + 'pw', u.msid));
      return { user: pub(u), admin: isA(u), must, ann: c.ann, ver: VER, title: TITLE, hours: R.hours, till: R.till, dl: R.dl, cr: isA(u) ? ((SET.hub && SET.hub.url) || '') : '' };
    },
    async changePw(p) {
      const { u } = await admin(p); const ph = await store.hget(P + 'pw', u.msid);
      const old = String(p.old || ''), nw = String(p.nw || '');
      const okOld = ph ? (await hash(u.msid, old)) === ph : (!!OPT.controlKey && old === OPT.controlKey);
      if (!okOld) throw E('Current password is wrong.');
      if (nw.length < 8) throw E('Use at least 8 characters.');
      if (nw.toLowerCase() === u.msid || nw === OPT.controlKey) throw E('Choose a different password.');
      await store.hset(P + 'pw', u.msid, await hash(u.msid, nw)); await log(u.msid, 'ADMIN', 'Admin password set'); return {};
    },
    async download(p) {
      const { c, u, cr } = await auth(p); if (cr) throw E('Not for Control Room.');
      const R = rules(c);
      if (!isA(u) && !R.dl) { await log(u.msid, 'DOWNLOAD BLOCKED', 'Downloads are OFF'); throw E('Downloads are paused by Admin. Please try later.'); }
      if (!isA(u) && today() > R.till) { await log(u.msid, 'DOWNLOAD BLOCKED', 'Portal expired'); throw E('This portal has expired.'); }
      if (!OPT.stamp) throw E('Excel template missing on server.');
      const tz = Math.max(-840, Math.min(840, +p.tz || 0));
      const nowL = new Date(Date.now() - tz * 60000), expL = new Date(nowL.getTime() + R.hours * 3600000);
      const parts = [clean(u.msid), clean(u.id), stTime(nowL), stTime(expL), R.clock ? 'C1' : 'C0', clean(p.origin).slice(0, 80)];
      const inner = parts.join('|') + '|' + sig(parts.join('|'));
      const b64 = OPT.stamp(inner);
      const d = stTime(nowL).slice(0, 10); const n = +(await store.hget(P + 'dl', d) || 0); await store.hset(P + 'dl', d, String(n + 1));
      await log(u.msid, 'DOWNLOAD', 'Excel copy · valid till ' + stTime(expL), '', 1);
      return { b64, till: stTime(expL), name: SET.excelFile || 'Mass_Maintenance_Tools_v34.0.7.xlsm' };
    },
    /* ---------- Control Room ---------- */
    async info(p) {
      const { c } = await admin(p); const R = rules(c);
      return { title: TITLE, ver: { main: VER }, sheets: SHEETS, roles: ROLES, heads: { main: [] }, ann: c.ann, users: c.users.length, keepDays: LOG_DAYS, logDays: LOG_DAYS, features: FEATURES, rules: R, noBackup: true, idLabel: 'EMP ID', firstPw: '= CONTROL_KEY', userNote: 'Users sign in with their MSID or EMP ID (no password). Admin: first password = CONTROL_KEY, then own password. Each Excel copy is locked to the MSID and works for the hours set in Settings (120 = 5 days).' };
    },
    async setOpts(p) {
      const { c, u } = await admin(p);
      if (+p.logDays) { c.opt.logDays = Math.max(1, Math.min(36500, +p.logDays)); LOG_DAYS = c.opt.logDays; }
      else if (+p.keepDays) { c.opt.logDays = Math.max(1, Math.min(36500, +p.keepDays)); LOG_DAYS = c.opt.logDays; }
      if (+p.hours) c.opt.hours = Math.max(1, Math.min(720, +p.hours));
      if (/^\d{4}-\d{2}-\d{2}$/.test(p.till || '')) c.opt.till = p.till;
      if (p.dl !== undefined) c.opt.dl = !!p.dl;
      await saveCfg(c); const R = rules(c);
      await log(u.msid, 'ADMIN', 'Settings: log ' + LOG_DAYS + ' days · copy ' + R.hours + ' hrs · portal till ' + R.till + ' · downloads ' + (R.dl ? 'ON' : 'OFF')); return {};
    },
    async stats(p) {
      const { c } = await admin(p); const d = /^\d{4}-\d{2}-\d{2}$/.test(p.d || '') ? p.d : today();
      const all = await store.hgetall(P + 'dl'); const month = {};
      for (const k in all) if (k.startsWith(d.slice(0, 7))) month[k] = +all[k];
      return { d, users: c.users.filter(x => x.active !== false).length, sheets: { main: { name: 'DOWNLOADS', expected: 0, saved: 0, leave: 0, rows: +(all[d] || 0), missing: [] } }, month };
    },
    async users(p) {
      const { c } = await admin(p);
      const pw = await store.hgetall(P + 'pw'), dev = await store.hgetall(P + 'dev');
      return c.users.map(x => Object.assign(pub(x), { pwSet: !!pw[x.msid], pc: !!dev[x.msid] }));
    },
    async saveUser(p) {
      const { c, u } = await admin(p);
      const x = p.user || {}; const msid = String(x.msid || '').trim().toLowerCase(); const name = String(x.name || '').trim().toUpperCase() || msid.toUpperCase();
      if (!/^[a-z0-9_.-]{2,20}$/.test(msid)) throw E('Enter a valid MSID.');
      let t = c.users.find(y => y.msid === (p.old || msid));
      if (p.isNew) { if (c.users.some(y => y.msid === msid)) throw E('This MSID already exists.'); t = { msid }; c.users.push(t); }
      if (!t) throw E('User not found.');
      if (t.msid === u.msid && x.role !== 'Admin') throw E('You cannot remove your own Admin role.');
      Object.assign(t, { msid, name, id: String(x.id || '').trim().replace(/[^0-9A-Za-z]/g, '').toUpperCase(), role: ROLES.includes(x.role) ? x.role : 'Employee', active: x.active !== false });
      await saveCfg(c); await log(u.msid, 'ADMIN', (p.isNew ? 'User added: ' : 'User changed: ') + name + ' (' + msid + ') · ' + t.role + (t.active ? '' : ' · OFF'));
      return {};
    },
    async removeUser(p) {
      const { c, u } = await admin(p); if (p.msid === u.msid) throw E('You cannot remove yourself.');
      c.users = c.users.filter(x => x.msid !== p.msid); await saveCfg(c);
      await store.hdel(P + 'pw', p.msid); await store.hdel(P + 'dev', p.msid);
      await log(u.msid, 'ADMIN', 'User removed: ' + p.msid); return {};
    },
    async resetPw(p) { const { u } = await admin(p); await store.hdel(P + 'pw', p.msid); await log(u.msid, 'ADMIN', 'Admin password reset (first password = CONTROL_KEY): ' + p.msid); return {}; },
    async resetPc(p) { const { u } = await admin(p); await store.hdel(P + 'dev', p.msid); await log(u.msid, 'ADMIN', 'PC reset (MSID free): ' + p.msid); return {}; },
    async setAnn(p) {
      const { c, u } = await admin(p);
      c.ann = { on: !!p.on, text: String(p.text || '').slice(0, 400), at: now() }; await saveCfg(c);
      await log(u.msid, 'ADMIN', 'Loudspeaker ' + (c.ann.on ? 'ON: ' + c.ann.text : 'OFF')); return {};
    },
    async logs(p) { await admin(p); const cut = new Date(Date.now() - LOG_DAYS * 86400000).toISOString(); return ((await store.lrange(P + 'log', 0, 4999)) || []).map(J).filter(x => x && x.at >= cut); },
    /* no data sheet / headings / backup in this tool: same shape, empty */
    async setHeads(p) { await admin(p); return {}; },
    async server(p) { const { c } = await admin(p); const cf = await store.get(P + 'cfg'); return { idx: { main: {} }, bk: {}, rs: {}, keepDays: LOG_DAYS, cfgBytes: (cf || '').length }; },
    async range(p) { await admin(p); return { days: [], heads: [], expected: [] }; },
    async day(p) { await admin(p); return { ent: {}, leave: {}, expected: [] }; },
    async edit(p) { await admin(p); return {}; },
    async markBk(p) { await admin(p); return {}; },
    async delDate(p) { await admin(p); return {}; },
    async restore(p) { await admin(p); return { rows: 0 }; }
  };
  return {
    VER, SHEETS,
    async run(a, p) { if (!Object.prototype.hasOwnProperty.call(A, a)) throw E('Unknown action'); return A[a](p || {}); }
  };
}
