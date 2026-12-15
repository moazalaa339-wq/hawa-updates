'use strict';
/* hawa-doc-viewer.js (v2.89.86) — عرض PDF / Word / Excel بشكلهم الحقيقي جوه أي عنصر مع التالي والسابق.
   const v = await Game.media.viewer(div, P.file, {title:'...'});  v.next(); v.prev(); v.go(3); v.destroy(); */
(function (G) {
  const loading = {};
  const here = (document.currentScript && document.currentScript.src) || location.href;
  function load(file) {
    return loading[file] || (loading[file] = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = new URL(file, here).href;
      s.onload = ok;
      s.onerror = () => { delete loading[file]; no(new Error('ملف ناقص: ' + file)); };
      document.head.appendChild(s);
    }));
  }
  const clean = (html, doc) => {
    const t = doc.createElement('template'); t.innerHTML = html;
    t.content.querySelectorAll('script,iframe,object,embed').forEach(n => n.remove());
    t.content.querySelectorAll('*').forEach(n => {
      for (const a of Array.from(n.attributes))
        if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name);
    });
    t.content.querySelectorAll('a').forEach(a => a.removeAttribute('href'));
    return t.content;
  };
  const CSS = '.hdv-paper{background:#fff;color:#111;margin:0 auto;padding:22px;box-sizing:border-box;width:100%;max-width:820px;min-height:100%;font:15px/1.7 "Segoe UI",Tahoma,Arial,sans-serif;overflow-wrap:anywhere}'
    + '.hdv-paper table{border-collapse:collapse;max-width:100%;margin:6px 0}.hdv-paper td,.hdv-paper th{border:1px solid #999;padding:3px 8px;text-align:start;vertical-align:top}'
    + '.hdv-paper th{background:#eee}.hdv-paper img{max-width:100%;height:auto}.hdv-paper p{margin:0 0 8px}';

  async function create(host, input, opt) {
    opt = opt || {};
    if (!host) throw new Error('viewer: مفيش عنصر للعرض');
    const doc = host.ownerDocument;
    if (host.__hdv) host.__hdv.destroy();
    const mk = (tag, css, text) => { const e = doc.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
    const wrap = mk('div', 'display:flex;flex-direction:column;width:100%;height:100%;min-height:0;background:#1b1726;color:#fff;font-family:Tahoma,Arial,sans-serif;direction:rtl');
    const style = mk('style', '', CSS);
    const title = mk('div', 'padding:7px 10px;font-weight:bold;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', opt.title || '');
    const body = mk('div', 'flex:1;min-height:0;overflow:auto;background:#4a4658;padding:8px;direction:ltr;touch-action:auto');
    const nav = mk('div', 'display:flex;gap:10px;align-items:center;justify-content:center;padding:8px');
    const btnCss = 'padding:9px 20px;border:0;border-radius:8px;background:#7c4dff;color:#fff;font-weight:bold;font-size:14px;cursor:pointer';
    const bBack = mk('button', btnCss, '→ السابق'), bNext = mk('button', btnCss, 'التالي ←'), label = mk('span', 'min-width:90px;text-align:center;direction:ltr', '...');
    bBack.type = bNext.type = 'button';
    nav.append(bBack, label, bNext);
    wrap.append(style, title, body, nav);
    host.textContent = ''; host.appendChild(wrap);

    let page = 0, total = 0, dead = false, seq = 0, task = null, pdf = null, draw = null, ro = null, timer = 0;
    const msg = (t) => { body.textContent = ''; const d = mk('div', 'color:#fff;text-align:center;padding:30px;direction:rtl', t); body.appendChild(d); };
    async function go(n) {
      if (dead || !total) return;
      page = Math.max(0, Math.min(total - 1, n | 0));
      label.textContent = (page + 1) + ' / ' + total;
      bBack.disabled = page === 0; bNext.disabled = page === total - 1;
      bBack.style.opacity = bBack.disabled ? .4 : 1; bNext.style.opacity = bNext.disabled ? .4 : 1;
      const my = ++seq;
      try { await draw(page, my); } catch (e) { if (my === seq && !dead && !/cancel/i.test(e && e.name)) msg('تعذر عرض الصفحة: ' + e.message); }
    }
    const api = {
      next: () => go(page + 1), prev: () => go(page - 1), go: (n) => go(n - 1),
      get page() { return page + 1; }, get total() { return total; },
      destroy() {
        dead = true; clearTimeout(timer);
        try { ro && ro.disconnect(); } catch (_) {}
        try { task && task.cancel(); } catch (_) {}
        try { pdf && pdf.destroy(); } catch (_) {}
        wrap.remove(); if (host.__hdv === api) host.__hdv = null;
      }
    };
    host.__hdv = api;
    bBack.onclick = () => api.prev(); bNext.onclick = () => api.next();

    const paper = (content) => {
      const p = mk('div'); p.className = 'hdv-paper'; p.appendChild(content);
      p.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,td,th').forEach(e => e.setAttribute('dir', 'auto'));
      return p;
    };
    /* تقسيم المحتوى لصفحات بعدد الحروف (الفقرة/الجدول مش بيتقطع) */
    const paginate = (nodes) => {
      const pages = []; let cur = [], size = 0;
      for (const n of nodes) {
        const w = (n.textContent || '').length + 60 + (n.querySelectorAll ? n.querySelectorAll('img').length * 700 + n.querySelectorAll('tr').length * 60 : 0);
        if (cur.length && size + w > 1500) { pages.push(cur); cur = []; size = 0; }
        cur.push(n); size += w;
      }
      if (cur.length) pages.push(cur);
      return pages;
    };
    const showNodes = (pages) => {
      total = pages.length;
      draw = async (i) => {
        const f = doc.createDocumentFragment(); pages[i].forEach(n => f.appendChild(n.cloneNode(true)));
        const p = paper(f);
        const ar = (p.textContent.match(/[\u0600-\u06FF]/g) || []).length, en = (p.textContent.match(/[A-Za-z]/g) || []).length;
        p.dir = ar > en ? 'rtl' : 'ltr';
        body.textContent = ''; body.appendChild(p); body.scrollTop = 0;
      };
    };

    try {
      msg('جاري فتح الملف...');
      const media = G.hawaMediaApi && G.hawaMediaApi();
      const bytes = input instanceof Uint8Array ? input : (media ? media.bytes(input) : G.hawaDataUrlBytes(input));
      if (!bytes || !bytes.length) { msg('لم يتم اختيار ملف — ارفعه من البارامترات'); label.textContent = '0 / 0'; return api; }
      const head = G.hawaBytesLatin(bytes.subarray(0, 1024));
      if (head.indexOf('%PDF') >= 0) {
        await load('hawa-pdf.min.js'); await load('hawa-pdf.worker.min.js');
        pdf = await G.pdfjsLib.getDocument({ data: bytes.slice(), ownerDocument: doc, isEvalSupported: false }).promise;
        total = pdf.numPages;
        draw = async (i, my) => {
          const pg = await pdf.getPage(i + 1);
          if (my !== seq || dead) return;
          const base = pg.getViewport({ scale: 1 });
          const width = Math.max(160, body.clientWidth - 18);
          const vp = pg.getViewport({ scale: width / base.width });
          const dpr = Math.min(2, (doc.defaultView && doc.defaultView.devicePixelRatio) || 1);
          const c = mk('canvas', 'display:block;margin:0 auto;background:#fff;width:' + Math.floor(vp.width) + 'px;height:' + Math.floor(vp.height) + 'px');
          c.width = Math.floor(vp.width * dpr); c.height = Math.floor(vp.height * dpr);
          try { task && task.cancel(); } catch (_) {}
          task = pg.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
          await task.promise;
          if (my !== seq || dead) return;
          body.textContent = ''; body.appendChild(c); body.scrollTop = 0;
        };
        if (typeof ResizeObserver === 'function') {
          let last = body.clientWidth;
          ro = new ResizeObserver(() => {
            if (Math.abs(body.clientWidth - last) < 24) return;
            last = body.clientWidth; clearTimeout(timer); timer = setTimeout(() => go(page), 150);
          });
          ro.observe(body);
        }
      } else {
        const info = await G.hawaMediaAutoRead(bytes, media ? media.label(input) : '');
        let isDocx = false;
        if (info.kind === 'word' && bytes[0] === 0x50 && bytes[1] === 0x4B) isDocx = !!(await G.hawaZip(bytes)).file('word/document.xml');
        if (isDocx) {
          await load('hawa-mammoth.min.js');
          const r = await G.mammoth.convertToHtml({ arrayBuffer: bytes.slice().buffer });
          showNodes(paginate(Array.from(clean(r.value, doc).childNodes)));
        } else if (info.kind === 'excel') {
          const pages = [];
          for (const sh of info.sheets) {
            const rows = sh.rows || [];
            const cols = rows.reduce((m, r) => Math.max(m, (r || []).length), 0);
            for (let at = 0; at === 0 || at < rows.length; at += 25) {
              const t = mk('table'), h = mk('h3', '', sh.name || '');
              rows.slice(at, at + 25).forEach(r => {
                const tr = t.insertRow();
                for (let c = 0; c < cols; c++) { const td = tr.insertCell(); td.textContent = r && r[c] != null ? r[c] : ''; }
              });
              pages.push([h, t]);
            }
          }
          showNodes(pages);
        } else if (info.text != null) {
          showNodes(paginate(String(info.text).split('\n').map(l => mk('p', '', l || '\u00a0'))));
        } else throw new Error('نوع الملف غير مدعوم للعرض');
      }
      if (dead) return api;
      if (!total) { msg('الملف فاضي'); return api; }
      await go(0);
    } catch (e) { if (!dead) msg('تعذر فتح الملف: ' + (e && e.message || e)); }
    return api;
  }
  G.HawaDocViewer = { create };
})(window);
