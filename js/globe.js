/* ===== MASS MAINTENANCE TOOLS v34.0.7 · slow rotating globe (background) =====
   Pure canvas, no internet needed. Gurugram is marked. Speed: GLOBE_SPEED (degrees per second). */
"use strict";
(function () {
  const GLOBE_SPEED = 2.2;
  const GGN = [77.03, 28.46];
  const CITIES = [[-74, 40.7], [-0.1, 51.5], [2.35, 48.86], [55.3, 25.2], [103.8, 1.35], [139.7, 35.7], [151.2, -33.9], [-46.6, -23.5], [-118.2, 34], [28, -26.2], [37.6, 55.8], [121.5, 31.2], [72.9, 19.1], [80.3, 13.1], [77.6, 12.97], [78.5, 17.4]];
  /* rough continent outlines [lon, lat] */
  const LAND = [
    [[-168,65],[-160,70],[-140,70],[-125,70],[-110,73],[-95,72],[-80,73],[-65,62],[-60,55],[-55,50],[-65,45],[-70,42],[-75,38],[-76,35],[-80,32],[-81,27],[-80,25],[-82,29],[-85,30],[-90,29],[-95,29],[-97,26],[-97,22],[-95,18],[-90,21],[-87,21],[-88,16],[-84,11],[-80,8],[-78,9],[-82,8],[-86,12],[-92,14],[-96,16],[-105,20],[-106,23],[-110,24],[-112,29],[-115,32],[-118,34],[-121,36],[-124,40],[-124,46],[-125,50],[-132,55],[-140,60],[-150,60],[-155,58],[-162,58],[-165,62]],
    [[-55,60],[-45,60],[-40,65],[-22,70],[-20,77],[-30,83],[-55,82],[-70,78],[-60,75],[-55,70],[-52,65]],
    [[-80,9],[-75,11],[-70,12],[-62,10],[-55,6],[-50,2],[-48,-1],[-40,-3],[-35,-6],[-35,-9],[-39,-15],[-40,-22],[-45,-24],[-48,-28],[-53,-34],[-58,-38],[-63,-41],[-65,-45],[-68,-50],[-70,-55],[-74,-52],[-75,-45],[-73,-38],[-72,-30],[-71,-18],[-76,-14],[-81,-6],[-80,-2],[-78,2],[-78,7]],
    [[-10,36],[-9,43],[-2,44],[-1,46],[-5,48],[2,51],[5,53],[8,54],[9,57],[11,59],[5,61],[8,63],[15,68],[20,70],[28,71],[40,68],[45,66],[40,64],[35,60],[30,60],[28,57],[30,46],[29,41],[26,40],[23,40],[24,37],[21,38],[19,42],[13,45],[16,41],[18,40],[15,38],[12,42],[9,44],[5,43],[3,42],[0,39],[-2,37],[-6,36]],
    [[-5,50],[1,51],[1,53],[-2,56],[-3,58.5],[-6,58],[-5,55],[-3,54],[-5,52]],
    [[-17,21],[-16,28],[-10,30],[-6,35],[0,36],[10,37],[11,33],[20,31],[25,32],[32,31],[34,28],[37,22],[39,16],[43,12],[51,12],[50,6],[42,-2],[40,-8],[40,-15],[35,-22],[33,-27],[30,-31],[25,-34],[19,-34],[17,-29],[12,-18],[13,-10],[12,-5],[9,0],[9,4],[5,6],[-2,5],[-8,4],[-13,8],[-17,13]],
    [[44,-25],[47,-25],[50,-15],[49,-12],[44,-16]],
    [[35,28],[39,22],[43,14],[45,13],[52,16],[57,19],[59,22],[56,26],[51,24],[50,27],[48,30],[44,30],[39,32],[35,32]],
    [[26,40],[30,41],[36,37],[36,35],[40,37],[44,38],[48,30],[50,30],[56,27],[60,25],[66,25],[68,23],[70,21],[73,17],[75,12],[77,8],[80,10],[80,15],[83,18],[87,21],[90,22],[92,22],[94,17],[97,16],[98,9],[101,4],[104,1],[103,6],[100,13],[104,10],[106,9],[109,12],[108,16],[106,20],[110,21],[115,23],[120,26],[122,30],[121,32],[119,35],[122,37],[118,38],[121,40],[125,40],[127,35],[129,35],[130,42],[135,44],[140,48],[141,53],[137,54],[140,58],[150,59],[155,59],[163,60],[160,62],[170,65],[180,66],[180,70],[160,71],[150,72],[140,73],[130,72],[120,73],[113,74],[105,78],[95,76],[80,73],[70,73],[67,70],[60,69],[55,68],[45,66],[40,64],[35,60],[30,60],[28,57],[30,46],[34,45],[38,47],[40,43],[40,41],[36,41]],
    [[130,31],[132,34],[135,34],[140,36],[141,40],[141,45],[144,44],[142,42],[140,39],[139,35],[135,33],[131,33]],
    [[80,6],[82,7],[81,9.5],[79.7,8]],
    [[95,5],[98,4],[104,-2],[106,-6],[103,-5],[100,-1],[96,3]],
    [[109,1],[110,-3],[116,-4],[119,1],[117,7],[113,3]],
    [[105,-6],[114,-7],[114,-8.5],[106,-7.5]],
    [[131,-1],[141,-3],[150,-6],[147,-8],[141,-9],[137,-5],[132,-3]],
    [[120,18],[122,18],[124,12],[126,7],[122,7],[120,12]],
    [[114,-22],[114,-34],[118,-35],[124,-34],[131,-31],[135,-35],[138,-34],[140,-38],[146,-39],[150,-37],[153,-30],[153,-25],[146,-19],[145,-15],[142,-11],[141,-17],[136,-12],[132,-11],[129,-15],[125,-14],[121,-19]],
    [[172,-34],[175,-37],[178,-38],[175,-41],[172,-44],[167,-46],[170,-42],[173,-40]]
  ];
  function inPoly(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
  /* land dots, denser near India so the region glows */
  const DOTS = [];
  for (let lat = -58; lat <= 80; lat += 0.85) {
    const step = 0.85 / Math.max(.25, Math.cos(lat * Math.PI / 180));
    for (let lon = -180; lon < 180; lon += step) {
      const jx = lon + (Math.sin(lat * 12.9 + lon * 7.3) * .25), jy = lat + (Math.cos(lat * 3.1 + lon * 5.7) * .25);
      if (LAND.some(p => inPoly(jx, jy, p))) { const d = Math.hypot(jx - GGN[0], (jy - GGN[1]) * 1.2); DOTS.push([jx, jy, Math.max(.35, 1 - d / 60), Math.random() * 6.28]); }
    }
  }
  const R = Math.PI / 180;
  const cv = document.getElementById('globe'); if (!cv) return;
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, D = 1, rot = GGN[0] - 25, last = 0;
  const tilt = -18 * R;
  function size() { D = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * D; cv.height = H * D; }
  window.addEventListener('resize', size); size();
  function proj(lon, lat, cx, cy, r) {
    const l = (lon - rot) * R, p = lat * R;
    let x = Math.cos(p) * Math.sin(l), y = Math.sin(p), z = Math.cos(p) * Math.cos(l);
    const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
    return [cx + x * r, cy - y2 * r, z2];
  }
  const stars = Array.from({ length: 220 }, () => [Math.random(), Math.random(), Math.random() * 1.3 + .2, Math.random() * 6.28]);
  function frame(ts) {
    const dt = last ? Math.min(80, ts - last) : 16; last = ts; rot += GLOBE_SPEED * dt / 1000;
    const mode = document.body.dataset.globe || 'gate';
    const r = mode === 'app' ? Math.min(W, H) * .42 : Math.max(W * .62, H * .78);
    const cx = mode === 'app' ? W * .80 : W / 2, cy = mode === 'app' ? H * .78 : H + r * .42;
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H);
    const t = ts / 1000;
    for (const s of stars) { ctx.globalAlpha = .25 + .55 * Math.abs(Math.sin(t * .8 + s[3])); ctx.fillStyle = '#cfe0ff'; ctx.fillRect(s[0] * W, s[1] * H, s[2], s[2]); }
    ctx.globalAlpha = 1;
    let g = ctx.createRadialGradient(cx, cy, r * .9, cx, cy, r * 1.18); g.addColorStop(0, 'rgba(80,150,255,.55)'); g.addColorStop(.35, 'rgba(60,120,255,.18)'); g.addColorStop(1, 'rgba(40,80,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.18, 0, 7); ctx.fill();
    g = ctx.createRadialGradient(cx - r * .3, cy - r * .45, r * .1, cx, cy, r); g.addColorStop(0, '#1d4fb8'); g.addColorStop(.55, '#0f2f86'); g.addColorStop(1, '#071746');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,170,255,.10)'; ctx.lineWidth = 1;
    for (let lat = -60; lat <= 60; lat += 30) { ctx.beginPath(); let f = true; for (let lon = -180; lon <= 180; lon += 4) { const q = proj(lon, lat, cx, cy, r); if (q[2] < 0) { f = true; continue; } f ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); f = false; } ctx.stroke(); }
    for (let lon = -180; lon < 180; lon += 30) { ctx.beginPath(); let f = true; for (let lat = -80; lat <= 80; lat += 4) { const q = proj(lon, lat, cx, cy, r); if (q[2] < 0) { f = true; continue; } f ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); f = false; } ctx.stroke(); }
    const dsz = Math.max(1.4, r / 300);
    for (const d of DOTS) {
      const q = proj(d[0], d[1], cx, cy, r); if (q[2] <= 0.02) continue;
      const tw = .75 + .25 * Math.sin(t * 2 + d[3]);
      ctx.globalAlpha = Math.min(1, q[2] * 1.8) * (.5 + .5 * d[2]) * tw;
      ctx.fillStyle = d[2] > .6 ? '#ffd27a' : '#f5b85a';
      ctx.fillRect(q[0] - dsz / 2, q[1] - dsz / 2, dsz, dsz);
    }
    ctx.globalAlpha = 1;
    const gp = proj(GGN[0], GGN[1], cx, cy, r);
    if (gp[2] > 0) {
      for (const c of CITIES) {
        const q = proj(c[0], c[1], cx, cy, r); if (q[2] <= 0) continue;
        const mx = (gp[0] + q[0]) / 2, my = (gp[1] + q[1]) / 2 - Math.hypot(q[0] - gp[0], q[1] - gp[1]) * .35;
        ctx.strokeStyle = 'rgba(140,200,255,' + (.18 * Math.min(gp[2], q[2]) * 2) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(gp[0], gp[1]); ctx.quadraticCurveTo(mx, my, q[0], q[1]); ctx.stroke();
        const k = (t * .25 + c[0] * .01) % 1, u = 1 - k;
        const px = u * u * gp[0] + 2 * u * k * mx + k * k * q[0], py = u * u * gp[1] + 2 * u * k * my + k * k * q[1];
        ctx.fillStyle = 'rgba(200,235,255,.9)'; ctx.beginPath(); ctx.arc(px, py, 1.6, 0, 7); ctx.fill();
      }
      const pr = 6 + 10 * ((t * .8) % 1);
      ctx.strokeStyle = 'rgba(255,170,60,' + (1 - (t * .8) % 1) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gp[0], gp[1], pr, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.arc(gp[0], gp[1], 4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,190,.95)'; ctx.font = '600 11px Segoe UI, sans-serif'; ctx.fillText('GURUGRAM', gp[0] + 9, gp[1] + 4);
    }
    g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
