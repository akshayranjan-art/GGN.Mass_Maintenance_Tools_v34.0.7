/* Mass Maintenance Tools v34.0.7 · writes the MSID + 5-day stamp into each Excel copy (on the server).
   No need to change this file. */
import zlib from 'zlib';

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* buf = template .xlsm, inner = stamp text (max 300) -> naya .xlsm Buffer */
export function stampXlsm(buf, inner) {
  if (inner.length > 300) throw new Error('Stamp too long');
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Excel template is not valid');
  const cnt = buf.readUInt16LE(e + 10), cdOff = buf.readUInt32LE(e + 16);
  const ents = []; let p = cdOff;
  for (let i = 0; i < cnt; i++) {
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    ents.push({ rec: Buffer.from(buf.subarray(p, p + 46 + nl + xl + cl)), name: buf.toString('utf8', p + 46, p + 46 + nl), nameB: Buffer.from(buf.subarray(p + 46, p + 46 + nl)),
      flags: buf.readUInt16LE(p + 8), method: buf.readUInt16LE(p + 10), time: buf.readUInt16LE(p + 12), date: buf.readUInt16LE(p + 14), csize: buf.readUInt32LE(p + 20), lho: buf.readUInt32LE(p + 42) });
    p += 46 + nl + xl + cl;
  }
  const offs = ents.map(x => x.lho).concat([cdOff]).sort((a, b) => a - b);
  ents.forEach(x => { x.end = offs.find(o => o > x.lho); });
  const tag = Buffer.from('AKSTAMP[');
  const fill = Buffer.from((inner + '~'.repeat(300)).slice(0, 300), 'latin1');
  let target = null, data = null;
  const order = ents.slice().sort((a, b) => (/sharedStrings|sheet3/.test(b.name) ? 1 : 0) - (/sharedStrings|sheet3/.test(a.name) ? 1 : 0));
  for (const x of order) {
    if (!/^xl\/.*\.xml$/.test(x.name)) continue;
    const ds = x.lho + 30 + buf.readUInt16LE(x.lho + 26) + buf.readUInt16LE(x.lho + 28);
    const raw = buf.subarray(ds, ds + x.csize);
    let d; if (x.method === 0) d = Buffer.from(raw); else if (x.method === 8) d = zlib.inflateRawSync(raw); else continue;
    const at = d.indexOf(tag); if (at < 0) continue;
    fill.copy(d, at + 8); target = x; data = d; break;
  }
  if (!target) throw new Error('Stamp place not found in the Excel template');
  const crc = crc32(data), parts = [], cds = []; let off = 0;
  for (const x of ents) {
    const rec = Buffer.from(x.rec); let len;
    if (x === target) {
      const h = Buffer.alloc(30 + x.nameB.length);
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(x.flags & ~8, 6); h.writeUInt16LE(0, 8);
      h.writeUInt16LE(x.time, 10); h.writeUInt16LE(x.date, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22);
      h.writeUInt16LE(x.nameB.length, 26); h.writeUInt16LE(0, 28); x.nameB.copy(h, 30);
      parts.push(h, data); len = h.length + data.length;
      rec.writeUInt16LE(x.flags & ~8, 8); rec.writeUInt16LE(0, 10); rec.writeUInt32LE(crc, 16); rec.writeUInt32LE(data.length, 20); rec.writeUInt32LE(data.length, 24);
    } else { const b = buf.subarray(x.lho, x.end); parts.push(b); len = b.length; }
    rec.writeUInt32LE(off, 42); cds.push(rec); off += len;
  }
  const cdSize = cds.reduce((a, b) => a + b.length, 0);
  const eocd = Buffer.from(buf.subarray(e)); eocd.writeUInt32LE(cdSize, 12); eocd.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, ...cds, eocd]);
}
