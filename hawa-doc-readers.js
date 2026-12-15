'use strict';
/* ===== hawa-doc-readers.js (v2.89.83) =====
   قراءة محتوى أي ملف من «ملفاتي» جوه السكربتات — من غير أي مكتبة خارجية غير JSZip:
   - Excel : xlsx / xlsm / xltx / ods / csv / tsv / xls (BIFF8 القديم)
   - Word  : docx / docm / odt / rtf / doc (Word 97+ القديم) / txt
   - PDF   : نص حقيقي (مع ToUnicode للخطوط العربي/CID) من أي PDF مش ممسوح ضوئياً
   كل الدوال بتتحط على window عشان engine.js يستعملها.
*/
(function (G) {
  /* ---------- أدوات أساسية ---------- */
  function hawaDataUrlBytes(du) {
    if (du instanceof Uint8Array) return du;
    if (du instanceof ArrayBuffer) return new Uint8Array(du);
    const s = String(du || '');
    const i = s.indexOf(',');
    if (!/^data:/i.test(s) || i < 0) return null;
    if (/;base64/i.test(s.slice(5, i))) {
      const bin = atob(s.slice(i + 1).replace(/[\r\n\s]/g, ''));
      const u = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
      return u;
    }
    let txt = s.slice(i + 1);
    try { txt = decodeURIComponent(txt); } catch (_) {}
    return new TextEncoder().encode(txt);
  }
  function hawaBytesLatin(u) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH));
    return s;
  }
  /* نص من bytes: BOM → utf-16/utf-8، وإلا utf-8 صارم، وإلا windows-1256 (عربي ANSI) */
  function hawaBytesText(u) {
    if (!u) return '';
    try {
      if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(u.subarray(2));
      if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(u.subarray(2));
      if (u[0] === 0xEF && u[1] === 0xBB && u[2] === 0xBF) return new TextDecoder('utf-8').decode(u.subarray(3));
      try { return new TextDecoder('utf-8', { fatal: true }).decode(u); }
      catch (_) { return new TextDecoder('windows-1256').decode(u); }
    } catch (_) { return hawaBytesLatin(u); }
  }
  function isZip(u) { return !!u && u.length > 3 && u[0] === 0x50 && u[1] === 0x4B; }
  function isOle(u) { return !!u && u.length > 8 && u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11 && u[3] === 0xE0; }
  function isRtf(u) { return !!u && u.length > 5 && u[0] === 0x7B && u[1] === 0x5C && u[2] === 0x72 && u[3] === 0x74 && u[4] === 0x66; }
  function isPdf(u) { if (!u) return false; const h = hawaBytesLatin(u.subarray(0, Math.min(u.length, 1024))); return h.indexOf('%PDF') >= 0; }
  async function hawaZip(u) {
    if (typeof JSZip === 'undefined') throw new Error('JSZip غير متاح في الصفحة');
    return await JSZip.loadAsync(u);
  }
  function hawaXmlDoc(txt) {
    const d = new DOMParser().parseFromString(txt, 'application/xml');
    return d;
  }
  /* أبناء مباشرين باسم محلي (من غير ما نتأثر بالـ namespace/prefix) */
  function kids(el, local) {
    const out = [];
    if (!el) return out;
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) {
      if (c.localName === local) out.push(c);
    }
    return out;
  }
  function kid(el, local) { return kids(el, local)[0] || null; }
  function descendants(el, local) {
    const out = [];
    const walk = (n) => { for (let c = n.firstElementChild; c; c = c.nextElementSibling) { if (c.localName === local) out.push(c); walk(c); } };
    if (el) walk(el);
    return out;
  }
  function hawaColIdx(ref) {
    const m = /^([A-Z]+)/i.exec(String(ref || ''));
    if (!m) return 0;
    let n = 0;
    for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function numOrStr(t) {
    const s = String(t);
    if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(s.trim())) return +s;
    return s;
  }

  /* ---------- CSV / TSV ---------- */
  function hawaCsvParse(text) {
    text = String(text || '').replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0] || '';
    let best = ',', bestN = -1;
    for (const d of [',', ';', '\t', '|']) {
      let n = 0, q = false;
      for (const ch of first) { if (ch === '"') q = !q; else if (!q && ch === d) n++; }
      if (n > bestN) { bestN = n; best = d; }
    }
    const rows = [];
    let row = [], cur = '', q = false, i = 0, wasQ = false;
    const push = () => { row.push(wasQ ? cur : numOrStr(cur)); cur = ''; wasQ = false; };
    for (; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"' && cur === '') { q = true; wasQ = true; }
      else if (ch === best) push();
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        push(); rows.push(row); row = [];
      } else cur += ch;
    }
    if (cur !== '' || row.length || wasQ) { push(); rows.push(row); }
    return rows;
  }

  /* ---------- XLSX ---------- */
  async function xlsxRead(zip) {
    const strings = [];
    const ss = zip.file('xl/sharedStrings.xml');
    if (ss) {
      const sd = hawaXmlDoc(await ss.async('string'));
      for (const si of descendants(sd.documentElement, 'si')) {
        let t = '';
        const direct = kids(si, 't');
        if (direct.length) direct.forEach(x => { t += x.textContent; });
        kids(si, 'r').forEach(r => kids(r, 't').forEach(x => { t += x.textContent; }));
        strings.push(t);
      }
    }
    /* أسماء الشيتات + ربطها بالملفات من workbook.xml.rels (الترتيب الصحيح) */
    const sheets = [];
    const wb = zip.file('xl/workbook.xml');
    const relMap = {};
    const rels = zip.file('xl/_rels/workbook.xml.rels');
    if (rels) {
      descendants(hawaXmlDoc(await rels.async('string')).documentElement, 'Relationship').forEach(r => {
        relMap[r.getAttribute('Id')] = r.getAttribute('Target');
      });
    }
    if (wb) {
      descendants(hawaXmlDoc(await wb.async('string')).documentElement, 'sheet').forEach(sh => {
        const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        let target = rid && relMap[rid] ? relMap[rid] : '';
        if (target) target = target.replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/');
        sheets.push({ name: sh.getAttribute('name') || '', file: target });
      });
    }
    if (!sheets.length || sheets.some(s => !s.file || !zip.file(s.file))) {
      const files = Object.keys(zip.files).filter(f => /^xl\/worksheets\/sheet\d+\.xml$/i.test(f))
        .sort((a, b) => parseInt(a.match(/(\d+)/)[1], 10) - parseInt(b.match(/(\d+)/)[1], 10));
      files.forEach((f, i) => { if (!sheets[i]) sheets[i] = { name: 'Sheet' + (i + 1), file: f }; else if (!sheets[i].file || !zip.file(sheets[i].file)) sheets[i].file = f; });
    }
    const out = [];
    for (let i = 0; i < sheets.length; i++) {
      const f = zip.file(sheets[i].file);
      if (!f) continue;
      const doc = hawaXmlDoc(await f.async('string'));
      const rows = [];
      const sd = descendants(doc.documentElement, 'sheetData')[0];
      let rIdx = 0;
      for (const r of kids(sd, 'row')) {
        const rn = r.getAttribute('r');
        if (rn) rIdx = (+rn) - 1;
        while (rows.length < rIdx) rows.push([]);
        const row = [];
        for (const c of kids(r, 'c')) {
          const col = hawaColIdx(c.getAttribute('r'));
          const t = c.getAttribute('t');
          const v = kid(c, 'v');
          const is = kid(c, 'is');
          let val = '';
          if (t === 's' && v) val = strings[+v.textContent] != null ? strings[+v.textContent] : '';
          else if (t === 'inlineStr' && is) { val = ''; descendants(is, 't').forEach(x => { val += x.textContent; }); }
          else if (v) val = t === 'b' ? v.textContent === '1' : ((t === 'str' || t === 'e' || t === 'd') ? v.textContent : (isNaN(+v.textContent) ? v.textContent : +v.textContent));
          while (row.length < col) row.push('');
          row[col] = val;
        }
        rows[rIdx] = row; rIdx++;
      }
      out.push({ name: sheets[i].name || ('Sheet' + (i + 1)), rows });
    }
    return out;
  }

  /* ---------- ODS / ODT ---------- */
  async function odfContent(zip) {
    const f = zip.file('content.xml');
    if (!f) throw new Error('ملف ODF غير صالح (content.xml مش موجود)');
    return hawaXmlDoc(await f.async('string'));
  }
  function odfCellText(cell) {
    const out = [];
    const walk = (n) => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out.push(c.nodeValue);
        else if (c.nodeType === 1) {
          const ln = c.localName;
          if (ln === 's') out.push(' '.repeat(+(c.getAttribute('text:c') || 1)));
          else if (ln === 'tab') out.push('\t');
          else if (ln === 'line-break') out.push('\n');
          else { walk(c); if ((ln === 'p' || ln === 'h') && c.nextElementSibling && (c.nextElementSibling.localName === 'p' || c.nextElementSibling.localName === 'h')) out.push('\n'); }
        }
      }
    };
    walk(cell);
    return out.join('');
  }
  async function odsRead(zip) {
    const doc = await odfContent(zip);
    const out = [];
    for (const tb of descendants(doc.documentElement, 'table')) {
      if (tb.parentElement && tb.parentElement.localName !== 'spreadsheet') continue;
      const rows = [];
      const rowEls = [];
      const collect = (n) => { for (let c = n.firstElementChild; c; c = c.nextElementSibling) { if (c.localName === 'table-row') rowEls.push(c); else if (c.localName === 'table-row-group' || c.localName === 'table-header-rows' || c.localName === 'table-rows') collect(c); } };
      collect(tb);
      for (const r of rowEls) {
        const rep = Math.min(+(r.getAttribute('table:number-rows-repeated') || 1), 1000);
        const row = [];
        for (const c of Array.from(r.children)) {
          if (c.localName !== 'table-cell' && c.localName !== 'covered-table-cell') continue;
          const crep = Math.min(+(c.getAttribute('table:number-columns-repeated') || 1), 256);
          const vt = c.getAttribute('office:value-type');
          let val = '';
          if (vt === 'float' || vt === 'percentage' || vt === 'currency') val = +c.getAttribute('office:value');
          else if (vt === 'boolean') val = c.getAttribute('office:boolean-value') === 'true';
          else if (vt === 'date') val = c.getAttribute('office:date-value') || '';
          else val = odfCellText(c);
          for (let k = 0; k < crep; k++) row.push(val);
        }
        while (row.length && row[row.length - 1] === '') row.pop();
        for (let k = 0; k < rep; k++) rows.push(row.slice());
      }
      while (rows.length && !rows[rows.length - 1].length) rows.pop();
      out.push({ name: tb.getAttribute('table:name') || ('Sheet' + (out.length + 1)), rows });
    }
    return out;
  }
  async function odtText(zip) {
    const doc = await odfContent(zip);
    const body = descendants(doc.documentElement, 'text')[0] || doc.documentElement;
    const paras = [];
    const walk = (n) => {
      for (let c = n.firstElementChild; c; c = c.nextElementSibling) {
        const ln = c.localName;
        if (ln === 'p' || ln === 'h') paras.push(odfCellText(c));
        else if (ln === 'table-row') { const cells = []; for (const tc of Array.from(c.children)) if (tc.localName === 'table-cell') cells.push(odfCellText(tc).replace(/\n/g, ' ')); paras.push(cells.join('\t')); }
        else walk(c);
      }
    };
    walk(body);
    return paras.join('\n');
  }

  /* ---------- DOCX ---------- */
  function docxParaText(p) {
    let t = '';
    const walk = (n) => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1) continue;
        const ln = c.localName;
        if (ln === 't') t += c.textContent;
        else if (ln === 'tab') t += '\t';
        else if (ln === 'br' || ln === 'cr') t += '\n';
        else if (ln === 'noBreakHyphen') t += '-';
        else if (ln === 'delText' || ln === 'instrText') { /* محذوف */ }
        else walk(c);
      }
    };
    walk(p);
    return t;
  }
  async function docxText(zip) {
    const f = zip.file('word/document.xml');
    if (!f) throw new Error('ملف Word غير صالح (word/document.xml مش موجود)');
    const doc = hawaXmlDoc(await f.async('string'));
    const body = descendants(doc.documentElement, 'body')[0] || doc.documentElement;
    const paras = [];
    const walk = (n) => {
      for (let c = n.firstElementChild; c; c = c.nextElementSibling) {
        const ln = c.localName;
        if (ln === 'p') paras.push(docxParaText(c));
        else if (ln === 'tbl') {
          for (const tr of kids(c, 'tr')) {
            const cells = [];
            for (const tc of kids(tr, 'tc')) cells.push(kids(tc, 'p').map(docxParaText).join(' '));
            paras.push(cells.join('\t'));
          }
        } else if (ln === 'sdt') { const sc = kid(c, 'sdtContent'); if (sc) walk(sc); }
        else if (ln === 'sdtContent' || ln === 'ins' || ln === 'smartTag' || ln === 'customXml') walk(c);
      }
    };
    walk(body);
    return paras.join('\n');
  }

  /* ---------- RTF ---------- */
  function rtfText(u) {
    const s = hawaBytesLatin(u);
    const cpm = /\\ansicpg(\d+)/.exec(s);
    const cp = cpm ? +cpm[1] : 1252;
    const dec = (() => { try { return new TextDecoder(cp === 1256 ? 'windows-1256' : (cp === 1252 ? 'windows-1252' : 'windows-' + cp)); } catch (_) { return new TextDecoder('windows-1252'); } })();
    const SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', 'headerl', 'headerr', 'footerl', 'footerr', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'fldinst', 'xmlnstbl', 'revtbl', 'filetbl', 'private']);
    let out = '';
    const stack = [];
    let skip = 0, uc = 1, pendingBytes = [];
    const flush = () => { if (pendingBytes.length) { out += dec.decode(new Uint8Array(pendingBytes)); pendingBytes = []; } };
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '{') { flush(); stack.push([skip, uc]); i++; continue; }
      if (ch === '}') { flush(); const t = stack.pop(); if (t) { skip = t[0]; uc = t[1]; } i++; continue; }
      if (ch === '\\') {
        const nx = s[i + 1];
        if (nx === '\\' || nx === '{' || nx === '}') { if (!skip) out += nx; i += 2; continue; }
        if (nx === '\'') { if (!skip) pendingBytes.push(parseInt(s.substr(i + 2, 2), 16)); i += 4; continue; }
        if (nx === '*') { skip = 1; i += 2; continue; }
        if (nx === '~') { flush(); if (!skip) out += ' '; i += 2; continue; }
        if (nx === '-' || nx === '_') { i += 2; continue; }
        const m = /^\\([A-Za-z]+)(-?\d+)? ?/.exec(s.substr(i, 40));
        if (!m) { i++; continue; }
        flush();
        const w = m[1], n = m[2] !== undefined ? +m[2] : null;
        i += m[0].length;
        if (SKIP.has(w)) { skip = 1; continue; }
        if (skip) continue;
        if (w === 'par' || w === 'line' || w === 'sect' || w === 'page') out += '\n';
        else if (w === 'row') out += '\n';
        else if (w === 'tab' || w === 'cell') out += '\t';
        else if (w === 'emdash') out += '—';
        else if (w === 'endash') out += '–';
        else if (w === 'lquote') out += '‘'; else if (w === 'rquote') out += '’';
        else if (w === 'ldblquote') out += '“'; else if (w === 'rdblquote') out += '”';
        else if (w === 'bullet') out += '•';
        else if (w === 'uc') uc = n == null ? 1 : n;
        else if (w === 'u' && n != null) { out += String.fromCharCode(n < 0 ? n + 65536 : n); let k = uc; while (k-- > 0 && i < s.length) { if (s[i] === '\\' && s[i + 1] === '\'') i += 4; else i++; } }
        continue;
      }
      if (ch === '\r' || ch === '\n') { i++; continue; }
      if (!skip) { const code = s.charCodeAt(i); if (code < 128) { flush(); out += ch; } else pendingBytes.push(code); }
      i++;
    }
    flush();
    return out.replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- OLE2 / CFB (للـ doc و xls القديمة) ---------- */
  function cfbParse(u) {
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    const secSize = 1 << dv.getUint16(0x1E, true);
    const miniSize = 1 << dv.getUint16(0x20, true);
    const nFat = dv.getUint32(0x2C, true);
    const dirStart = dv.getUint32(0x30, true);
    const cutoff = dv.getUint32(0x38, true);
    const miniFatStart = dv.getUint32(0x3C, true);
    let difStart = dv.getUint32(0x44, true);
    const nDif = dv.getUint32(0x48, true);
    const secOff = (n) => (n + 1) * secSize;
    const fatSecs = [];
    for (let i = 0; i < 109 && fatSecs.length < nFat; i++) { const v = dv.getUint32(0x4C + i * 4, true); if (v < 0xFFFFFFFA) fatSecs.push(v); }
    for (let d = 0; d < nDif && difStart < 0xFFFFFFFA; d++) {
      const off = secOff(difStart);
      for (let i = 0; i < secSize / 4 - 1 && fatSecs.length < nFat; i++) { const v = dv.getUint32(off + i * 4, true); if (v < 0xFFFFFFFA) fatSecs.push(v); }
      difStart = dv.getUint32(off + secSize - 4, true);
    }
    const fat = [];
    for (const fs of fatSecs) { const off = secOff(fs); for (let i = 0; i < secSize / 4; i++) { if (off + i * 4 + 4 <= u.length) fat.push(dv.getUint32(off + i * 4, true)); } }
    const chain = (start) => { const out = []; let n = start, guard = 0; while (n < 0xFFFFFFFA && guard++ < 1e6) { out.push(n); n = fat[n]; if (n === undefined) break; } return out; };
    const readChain = (start, size) => {
      const secs = chain(start);
      const buf = new Uint8Array(secs.length * secSize);
      secs.forEach((s, i) => { const off = secOff(s); buf.set(u.subarray(off, Math.min(off + secSize, u.length)), i * secSize); });
      return size != null ? buf.subarray(0, Math.min(size, buf.length)) : buf;
    };
    const dirBuf = readChain(dirStart);
    const dd = new DataView(dirBuf.buffer, dirBuf.byteOffset, dirBuf.byteLength);
    const entries = [];
    for (let o = 0; o + 128 <= dirBuf.length; o += 128) {
      const nl = dd.getUint16(o + 0x40, true);
      if (!nl) continue;
      let name = '';
      for (let k = 0; k < (nl / 2) - 1; k++) name += String.fromCharCode(dd.getUint16(o + k * 2, true));
      entries.push({ name, type: dirBuf[o + 0x42], start: dd.getUint32(o + 0x74, true), size: dd.getUint32(o + 0x78, true) });
    }
    const root = entries.find(e => e.type === 5);
    let mini = null, miniFat = null;
    const getStream = (e) => {
      if (!e) return null;
      if (e.size < cutoff && e.type === 2 && root) {
        if (!mini) mini = readChain(root.start, root.size);
        if (!miniFat) { const mb = readChain(miniFatStart); const md = new DataView(mb.buffer, mb.byteOffset, mb.byteLength); miniFat = []; for (let i = 0; i + 4 <= mb.length; i += 4) miniFat.push(md.getUint32(i, true)); }
        const out = new Uint8Array(Math.ceil(e.size / miniSize) * miniSize);
        let n = e.start, i = 0, g = 0;
        while (n < 0xFFFFFFFA && g++ < 1e6) { out.set(mini.subarray(n * miniSize, n * miniSize + miniSize), i * miniSize); i++; n = miniFat[n]; if (n === undefined) break; }
        return out.subarray(0, e.size);
      }
      return readChain(e.start, e.size);
    };
    return { entries, stream: (name) => getStream(entries.find(e => e.name === name && e.type === 2)) };
  }

  /* ---------- XLS (BIFF8) ---------- */
  function rkValue(rk) {
    let v;
    if (rk & 2) v = rk >> 2;
    else { const b = new DataView(new ArrayBuffer(8)); b.setUint32(4, rk & 0xFFFFFFFC, true); v = b.getFloat64(0, true); }
    return (rk & 1) ? v / 100 : v;
  }
  function xlsRead(u) {
    const cfb = cfbParse(u);
    const wbs = cfb.stream('Workbook') || cfb.stream('Book');
    if (!wbs) throw new Error('ملف Excel القديم غير صالح (مفيش Workbook)');
    const dv = new DataView(wbs.buffer, wbs.byteOffset, wbs.byteLength);
    const recs = [];
    for (let p = 0; p + 4 <= wbs.length;) {
      const id = dv.getUint16(p, true), len = dv.getUint16(p + 2, true);
      recs.push({ id, off: p + 4, len });
      p += 4 + len;
    }
    const strings = [];
    const sheets = [];
    let codePage = 1252;
    const readUStr = (off, cchBytes, avail) => {
      const cch = cchBytes === 1 ? wbs[off] : dv.getUint16(off, true);
      const fl = wbs[off + cchBytes];
      const hi = fl & 1;
      let p = off + cchBytes + 1, s = '';
      if (fl & 8) p += 2;
      if (fl & 4) p += 4;
      for (let k = 0; k < cch; k++) { if (hi) { s += String.fromCharCode(dv.getUint16(p, true)); p += 2; } else { s += String.fromCharCode(wbs[p]); p += 1; } }
      return s;
    };
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      if (r.id === 0x42 && r.len >= 2) codePage = dv.getUint16(r.off, true);
      if (r.id === 0x85) sheets.push({ pos: dv.getUint32(r.off, true), name: readUStr(r.off + 6, 1) });
      if (r.id === 0xFC) {
        /* SST + CONTINUE: نجمّع الأجزاء ونقرأ سلسلة السترنجات مع حدود الأجزاء */
        const segs = [{ s: r.off + 8, e: r.off + r.len }];
        let j = i + 1;
        while (j < recs.length && recs[j].id === 0x3C) { segs.push({ s: recs[j].off, e: recs[j].off + recs[j].len }); j++; }
        let si = 0, pos = segs[0].s;
        const total = dv.getUint32(r.off + 4, true);
        const need = (n) => { while (si < segs.length && pos + n > segs[si].e && pos >= segs[si].e) { si++; if (si < segs.length) pos = segs[si].s; } return si < segs.length; };
        const u8 = () => { need(1); return wbs[pos++]; };
        const u16 = () => { const a = u8(); const b = u8(); return a | (b << 8); };
        const u32 = () => { const a = u16(); const b = u16(); return (a | (b << 16)) >>> 0; };
        for (let k = 0; k < total && si < segs.length; k++) {
          const cch = u16(); const fl = u8();
          let runs = 0, ext = 0;
          if (fl & 8) runs = u16();
          if (fl & 4) ext = u32();
          let hi = fl & 1, s = '';
          for (let c = 0; c < cch; c++) {
            if (pos >= segs[si].e) { si++; if (si >= segs.length) break; pos = segs[si].s; hi = wbs[pos++] & 1; }
            if (hi) { const a = wbs[pos++]; const b = wbs[pos++]; s += String.fromCharCode(a | (b << 8)); } else s += String.fromCharCode(wbs[pos++]);
          }
          for (let c = 0; c < runs * 4 + ext; c++) { if (pos >= segs[si].e) { si++; if (si >= segs.length) break; pos = segs[si].s; } pos++; }
          strings.push(s);
        }
      }
    }
    let dec = null;
    if (codePage === 1256) { try { dec = new TextDecoder('windows-1256'); } catch (_) {} }
    const fixAnsi = (s) => { if (!dec) return s; const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return dec.decode(b); };
    const out = [];
    for (const sh of sheets) {
      const rows = [];
      const put = (r, c, v) => { while (rows.length <= r) rows.push([]); const row = rows[r]; while (row.length < c) row.push(''); row[c] = v; };
      let started = false, lastFormula = null;
      for (let i = 0; i < recs.length; i++) {
        const rc = recs[i];
        if (rc.off - 4 < sh.pos) continue;
        if (rc.off - 4 === sh.pos) { started = true; continue; }
        if (!started) continue;
        if (rc.id === 0x0A) break;
        const o = rc.off;
        if (rc.id === 0xFD) put(dv.getUint16(o, true), dv.getUint16(o + 2, true), strings[dv.getUint32(o + 6, true)] != null ? strings[dv.getUint32(o + 6, true)] : '');
        else if (rc.id === 0x203) put(dv.getUint16(o, true), dv.getUint16(o + 2, true), dv.getFloat64(o + 6, true));
        else if (rc.id === 0x27E) put(dv.getUint16(o, true), dv.getUint16(o + 2, true), rkValue(dv.getUint32(o + 6, true)));
        else if (rc.id === 0xBD) { const r0 = dv.getUint16(o, true), c0 = dv.getUint16(o + 2, true); const n = (rc.len - 6) / 6; for (let k = 0; k < n; k++) put(r0, c0 + k, rkValue(dv.getUint32(o + 4 + k * 6 + 2, true))); }
        else if (rc.id === 0x204) { const cch = dv.getUint16(o + 6, true); const fl = wbs[o + 8]; let s = ''; for (let k = 0; k < cch; k++) s += fl & 1 ? String.fromCharCode(dv.getUint16(o + 9 + k * 2, true)) : String.fromCharCode(wbs[o + 9 + k]); put(dv.getUint16(o, true), dv.getUint16(o + 2, true), (fl & 1) ? s : fixAnsi(s)); }
        else if (rc.id === 0x205) { const isErr = wbs[o + 7]; put(dv.getUint16(o, true), dv.getUint16(o + 2, true), isErr ? '#ERR' : !!wbs[o + 6]); }
        else if (rc.id === 0x06) {
          const r = dv.getUint16(o, true), c = dv.getUint16(o + 2, true);
          if (wbs[o + 12] === 0xFF && wbs[o + 13] === 0xFF) { if (wbs[o + 6] === 0) lastFormula = [r, c]; else if (wbs[o + 6] === 1) put(r, c, !!wbs[o + 8]); else put(r, c, ''); }
          else put(r, c, dv.getFloat64(o + 6, true));
        } else if (rc.id === 0x207 && lastFormula) {
          const cch = dv.getUint16(o, true); const fl = wbs[o + 2]; let s = '';
          for (let k = 0; k < cch; k++) s += fl & 1 ? String.fromCharCode(dv.getUint16(o + 3 + k * 2, true)) : String.fromCharCode(wbs[o + 3 + k]);
          put(lastFormula[0], lastFormula[1], (fl & 1) ? s : fixAnsi(s)); lastFormula = null;
        }
      }
      out.push({ name: sh.name, rows });
    }
    return out;
  }

  /* ---------- DOC (Word 97+) ---------- */
  function docRead(u) {
    const cfb = cfbParse(u);
    const wd = cfb.stream('WordDocument');
    if (!wd) throw new Error('ملف Word القديم غير صالح (مفيش WordDocument)');
    const dv = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
    const flags = dv.getUint16(0x0A, true);
    const tbl = cfb.stream((flags & 0x0200) ? '1Table' : '0Table');
    const ccpText = dv.getUint32(0x4C, true);
    let out = '';
    let ok = false;
    try {
      const fcClx = dv.getUint32(0x1A2, true), lcbClx = dv.getUint32(0x1A6, true);
      if (tbl && lcbClx) {
        const td = new DataView(tbl.buffer, tbl.byteOffset, tbl.byteLength);
        let p = fcClx;
        while (td.getUint8(p) === 1) p += 3 + td.getUint16(p + 1, true);
        if (td.getUint8(p) === 2) {
          const lcb = td.getUint32(p + 1, true); p += 5;
          const n = Math.floor((lcb - 4) / 12);
          const cps = [];
          for (let i = 0; i <= n; i++) cps.push(td.getUint32(p + i * 4, true));
          const pcd = p + (n + 1) * 4;
          for (let i = 0; i < n; i++) {
            const fcRaw = td.getUint32(pcd + i * 8 + 2, true);
            const comp = !!(fcRaw & 0x40000000);
            const fc = fcRaw & 0x3FFFFFFF;
            let cnt = cps[i + 1] - cps[i];
            if (cps[i] >= ccpText) break;
            if (cps[i] + cnt > ccpText) cnt = ccpText - cps[i];
            if (comp) { const off = fc >> 1; let s = ''; for (let k = 0; k < cnt; k++) s += String.fromCharCode(wd[off + k]); out += new TextDecoder('windows-1252').decode(Uint8Array.from(s, c => c.charCodeAt(0))); }
            else { const off = fc; for (let k = 0; k < cnt; k++) out += String.fromCharCode(dv.getUint16(off + k * 2, true)); }
          }
          ok = true;
        }
      }
    } catch (_) { ok = false; }
    if (!ok) {
      /* Word 6/95 أو ملف تالف: نقرا النص الخام بين fcMin و fcMac */
      const fcMin = dv.getUint32(0x18, true), fcMac = dv.getUint32(0x1C, true);
      out = new TextDecoder('windows-1252').decode(wd.subarray(fcMin, fcMac > fcMin ? fcMac : wd.length));
    }
    return out.replace(/\r\n?/g, '\n').replace(/[\x07]/g, '\t').replace(/[\x0B\x0C]/g, '\n').replace(/\x13[^\x14\x15]*\x14?/g, '').replace(/[\x00-\x06\x08\x0E-\x1F\x15\x14\x13]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- واجهات عامة ---------- */
  async function hawaXlsxRead(u) {
    u = hawaDataUrlBytes(u);
    if (!u) return [];
    if (isZip(u)) {
      const zip = await hawaZip(u);
      if (zip.file('xl/workbook.xml')) return await xlsxRead(zip);
      if (zip.file('content.xml')) return await odsRead(zip);
      throw new Error('ملف Excel غير معروف (مش xlsx ولا ods)');
    }
    if (isOle(u)) return xlsRead(u);
    return [{ name: 'Sheet1', rows: hawaCsvParse(hawaBytesText(u)) }];
  }
  async function hawaDocxText(u) {
    u = hawaDataUrlBytes(u);
    if (!u) return '';
    if (isZip(u)) {
      const zip = await hawaZip(u);
      if (zip.file('word/document.xml')) return await docxText(zip);
      if (zip.file('content.xml')) return await odtText(zip);
      throw new Error('ملف Word غير معروف (مش docx ولا odt)');
    }
    if (isOle(u)) return docRead(u);
    if (isRtf(u)) return rtfText(u);
    return hawaBytesText(u);
  }

  /* ---------- PDF ---------- */
  async function hawaInflate(bytes) {
    const ds = new DecompressionStream('deflate');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  function ascii85(u) {
    const s = hawaBytesLatin(u).replace(/\s+/g, '');
    const end = s.indexOf('~>'); const t = end >= 0 ? s.slice(0, end) : s;
    const out = []; let grp = [], z = 0;
    for (const ch of t) {
      if (ch === 'z' && !grp.length) { out.push(0, 0, 0, 0); continue; }
      grp.push(ch.charCodeAt(0) - 33);
      if (grp.length === 5) { let v = 0; for (const g of grp) v = v * 85 + g; out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); grp = []; }
    }
    if (grp.length > 1) { const n = grp.length; while (grp.length < 5) grp.push(84); let v = 0; for (const g of grp) v = v * 85 + g; const b = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; out.push(...b.slice(0, n - 1)); }
    return Uint8Array.from(out);
  }
  function asciiHex(u) {
    const s = hawaBytesLatin(u).replace(/[^0-9A-Fa-f>]/g, '');
    const e = s.indexOf('>'); const t = e >= 0 ? s.slice(0, e) : s;
    const out = []; for (let i = 0; i < t.length; i += 2) out.push(parseInt((t.substr(i, 2) + '0').slice(0, 2), 16));
    return Uint8Array.from(out);
  }
  /* باحث قيم PDF بسيط: dict / array / name / number / ref / string */
  function pdfParse(s, i) {
    const ws = /[\s\0]/;
    const skip = () => { for (;;) { while (i < s.length && ws.test(s[i])) i++; if (s[i] === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; } else break; } };
    const val = () => {
      skip();
      const c = s[i];
      if (c === '<' && s[i + 1] === '<') {
        i += 2; const d = {};
        for (;;) { skip(); if (s[i] === '>' && s[i + 1] === '>') { i += 2; break; } if (i >= s.length) break; const k = val(); if (typeof k !== 'string' || k[0] !== '/') continue; d[k.slice(1)] = val(); }
        return d;
      }
      if (c === '[') { i++; const a = []; for (;;) { skip(); if (s[i] === ']') { i++; break; } if (i >= s.length) break; a.push(val()); } return a; }
      if (c === '/') { let j = i + 1; while (j < s.length && !/[\s\/\[\]<>()%]/.test(s[j])) j++; const n = s.slice(i, j); i = j; return n; }
      if (c === '(') { let d = 1, j = i + 1, o = ''; while (j < s.length && d) { const ch = s[j]; if (ch === '\\') { o += s[j] + s[j + 1]; j += 2; continue; } if (ch === '(') d++; else if (ch === ')') { d--; if (!d) break; } o += ch; j++; } i = j + 1; return { s: o }; }
      if (c === '<') { const e = s.indexOf('>', i); const h = s.slice(i + 1, e); i = e + 1; return { h: h.replace(/\s+/g, '') }; }
      const m = /^(\d+)\s+(\d+)\s+R(?![A-Za-z])/.exec(s.substr(i, 40));
      if (m) { i += m[0].length; return { r: +m[1] }; }
      const m2 = /^[+-]?(\d+\.?\d*|\.\d+)/.exec(s.substr(i, 40));
      if (m2) { i += m2[0].length; return parseFloat(m2[0]); }
      const m3 = /^[A-Za-z]+/.exec(s.substr(i, 12));
      if (m3) { i += m3[0].length; return m3[0] === 'true' ? true : (m3[0] === 'false' ? false : null); }
      i++; return null;
    };
    const v = val();
    return v;
  }
  function parseCMap(txt) {
    const map = {}; let width = 1;
    const hex2str = (h) => { let o = ''; for (let k = 0; k + 3 < h.length + 1; k += 4) o += String.fromCharCode(parseInt(h.substr(k, 4), 16)); return o; };
    let m;
    const reChar = /beginbfchar([\s\S]*?)endbfchar/g;
    while ((m = reChar.exec(txt))) {
      const re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]*)>/g; let p;
      while ((p = re.exec(m[1]))) { if (p[1].length > 2) width = 2; map[parseInt(p[1], 16)] = hex2str(p[2].length % 4 ? ('00' + p[2]).slice(-Math.ceil(p[2].length / 4) * 4) : p[2]); }
    }
    const reRange = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = reRange.exec(txt))) {
      const re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(\[[^\]]*\]|<[0-9A-Fa-f]*>)/g; let p;
      while ((p = re.exec(m[1]))) {
        if (p[1].length > 2) width = 2;
        const lo = parseInt(p[1], 16), hi = parseInt(p[2], 16);
        if (p[3][0] === '[') {
          const items = p[3].match(/<([0-9A-Fa-f]*)>/g) || [];
          items.forEach((h, k) => { if (lo + k <= hi) map[lo + k] = hex2str(h.slice(1, -1)); });
        } else {
          const base = p[3].slice(1, -1);
          const bc = parseInt(base.slice(-4) || '0', 16); const pre = base.slice(0, -4);
          for (let c = lo; c <= hi && c - lo < 65536; c++) map[c] = hex2str(pre) + String.fromCharCode(bc + (c - lo));
        }
      }
    }
    return { map, width };
  }
  function pdfUnescape(s) {
    return s.replace(/\\([0-7]{1,3}|\r\n|[\s\S])/g, (m, c) => {
      if (/^[0-7]/.test(c)) return String.fromCharCode(parseInt(c, 8) & 255);
      if (c === '\r\n' || c === '\n' || c === '\r') return '';
      return ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[c] || c;
    });
  }
  async function hawaPdfText(input) {
    const u = hawaDataUrlBytes(input);
    if (!u) return '';
    const s = hawaBytesLatin(u);
    const objs = {};   /* num -> {dict:string, s0, s1} */
    const re = /(\d+)\s+(\d+)\s+obj\b/g;
    let m;
    while ((m = re.exec(s))) {
      const num = +m[1];
      const start = m.index + m[0].length;
      const si = s.indexOf('stream', start), ee = s.indexOf('endobj', start);
      if (si >= 0 && (ee < 0 || si < ee) && s.slice(start, si).indexOf('<<') >= 0 && s[si - 1] !== 'd') {
        const dict = s.slice(start, si);
        let b0 = si + 6; if (s[b0] === '\r') b0++; if (s[b0] === '\n') b0++;
        const ei = s.indexOf('endstream', b0);
        let b1 = ei < 0 ? s.length : ei;
        const lm = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
        if (lm && b0 + (+lm[1]) <= b1 + 2 && b0 + (+lm[1]) <= s.length && s.substr(b0 + (+lm[1]), 12).replace(/\s+/g, '').indexOf('endstream') === 0) b1 = b0 + (+lm[1]);
        else while (b1 > b0 && (u[b1 - 1] === 10 || u[b1 - 1] === 13) ) b1--;
        objs[num] = { dict, s0: b0, s1: b1 };
        re.lastIndex = ei < 0 ? s.length : ei + 9;
      } else {
        objs[num] = { dict: s.slice(start, ee < 0 ? s.length : ee) };
        re.lastIndex = ee < 0 ? s.length : ee + 6;
      }
    }
    const streamCache = {};
    const getStream = async (num) => {
      if (streamCache[num] !== undefined) return streamCache[num];
      const o = objs[num];
      if (!o || o.s0 == null) return (streamCache[num] = null);
      const d = pdfParse(o.dict, o.dict.indexOf('<<')) || {};
      let f = d.Filter; f = Array.isArray(f) ? f : (f ? [f] : []);
      let data = u.subarray(o.s0, o.s1);
      try {
        for (const fl of f) {
          const name = typeof fl === 'object' && fl && fl.r ? '' : String(fl);
          if (name === '/FlateDecode' || name === '/Fl') {
            try { data = await hawaInflate(data); } catch (_) { data = await hawaInflate(data.subarray(0, Math.max(0, data.length - 1))); }
          } else if (name === '/ASCII85Decode' || name === '/A85') data = ascii85(data);
          else if (name === '/ASCIIHexDecode' || name === '/AHx') data = asciiHex(data);
          else if (name) { data = null; break; }
        }
      } catch (_) { data = null; }
      return (streamCache[num] = data);
    };
    /* ObjStm: كائنات مضغوطة جوه ستريم */
    for (const k of Object.keys(objs)) {
      const o = objs[k];
      if (o.s0 != null && /\/Type\s*\/ObjStm/.test(o.dict)) {
        const d = pdfParse(o.dict, o.dict.indexOf('<<')) || {};
        const data = await getStream(+k);
        if (!data) continue;
        const t = hawaBytesLatin(data);
        const first = +d.First || 0, n = +d.N || 0;
        const nums = (t.slice(0, first).match(/\d+/g) || []).map(Number);
        for (let q = 0; q < n; q++) {
          const num = nums[q * 2], off = nums[q * 2 + 1];
          const end = q + 1 < n ? nums[(q + 1) * 2 + 1] : t.length - first;
          if (num != null && !objs[num]) objs[num] = { dict: t.slice(first + off, first + end) };
        }
      }
    }
    const objVal = (num) => { const o = objs[num]; if (!o) return null; const at = o.dict.search(/<<|\[|\//); return at < 0 ? null : pdfParse(o.dict, at); };
    const R = (v, depth) => { depth = depth || 0; while (v && typeof v === 'object' && v.r != null && depth++ < 8) v = objVal(v.r); return v; };
    const cmaps = {};
    const cmapOfFont = async (fontRef) => {
      const fd = R(fontRef);
      if (!fd || typeof fd !== 'object') return null;
      const key = fontRef && fontRef.r != null ? fontRef.r : null;
      if (key != null && cmaps[key] !== undefined) return cmaps[key];
      let res = null;
      let tu = fd.ToUnicode;
      if (tu && tu.r != null) {
        const data = await getStream(tu.r);
        if (data) { res = parseCMap(hawaBytesLatin(data)); if (/Type0/.test(String(fd.Subtype)) ) res.width = 2; }
      } else if (/Type0/.test(String(fd.Subtype))) res = { map: {}, width: 2, identity: true };
      if (key != null) cmaps[key] = res;
      return res;
    };
    /* الصفحات بالترتيب من شجرة /Pages */
    const pages = [];
    const walkPages = (node, inh, depth) => {
      node = R(node);
      if (!node || typeof node !== 'object' || depth > 40) return;
      const res = node.Resources !== undefined ? node.Resources : inh;
      if (String(node.Type) === '/Pages' || node.Kids) { (node.Kids || []).forEach(k => walkPages(k, res, depth + 1)); }
      else pages.push({ node, res });
    };
    let rootRef = null;
    const rm = [...s.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)]; if (rm.length) rootRef = { r: +rm[rm.length - 1][1] };
    const cat = rootRef ? R(rootRef) : null;
    if (cat && cat.Pages) walkPages(cat.Pages, null, 0);
    if (!pages.length) { Object.keys(objs).map(Number).sort((a, b) => a - b).forEach(n => { const v = objVal(n); if (v && typeof v === 'object' && String(v.Type) === '/Page') pages.push({ node: v, res: v.Resources }); }); }
    const all = [];
    const handleStream = async (data, fonts) => {
      const t = hawaBytesLatin(data);
      let out = '';
      let cur = null, lastName = '', nums = [], inArr = false;
      let x = 0, y = 0, lx = null, ly = null, tlx = 0, tly = 0, lead = 0;
      let pendingBreak = false, pendingGap = false;
      const emit = (str) => {
        if (!str) return;
        if (pendingBreak && out && !/\n$/.test(out)) out += '\n';
        else if (pendingGap && out && !/[\s\n]$/.test(out) && !/^\s/.test(str)) out += ' ';
        pendingBreak = false; pendingGap = false;
        out += str;
      };
      const decode = (raw) => {
        if (cur && cur.map) {
          const w = cur.width || 1; let o = '';
          if (w === 2 || (raw.length % 2 === 0 && cur.identity)) {
            for (let k = 0; k + 1 < raw.length; k += 2) { const code = (raw.charCodeAt(k) << 8) | raw.charCodeAt(k + 1); const ch = cur.map[code]; o += ch != null ? ch : (cur.identity ? '' : ''); }
            return o;
          }
          for (let k = 0; k < raw.length; k++) { const ch = cur.map[raw.charCodeAt(k)]; o += ch != null ? ch : raw[k]; }
          return o;
        }
        return raw;
      };
      const moveTo = (nx, ny) => {
        if (ly !== null && Math.abs(ny - ly) > 0.5) pendingBreak = true;
        else if (lx !== null && nx !== lx) pendingGap = true;
        lx = nx; ly = ny;
      };
      let i = 0; const n = t.length;
      while (i < n) {
        const c = t[i];
        if (c <= ' ') { i++; continue; }
        if (c === '%') { while (i < n && t[i] !== '\n' && t[i] !== '\r') i++; continue; }
        if (c === '(') {
          let d = 1, j = i + 1;
          while (j < n && d) { const ch = t[j]; if (ch === '\\') { j += 2; continue; } if (ch === '(') d++; else if (ch === ')') d--; j++; }
          const raw = pdfUnescape(t.slice(i + 1, j - 1));
          emit(decode(raw)); i = j; continue;
        }
        if (c === '<') {
          if (t[i + 1] === '<') { i += 2; continue; }
          const e = t.indexOf('>', i); if (e < 0) break;
          let h = t.slice(i + 1, e).replace(/\s+/g, ''); if (h.length % 2) h += '0';
          let raw = ''; for (let k = 0; k < h.length; k += 2) raw += String.fromCharCode(parseInt(h.substr(k, 2), 16));
          emit(decode(raw)); i = e + 1; continue;
        }
        if (c === '>') { i++; continue; }
        if (c === '[') { inArr = true; i++; continue; }
        if (c === ']') { inArr = false; i++; continue; }
        if (c === '/') {
          let j = i + 1; while (j < n && !/[\s\/\[\]<>()%]/.test(t[j])) j++;
          lastName = t.slice(i, j); i = j; continue;
        }
        const nm = /^[+-]?(\d+\.?\d*|\.\d+)/.exec(t.substr(i, 24));
        if (nm) {
          const v = parseFloat(nm[0]); i += nm[0].length;
          if (inArr) { if (v < -250) pendingGap = true; } else nums.push(v);
          continue;
        }
        let j = i; while (j < n && /[A-Za-z*'"0-9]/.test(t[j])) j++;
        if (j === i) { i++; continue; }
        const op = t.slice(i, j); i = j;
        if (op === 'BI') { const ei = t.indexOf('EI', i); i = ei < 0 ? n : ei + 2; nums = []; continue; }
        if (op === 'Tf') { cur = fonts[lastName] || null; }
        else if (op === 'BT') { x = 0; y = 0; tlx = 0; tly = 0; }
        else if (op === 'Tm' && nums.length >= 6) { tlx = x = nums[4]; tly = y = nums[5]; moveTo(x, y); }
        else if ((op === 'Td' || op === 'TD') && nums.length >= 2) { tlx += nums[0]; tly += nums[1]; x = tlx; y = tly; if (op === 'TD') lead = -nums[1]; moveTo(x, y); }
        else if (op === 'T*') { tly -= lead || 12; y = tly; x = tlx; moveTo(x, y); }
        else if (op === 'TL' && nums.length) lead = nums[0];
        else if (op === "'" || op === '"') { pendingBreak = true; }
        else if (op === 'ET') { pendingGap = true; }
        nums = [];
      }
      return out;
    };
    for (const pg of pages) {
      const res = R(pg.res) || {};
      const fontDict = R(res.Font) || {};
      const fonts = {};
      for (const k of Object.keys(fontDict)) fonts['/' + k] = await cmapOfFont(fontDict[k]);
      let cs = R(pg.node.Contents);
      const refs = Array.isArray(pg.node.Contents) ? pg.node.Contents : [pg.node.Contents];
      let txt = '';
      for (const r of refs) {
        if (!r || r.r == null) continue;
        const data = await getStream(r.r);
        if (data) txt += (await handleStream(data, fonts)) + '\n';
      }
      if (txt.trim()) all.push(txt.trim());
    }
    if (!all.length) {
      /* احتياطي: أي content stream تايه (ملفات من غير شجرة صفحات سليمة) */
      for (const k of Object.keys(objs)) {
        const o = objs[k];
        if (o.s0 == null || /\/(Image|XObject|Font|ObjStm|XRef|Metadata|FontFile)/.test(o.dict)) continue;
        const data = await getStream(+k);
        if (data) { const t = await handleStream(data, {}); if (/\S/.test(t)) all.push(t.trim()); }
      }
    }
    const fixBidi = (line) => {
      const ar = (line.match(/[\u0600-\u06FF\uFB50-\uFEFF]/g) || []).length;
      if (ar < 2 || ar < line.replace(/[\s\d\W]/g, '').length / 2) return line;
      /* PDF بيخزّن العربي بترتيب بصري (معكوس) — نعكس السطر ونرجّع الكلمات اللاتينية/الأرقام زي ما هي */
      return Array.from(line).reverse().join('').replace(/[A-Za-z0-9][A-Za-z0-9.,:\-_@\/]*/g, w => Array.from(w).reverse().join(''));
    };
    return all.join('\n\n').split('\n').map(fixBidi).join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* قراءة تلقائية حسب المحتوى: ترجّع {kind, text|sheets} */
  async function hawaMediaAutoRead(input, name) {
    const u = hawaDataUrlBytes(input);
    if (!u) return null;
    if (isPdf(u)) return { kind: 'pdf', text: await hawaPdfText(u) };
    if (isZip(u)) {
      const zip = await hawaZip(u);
      if (zip.file('xl/workbook.xml')) return { kind: 'excel', sheets: await xlsxRead(zip) };
      if (zip.file('word/document.xml')) return { kind: 'word', text: await docxText(zip) };
      if (zip.file('content.xml')) {
        const mt = zip.file('mimetype') ? (await zip.file('mimetype').async('string')) : '';
        if (/spreadsheet/.test(mt)) return { kind: 'excel', sheets: await odsRead(zip) };
        return { kind: 'word', text: await odtText(zip) };
      }
      return { kind: 'zip', files: Object.keys(zip.files) };
    }
    if (isOle(u)) {
      const cfb = cfbParse(u);
      if (cfb.stream('WordDocument')) return { kind: 'word', text: docRead(u) };
      return { kind: 'excel', sheets: xlsRead(u) };
    }
    if (isRtf(u)) return { kind: 'word', text: rtfText(u) };
    const txt = hawaBytesText(u);
    if (/\.(csv|tsv)$/i.test(String(name || ''))) return { kind: 'excel', sheets: [{ name: 'Sheet1', rows: hawaCsvParse(txt) }] };
    return { kind: 'text', text: txt };
  }

  G.hawaDataUrlBytes = hawaDataUrlBytes;
  G.hawaBytesLatin = hawaBytesLatin;
  G.hawaBytesText = hawaBytesText;
  G.hawaZip = hawaZip;
  G.hawaCsvParse = hawaCsvParse;
  G.hawaXlsxRead = hawaXlsxRead;
  G.hawaDocxText = hawaDocxText;
  G.hawaPdfText = hawaPdfText;
  G.hawaMediaAutoRead = hawaMediaAutoRead;
})(typeof window !== 'undefined' ? window : globalThis);
