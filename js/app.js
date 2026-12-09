/* ===== MASS MAINTENANCE TOOLS v34.0.7 · PORTAL (browser) · OPTUM Alpha NextGen Eclipse =====
   Sign in (MSID or Employee ID, admin = password), download, loudspeaker, Control Room link.
   Design: css/style.css · Globe: js/globe.js · Settings: config/settings.json · Users: Control Room */
"use strict";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
const S = { t: lsGet("mmt_t", ""), me: null, ann: null };
const DEV = (() => { let v = lsGet("mmt_dev", ""); if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""); lsSet("mmt_dev", v); } return v; })();
const LEAD = "No password needed. Your copy is locked to your MSID and works for <b><span data-days>5</span> days</b>.";

function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3000); }
async function api(a, p) {
  const r = await fetch("/api/x", { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ a, p: p || {} }) });
  const j = await r.json().catch(() => ({ ok: 0, err: "Server not reachable" }));
  if (!j.ok) { const e = new Error(j.err || "Error"); e.code = j.code; throw e; }
  return j.r;
}
const niceTill = (s) => { const d = new Date(String(s).replace(" ", "T")); return isNaN(d) ? s : d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const niceDate = (s) => { const d = new Date(s + "T00:00:00"); return isNaN(d) ? s : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); };
function paintRules(hours, till) {
  const days = Math.round((+hours || 120) / 24 * 10) / 10;
  document.querySelectorAll("[data-days]").forEach((el) => { el.textContent = days; });
  if (till) document.querySelectorAll("[data-till]").forEach((el) => { el.textContent = niceDate(till); });
  S.hours = +hours || 120;
}

/* ---------- loudspeaker: moves left to right with JavaScript (works even if Windows animations are off) ---------- */
let annX = 0, annW = 0, annLast = 0, annOn = false;
function paintAnn(a) {
  S.ann = a || S.ann; const bar = $("spk"), run = $("spkRun");
  if (!S.ann || !S.ann.on || !String(S.ann.text || "").trim()) { bar.classList.add("hidden"); annOn = false; return; }
  bar.classList.remove("hidden"); if (run.textContent !== S.ann.text) { run.textContent = S.ann.text; annX = -run.offsetWidth; }
  annW = run.offsetWidth; if (!annOn) { annOn = true; annLast = 0; requestAnimationFrame(annRun); }
}
function annRun(ts) {
  if (!annOn) return;
  const run = $("spkRun"), lane = $("spkLane");
  if (!annLast) annLast = ts; const dt = Math.min(64, ts - annLast); annLast = ts;
  if (!run.matches(":hover")) annX += dt * 0.09;
  if (annX > lane.offsetWidth) annX = -annW;
  run.style.transform = "translateX(" + annX + "px)";
  requestAnimationFrame(annRun);
}

/* ---------- sign in ---------- */
function show(v) { ["vLogin", "vNew"].forEach((x) => $(x).classList.toggle("hidden", x !== v)); }
async function doLogin() {
  const id = $("lId").value.trim().toLowerCase(); const pwOn = !$("pwBox").classList.contains("hidden");
  $("lErr").textContent = ""; if (!id) { $("lErr").textContent = "Enter your MSID or Employee ID."; return; }
  const b = $("bLogin"); b.disabled = true;
  try {
    const r = await api("login", { msid: id, pw: pwOn ? $("lPass").value : "", dev: DEV, rem: $("lRem").checked });
    if (r.needPw) { $("pwBox").classList.remove("hidden"); $("lead").textContent = "Admin sign-in: enter your password and press Sign in."; $("lPass").focus(); return; }
    S.t = r.t; if ($("lRem").checked) lsSet("mmt_t", r.t); else lsDel("mmt_t");
    if (r.must) { S.oldPw = $("lPass").value; show("vNew"); $("nP1").focus(); return; }
    await enter();
  } catch (e) { $("lErr").textContent = e.message; }
  finally { b.disabled = false; }
}
async function setNewPw() {
  const a = $("nP1").value, c = $("nP2").value; $("nErr").textContent = "";
  if (a.length < 8) { $("nErr").textContent = "Use at least 8 characters."; return; }
  if (a !== c) { $("nErr").textContent = "The passwords do not match."; return; }
  try { await api("changePw", { t: S.t, old: S.oldPw || "", nw: a }); S.oldPw = ""; toast("Admin password saved"); await enter(); }
  catch (e) { $("nErr").textContent = e.message; }
}
async function enter() {
  const me = await api("me", { t: S.t }); S.me = me;
  if (me.must) { show("vNew"); return; }
  $("gate").classList.add("hidden"); $("app").classList.remove("hidden"); document.body.dataset.globe = "app";
  $("who").textContent = "● " + (me.user.name || me.user.msid.toUpperCase()) + " · " + me.user.msid + (me.admin ? " · ADMIN" : "");
  $("heroMsid").textContent = me.user.msid;
  paintRules(me.hours, me.till);
  const exp = new Date(Date.now() + S.hours * 3600000);
  $("mExp").textContent = exp.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const cr = $("crLink"); cr.classList.toggle("hidden", !(me.admin && me.cr)); if (me.admin && me.cr) cr.href = me.cr;
  if (me.admin) lsSet("ak_dev_ok", "1");
  const blocked = !me.dl && !me.admin; $("bDl").disabled = blocked;
  $("dErr").textContent = blocked ? "Downloads are paused by the Admin. Please try again later." : "";
  paintAnn(me.ann); paintLast();
}
function paintLast() {
  const last = lsGet("mmt_last_" + (S.me && S.me.user.msid), ""); const v = $("valid");
  if (!last) { v.className = "valid"; v.innerHTML = "No download yet on this computer."; return; }
  const exp = new Date(last.replace(" ", "T")); const ok = exp > new Date();
  v.className = "valid" + (ok ? "" : " exp");
  v.innerHTML = ok ? "Your last copy is valid till <b>" + esc(niceTill(last)) + "</b>." : "Your last copy expired on <b>" + esc(niceTill(last)) + "</b>. Download a fresh copy.";
}
async function logout() { try { await api("logout", { t: S.t }); } catch (e) {} lsDel("mmt_t"); location.reload(); }

/* ---------- download ---------- */
async function download() {
  const b = $("bDl"); b.disabled = true; $("dErr").textContent = "";
  try {
    const r = await api("download", { t: S.t, origin: location.origin, tz: new Date().getTimezoneOffset() });
    const bin = atob(r.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([u], { type: "application/vnd.ms-excel.sheet.macroEnabled.12" }));
    a.download = r.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    lsSet("mmt_last_" + S.me.user.msid, r.till); paintLast(); toast("Downloaded · valid till " + niceTill(r.till));
  } catch (e) { $("dErr").textContent = "Download failed: " + e.message; if (e.code === 401) setTimeout(logout, 1500); }
  b.disabled = false;
}

/* ---------- wire up ---------- */
$("bLogin").onclick = doLogin;
$("lId").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
$("lId").addEventListener("input", () => { if (!$("pwBox").classList.contains("hidden")) { $("pwBox").classList.add("hidden"); $("lPass").value = ""; $("lead").innerHTML = LEAD; paintRules(S.hours); } });
$("lPass").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
$("eye").onclick = () => { const i = $("lPass"); const h = i.type === "password"; i.type = h ? "text" : "password"; $("eye").textContent = h ? "HIDE" : "SHOW"; };
$("bNew").onclick = setNewPw; $("nP2").addEventListener("keydown", (e) => { if (e.key === "Enter") setNewPw(); });
$("bLogout").onclick = logout; $("bDl").onclick = download;
(async function boot() {
  try { const bt = await api("boot"); paintRules(bt.hours, bt.till); paintAnn(bt.ann); } catch (e) { $("lErr").textContent = e.message; }
  if (S.t) { try { await enter(); } catch (e) { lsDel("mmt_t"); S.t = ""; } }
  setInterval(async () => { try { const bt = await api("boot"); if (JSON.stringify(bt.ann) !== JSON.stringify(S.ann)) paintAnn(bt.ann); } catch (e) {} }, 60000);
})();
