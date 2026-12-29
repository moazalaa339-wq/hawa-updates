/* =====================================================================
   استوديو إنشاء الشخصيات — Hawa Character Studio (v2.89.78)
   - نافذة مستقلة: منصة فاضية + «⬇ تحميل تلقائي» (فوق يمين) = ملف شامل للـ AI
   - «⬆ رفع ملف الشخصية» → الشخصية تظهر وتتلف، ونافذة بارامترات بكل المتغيرات وتتعدل مباشرة
   - عرض الأنيميشن (نصف الشاشة يمين): وقوف / مشي / جري / قفز — اضغط تاني للإلغاء
   - </> تعديل كود الملف المرفوع · 💾 حفظ · 📤 تصدير (قسم البرمجة / كائن برمجي)
   - الحفظ: <مجلد المشروع>/characters creator/<اسم الشخصية>/character.js + character.json
   ملف الشخصية (اللي الـ AI بيكتبه):  const HAWA_CHARACTER = { name, params:[...], build(T,P), animate(rig,dt,s,P) };
   ===================================================================== */
(function () {
  'use strict';
  if (window.HawaCharStudio) return;
  const T = window.THREE;
  const DIR = 'characters creator';
  const FORMAT = 'hawa-character-v1';
  const LS_KEY = 'hawa-chars-creator-fallback';
  const B = () => window.HawaEngineBridge || null;
  const HC = () => window.HawaChars || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function ask(m) { try { if (window.HawaUI && HawaUI.confirm) return !!(await HawaUI.confirm(m)); } catch (_) {} try { return window.confirm(m); } catch (_) { return true; } }
  const tip = t => { try { (HC().tipOk || (x => console.log(x)))(t); } catch (_) {} };
  /* قالب شخصية فاضية: بيتفتح في محرر الكود لما تعمل شخصية جديدة من الكود */
  const TEMPLATE_CODE = `// شخصية جديدة — عدّل الكود واضغط «تطبيق»
const HAWA_CHARACTER = {
  name: 'شخصيتي',
  params: [
    { key: 'color', label: 'لون الجسم', group: 'الشكل', type: 'color', value: '#7c5cff' },
    { key: 'size', label: 'حجم الكرة', group: 'الشكل', type: 'number', value: 0.5, min: 0.2, max: 1.5, step: 0.05 }
  ],
  build(T, P) {
    const root = new T.Group();
    const body = new T.Mesh(new T.SphereGeometry(P.size, 24, 18), new T.MeshToonMaterial({ color: P.color }));
    body.position.y = P.size;
    root.add(body);
    return { root, joints: {} };
  },
  animate(rig, dt, s, P) {}
};`;

  /* ------------------------------------------------------------------ تخزين */
  function safeName(n) {
    let s = String(n == null ? '' : n).replace(/[\\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/g, '');
    s = Array.from(s).slice(0, 80).join('').trim();
    return s || 'شخصية';
  }
  async function rootDir(create) {
    const b = B(); const h = b && b.projectDir ? b.projectDir() : null;
    if (!h || !h.getDirectoryHandle) return null;
    try { return await h.getDirectoryHandle(DIR, { create: !!create }); } catch (_) { return null; }
  }
  async function wText(dir, name, text) { const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close(); }
  async function rText(dir, name) { const fh = await dir.getFileHandle(name); return (await fh.getFile()).text(); }
  function lsAll() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]') || []; } catch (_) { return []; } }
  function lsPut(list) { try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (_) {} }

  const Store = {
    async list() {
      const top = await rootDir(true);
      if (!top) return lsAll();
      const out = [];
      try {
        for await (const [nm, ent] of top.entries()) {
          if (!ent || ent.kind !== 'directory') continue;
          try {
            const meta = JSON.parse(await rText(ent, 'character.json'));
            if (!meta || meta.format !== FORMAT) continue;
            let code = ''; try { code = await rText(ent, 'character.js'); } catch (_) { code = meta.code || ''; }
            out.push({ id: meta.id || nm, name: meta.name || nm, folder: nm, values: meta.values || {}, updated: meta.updated || 0, code });
          } catch (_) {}
        }
      } catch (e) { console.warn('[CharStudio] list', e); }
      out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      return out;
    },
    async save(ch) {
      ch.updated = Date.now();
      const top = await rootDir(true);
      if (!top) { const l = lsAll().filter(x => x.id !== ch.id); l.unshift(ch); lsPut(l); return 'local'; }
      /* المجلد ده للشخصية دي بس: لو موجود وبيخص شخصية تانية (نفس الاسم) بنضيف رقم عشان ما نكتبش فوقها */
      let folder = ch.folder && ch.folderName === ch.name ? ch.folder : safeName(ch.name);
      if (!(ch.folder && folder === ch.folder)) {
        const base = folder; let n = 2;
        for (;;) {
          let owner = null;
          try { const ex = await top.getDirectoryHandle(folder); owner = JSON.parse(await rText(ex, 'character.json')).id; } catch (_) { break; }
          if (owner === ch.id) break;
          folder = base + ' (' + (n++) + ')';
        }
      }
      const d = await top.getDirectoryHandle(folder, { create: true });
      await wText(d, 'character.js', ch.code || '');
      await wText(d, 'character.json', JSON.stringify({ format: FORMAT, id: ch.id, name: ch.name, values: ch.values || {}, updated: ch.updated }, null, 2));
      ch.folder = folder; ch.folderName = ch.name;
      return 'folder';
    },
    async remove(ch) {
      const top = await rootDir(false);
      if (!top) { lsPut(lsAll().filter(x => x.id !== ch.id)); return; }
      try { await top.removeEntry(ch.folder || safeName(ch.name), { recursive: true }); } catch (e) {
        try { const d = await top.getDirectoryHandle(ch.folder); await wText(d, 'character.json', JSON.stringify({ format: 'deleted' })); } catch (_) {}
      }
    }
  };

  /* ------------------------------------------------------------------ تشغيل ملف الشخصية */
  function extractCore(code) {
    code = String(code || '');
    const a = code.indexOf('\n/*@HC_BEGIN*/\n'), b = code.lastIndexOf('\n/*@HC_END*/');
    if (a >= 0 && b > a) return code.slice(a + 15, b).trim();
    const fence = /```(?:js|javascript)?\s*([\s\S]*?)```/i.exec(code);
    if (fence && /HAWA_CHARACTER/.test(fence[1])) return fence[1].trim();
    return code.trim();
  }
  /* القيم المحفوظة جوه ملف متصدّر قبل كده (Game.defineParams([...]) بالقيم الحالية) */
  function valuesFromExport(code) {
    try {
      const m = /Game\s*\.\s*defineParams\s*\(\s*(\[[\s\S]*?\])\s*\)\s*;\s*\n\/\*@HC_BEGIN\*\//.exec(String(code || ''));
      if (!m) return null;
      const arr = JSON.parse(m[1]); const o = {};
      arr.forEach(p => { if (p && p.key) o[p.key] = p.value; });
      return o;
    } catch (_) { return null; }
  }
  /* حالات الحركة: الافتراضي 3 حركات + وقوف. الشخصية تقدر تعرّف modes خاصة بيها (طيران، زحف...) والأزرار بتتعمل منها أوتوماتيك */
  const DEF_MODES = [
    { id: 'walk', label: 'مشي', icon: '🚶', moving: true, speed: 2.2 },
    { id: 'run', label: 'جري', icon: '🏃', moving: true, run: true, speed: 6 },
    { id: 'jump', label: 'قفز', icon: '🦘', air: true, hop: true }
  ];
  /* تحذير: لو جزء من الشكل بيكبر لوحده وقت الحركة (زي جفن بقيمة scale مطلقة) */
  let strayOn = false, strayUntil = 0;
  const ID_RE = /^[a-z][a-z0-9_]{0,23}$/;
  const ea = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function normModes(list) {
    if (!Array.isArray(list)) return null;
    const out = [], seen = {};
    list.forEach(m => {
      if (!m || typeof m.id !== 'string' || !ID_RE.test(m.id) || m.id === 'idle' || seen[m.id]) return;
      seen[m.id] = 1;
      out.push({ id: m.id, label: String(m.label || m.id).slice(0, 20), icon: String(m.icon || '✦').slice(0, 4),
        moving: !!m.moving, run: !!m.run, air: !!m.air, hop: !!m.hop,
        speed: typeof m.speed === 'number' ? m.speed : null, phase: typeof m.phase === 'number' ? m.phase : null });
    });
    return out.length ? out : null;
  }
  function barModes(def) { return [{ id: 'idle', label: 'وقوف', icon: '🧍' }].concat((def && def.modes) || DEF_MODES); }
  function curMode() { const L = barModes(cur && cur.def); return L.find(m => m.id === anim) || L[0]; }
  function renderAnimBar() {
    const el = document.getElementById('hcsAnim'); if (!el) return;
    el.innerHTML = barModes(cur && cur.def).map(m => '<button type="button" data-a="' + ea(m.id) + '"' + (m.id === anim ? ' class="on"' : '') + ' title="' + ea(m.label) + '">' + m.icon + '<span>' + ea(m.label) + '</span></button>').join('');
  }
  /* الكاميرا (الشخص الثالث): المسافة بتتظبط على طول الشخصية */
  function camDist(h) { return Math.max(3, Math.min(14, h * 2.4 + 2.4)); }

  function compile(code) {
    /* v2.89.78: مقياس الحجم الكلي — بيتحقن لكل شخصية عشان تقدر تكبّرها أو تصغّرها بحرية */
    const core = extractCore(code);
    if (!/HAWA_CHARACTER/.test(core)) throw new Error('الملف مفيهوش HAWA_CHARACTER — ابعت التلقائي للـ AI وخليه يكتب الملف بالشكل ده');
    const mock = { THREE: T, params: {}, onUpdate() {}, onStart() {}, defineParams() {}, say() {}, player: { getJoint() { return null; } } };
    const fn = new Function('THREE', 'Game', 'game', core + '\n;return (typeof HAWA_CHARACTER !== "undefined") ? HAWA_CHARACTER : null;');
    const def = fn(T, mock, mock);
    if (!def || typeof def.build !== 'function') throw new Error('HAWA_CHARACTER لازم يكون فيه build(T, P)');
    if (!Array.isArray(def.params)) def.params = [];
    def.modes = normModes(def.modes);
    if (!def.params.some(p => p && p.key === '__hawaScale')) def.params.unshift({ key: '__hawaScale', label: 'مقياس الحجم الكلي (تكبير / تصغير)', group: 'الحجم', type: 'number', value: 1, min: 0.3, max: 4, step: 0.05 });
    return { def, core };
  }
  function defaults(def) { const o = {}; (def.params || []).forEach(p => { if (p && p.key) o[p.key] = p.value; }); return o; }

  /* ------------------------------------------------------------------ الحالة */
  let root = null, st = null, active = false, raf = 0, yaw = 0.4, pitchCam = 0, dist = 0, drag = null;
  let cur = null; // {id,name,code,core,def,values,folder}
  let rig = null, anim = 'idle', animT = 0, phase = 0, rebuildTimer = 0, dirty = false, saved = [];
  let pinch = null;

  function ensureDom() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'hcsRoot';
    root.innerHTML =
      '<header class="hcs-top">'
      + '<button type="button" class="hcs-ico" id="hcsClose" aria-label="خروج من الاستوديو" title="خروج">✕</button>'
      + '<div class="hcs-brand"><div class="hcs-title" id="hcsTitle">إنشاء الشخصيات</div><div class="hcs-sub">Hawa Character Studio</div></div>'
      + '<div class="hcs-acts">'
      + '<button type="button" class="hcs-btn" id="hcsMine" title="شخصياتي المحفوظة"><i>📂</i><span>شخصياتي</span></button>'
      + '<button type="button" class="hcs-btn ghost" id="hcsAuto" title="تحميل ملف شامل للـ AI"><i>⬇</i><span>ملف الـ AI</span></button>'
      + '<button type="button" class="hcs-btn pri" id="hcsUp" title="رفع ملف شخصية"><i>⬆</i><span>رفع</span></button>'
      + '</div></header>'
      + '<div class="hcs-body">'
      + '<section class="hcs-stage">'
      + '<canvas id="hcsCv"></canvas>'
      + '<div class="hcs-size" id="hcsSize" hidden></div>'
      + '<div class="hcs-empty" id="hcsEmpty"><div class="hcs-em-card">'
      + '<div class="hcs-em-ico">🧬</div>'
      + '<h3>المنصة فاضية</h3>'
      + '<p>اكتب كود شخصية جديدة، أو ارفع ملف جاهز</p>'
      + '<div class="hcs-em-acts"><button type="button" class="hcs-btn pri" id="hcsCode2"><i>&lt;/&gt;</i><span>كود جديد</span></button><button type="button" class="hcs-btn ghost" id="hcsUp2"><i>⬆</i><span>رفع ملف</span></button></div>'
      + '</div></div>'
      + '<div class="hcs-anim" id="hcsAnim" role="group" aria-label="الحركات"></div>'
      + '<div class="hcs-err" id="hcsErr" hidden></div>'
      + '</section>'
      + '<aside class="hcs-params" id="hcsParams" hidden>'
      + '<div class="hcs-p-hd"><button type="button" class="hcs-grip" id="hcsPFold" aria-label="طي أو فتح البارامترات"></button>'
      + '<div class="hcs-p-row"><b>⚙ البارامترات</b><input type="search" id="hcsPSearch" placeholder="ابحث في البارامترات…"><button type="button" id="hcsPReset" class="hcs-mini" title="رجّع القيم الافتراضية">↺ الافتراضي</button></div></div>'
      + '<div class="hcs-p-list" id="hcsPList"></div>'
      + '</aside>'
      + '</div>'
      + '<nav class="hcs-dock">'
      + '<button type="button" class="hcs-dk" id="hcsCode"><i>&lt;/&gt;</i><span>الكود</span></button>'
      + '<button type="button" class="hcs-dk" id="hcsSave" disabled><i>💾</i><span>حفظ</span></button>'
      + '<button type="button" class="hcs-dk pri" id="hcsExport" disabled><i>📤</i><span>تصدير</span></button>'
      + '</nav>'
      + '<div class="hcs-drawer" id="hcsDrawer" hidden><div class="hcs-d-sheet">'
      + '<div class="hcs-d-hd"><b>📂 شخصياتي</b><span class="hcs-d-count" id="hcsDCount"></span><button type="button" class="hcs-mini pri" id="hcsNew">＋ جديدة</button><button type="button" class="hcs-ico" id="hcsDClose" aria-label="إغلاق">✕</button></div>'
      + '<label class="hcs-d-search"><span aria-hidden="true">🔍</span><input type="search" id="hcsDSearch" placeholder="ابحث باسم الشخصية…" autocomplete="off"></label>'
      + '<div class="hcs-d-list" id="hcsDList"></div><div class="hcs-d-ft" id="hcsDFt"></div>'
      + '</div></div>'
      + '<div class="hcs-ed" id="hcsEd" hidden><div class="hcs-ed-box"><div class="hcs-ed-hd"><b>&lt;/&gt; كود الشخصية</b><button type="button" class="hcs-mini pri" id="hcsEdApply">✔ تطبيق</button><button type="button" class="hcs-ico" id="hcsEdClose" aria-label="إغلاق">✕</button></div><textarea id="hcsEdTa" spellcheck="false" dir="ltr"></textarea></div></div>'
      + '<input type="file" id="hcsFile" accept=".js,.txt,.json,text/javascript,text/plain" hidden>';

    document.body.appendChild(root);
    const $ = id => document.getElementById(id);
    $('hcsClose').onclick = () => close();
    $('hcsAuto').onclick = () => downloadAuto();
    $('hcsUp').onclick = () => $('hcsFile').click();
    $('hcsUp2').onclick = () => $('hcsFile').click();
    $('hcsCode2').onclick = () => $('hcsCode').click();
    $('hcsFile').onchange = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) loadFromText(await f.text(), f.name.replace(/\.(js|txt|json)$/i, '')); };
    $('hcsMine').onclick = () => toggleDrawer();
    $('hcsDClose').onclick = () => toggleDrawer(false);
    $('hcsDSearch').oninput = () => renderList();
    $('hcsDList').onclick = onListClick;
    $('hcsNew').onclick = async () => { if (dirty && !(await ask('في تعديلات مش محفوظة — تكمّل؟'))) return; clearStage(); toggleDrawer(false); };
    $('hcsSave').onclick = () => save();
    $('hcsExport').onclick = () => exportChar();
    $('hcsCode').onclick = () => { $('hcsEdTa').value = cur ? cur.code : TEMPLATE_CODE; $('hcsEd').hidden = false; };
    $('hcsEdClose').onclick = () => { $('hcsEd').hidden = true; };
    $('hcsEdApply').onclick = () => { const t = $('hcsEdTa').value; if (loadFromText(t, cur && cur.name, true)) $('hcsEd').hidden = true; };
    $('hcsPReset').onclick = () => { if (!cur) return; cur.values = defaults(cur.def); renderParams(); scheduleRebuild(); dirty = true; };
    $('hcsPFold').onclick = () => { root.classList.toggle('hcs-pfold'); setTimeout(resize, 30); };
    $('hcsPSearch').oninput = e => filterParams(e.target.value);
    $('hcsAnim').addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a; anim = (anim === a && a !== 'idle') ? 'idle' : a; animT = 0;
      root.querySelectorAll('#hcsAnim [data-a]').forEach(x => x.classList.toggle('on', x.dataset.a === anim));
    });
    bindCam();
    return root;
  }

  /* ------------------------------------------------------------------ المسرح */
  /* أرضية الاستوديو: شبكة دايرية ثابتة بتتلاشى على الأطراف — مفيش خطوط بتطلع من العدم ولا بتتحرك */
  function makeStageDisc(T) {
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = 512;
    const g = cvs.getContext('2d'); const N = 12, cell = 512 / N;
    g.strokeStyle = 'rgb(170,150,220)'; g.lineWidth = 2;
    for (let i = 0; i <= N; i++) {
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * cell); g.lineTo(512, i * cell); g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    const rg = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    rg.addColorStop(0, 'rgba(0,0,0,0.5)'); rg.addColorStop(0.75, 'rgba(0,0,0,0.42)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    const tex = new T.CanvasTexture(cvs);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new T.Mesh(new T.CircleGeometry(1.6, 64), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.004;
    return m;
  }
  function initStage() {
    if (st) return st;
    const cv = document.getElementById('hcsCv');
    const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.innerWidth < 820 ? 1.5 : 2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(35, 1, 0.05, 200);
    scene.add(new T.HemisphereLight(0xfff1dc, 0x241c36, 1.0));
    const key = new T.DirectionalLight(0xfff0d0, 1.25); key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;
    key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4; scene.add(key);
    const fill = new T.DirectionalLight(0xa78bfa, 0.45); fill.position.set(-4, 2, -3); scene.add(fill);
    const plat = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(1.6, 1.7, 0.14, 64), new T.MeshStandardMaterial({ color: '#2a2438', roughness: 0.6, metalness: 0.2 }));
    base.position.y = -0.07; base.receiveShadow = true; plat.add(base);
    const ring = new T.Mesh(new T.TorusGeometry(1.62, 0.03, 10, 64), new T.MeshBasicMaterial({ color: '#ffbe3d' })); ring.rotation.x = Math.PI / 2; plat.add(ring);
    const grid = makeStageDisc(T); plat.add(grid);
    scene.add(plat);
    const holder = new T.Group(); scene.add(holder);
    st = { renderer, scene, camera, plat, grid, holder, cv, last: 0, size: 1.8 };
    return st;
  }
  function resize() {
    if (!st) return;
    const w = Math.max(1, st.cv.clientWidth || 640), h = Math.max(1, st.cv.clientHeight || 480);
    st._w = w; st._h = h;
    st.renderer.setSize(w, h, false); st.camera.aspect = w / h; st.camera.updateProjectionMatrix();
  }
  function frameCam() {
    const s = Math.max(0.6, st.size || 1.8), asp = st.camera.aspect || 1;
    const tanV = Math.tan((st.camera.fov * Math.PI / 180) / 2), tanH = tanV * asp;
    const sc = Math.max(1, s / 1.8);
    const dV = (s * 1.1) / tanV;          // الطول كله يدخل بهامش (الأفقي/اللاب ما يقطعش الراس)
    const dH = (1.3 * sc) / tanH;         // المنصة تدخل عرض الشاشة (حوافها ممكن تتقص على الضيق عشان الشخصية تبان كبيرة)
    const d = Math.max(dV, dH) * (1 + dist);
    const cy = s * 0.5;
    st.camera.position.set(Math.sin(yaw) * d * Math.cos(pitchCam), cy + Math.sin(pitchCam) * d + s * 0.1, Math.cos(yaw) * d * Math.cos(pitchCam));
    st.camera.lookAt(0, cy, 0);
  }
  function bindCam() {
    const cv = root.querySelector('#hcsCv');
    const pts = new Map();
    cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, yaw, p: pitchCam }; else { drag = null; pinch = { d: pdist(pts), dist }; } });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) { dist = Math.max(-0.6, Math.min(2.5, pinch.dist + (pinch.d / Math.max(1, pdist(pts)) - 1))); return; }
      if (drag) { yaw = drag.yaw - (e.clientX - drag.x) * 0.01; pitchCam = Math.max(-0.2, Math.min(1.1, drag.p + (e.clientY - drag.y) * 0.006)); }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(-0.6, Math.min(2.5, dist + e.deltaY * 0.0012)); }, { passive: false });
  }
  function pdist(m) { const a = [...m.values()]; return a.length < 2 ? 1 : Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }

  function disposeRig() {
    if (!rig || !rig.root) { rig = null; return; }
    try { if (rig.root.parent) rig.root.parent.remove(rig.root); } catch (_) {}
    rig.root.traverse(o => { if (o.geometry) try { o.geometry.dispose(); } catch (_) {} });
    rig = null;
  }
  function showErr(msg) { const e = document.getElementById('hcsErr'); if (!e) return; e.hidden = !msg; e.textContent = msg ? '⚠ ' + msg : ''; }

  let measured = null;
  function showSize() {
    const el = document.getElementById('hcsSize'); if (!el) return;
    if (!cur || !measured) { el.hidden = true; el.innerHTML = ''; return; }
    const f = v => (Math.round(v * 100) / 100).toFixed(2);
    el.hidden = false;
    el.innerHTML = '<span>الطول الفعلي</span><b><bdi dir="ltr">' + f(measured.y) + '</bdi> م</b><span>العرض <bdi dir="ltr">' + f(Math.max(measured.x, measured.z)) + '</bdi> م</span><span>كاميرا الشخص الثالث <bdi dir="ltr">' + f(camDist(measured.y)) + '</bdi> م</span><span class="ok">✓ التصادم بيتبني على الشكل ده</span>';
  }
  function buildRig() {
    disposeRig(); showErr(''); measured = null; strayOn = false; strayUntil = 0;
    if (!cur) { showSize(); return; }
    try {
      let r = cur.def.build(T, Object.assign({}, cur.values));
      if (r && r.isObject3D) r = { root: r };
      if (!r || !r.root || !r.root.isObject3D) throw new Error('build لازم ترجّع { root: THREE.Object3D, ... }');
      const k = +cur.values.__hawaScale; if (k > 0 && k !== 1) r.root.scale.multiplyScalar(k);
      rig = r; st.holder.add(rig.root);
      rig.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const bb = new T.Box3().setFromObject(rig.root), sz = new T.Vector3(); bb.getSize(sz);
      measured = { x: sz.x, y: sz.y, z: sz.z };
      st.size = isFinite(sz.y) && sz.y > 0 ? Math.max(sz.y, sz.x * 0.8, sz.z * 0.8) : 1.8;
      const sc = Math.max(1, st.size / 1.8); st.plat.scale.set(sc, 1, sc);
    } catch (e) { console.warn('[CharStudio] build', e); showErr('build: ' + (e && e.message || e)); }
    showSize();
  }
  function scheduleRebuild() { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(buildRig, 60); }
  function checkStray() {
    if (!rig || !rig.root || !measured) return;
    const bb = new T.Box3().setFromObject(rig.root), s = new T.Vector3(); bb.getSize(s);
    const now = performance.now();
    if (s.y > measured.y * 1.5 + 0.25) strayUntil = now + 4000; // يفضل ظاهر 4 ثواني عشان ما يومضش مع كل رمشة
    const on = now < strayUntil;
    if (on !== strayOn) { strayOn = on; showErr(on ? '⚠ جزء من الشكل بيكبر لوحده وقت الحركة — غالباً scale.y في animate بقيمة مطلقة بدل عامل نسبي' : ''); }
  }

  /* حالة الأنيميشن اللي بتتبعت لـ animate(rig, dt, s, P) */
  const S = { mode: 'idle', moving: false, run: false, air: false, speed: 0, phase: 0, t: 0, vy: 0, jumpK: 0, grounded: true, lookTarget: null };
  function tick(now) {
    if (!active) return;
    raf = requestAnimationFrame(tick);
    /* لو المقاس اتغيّر (تغيير اتجاه / لوحة اتقفلت وفتحت) نضبط الكاميرا من تاني فوراً */
    if (st && st.cv && (st.cv.clientWidth !== st._w || st.cv.clientHeight !== st._h)) resize();
    const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
    animT += dt;
    const M = curMode();
    const sp = M.speed != null ? M.speed : (M.run ? 6 : M.moving ? 2.2 : 0);
    S.speed += (sp - S.speed) * Math.min(1, dt * 6);
    phase += dt * (M.phase != null ? M.phase : (M.run ? 11 : M.moving ? 6.5 : 0));
    S.mode = M.id; S.moving = !!M.moving; S.run = !!M.run; S.phase = phase; S.t = animT;
    let y = 0;
    if (M.hop) {
      const cyc = 1.25, k = (animT % cyc) / cyc, up = 0.15, dur = 0.7; // 0..0.15 تحضير، 0.15..0.85 في الهوا
      if (k < up) { S.air = false; S.jumpK = k / up; S.vy = 0; }
      else if (k < up + dur) { const u = (k - up) / dur; y = 4 * u * (1 - u) * 0.9 * Math.max(1, (st.size || 1.8) / 1.8); S.air = true; S.vy = (1 - 2 * u) * 5; S.jumpK = 1; }
      else { S.air = false; S.jumpK = 1 - (k - up - dur) / (1 - up - dur); S.vy = 0; }
    } else { S.air = !!M.air; S.vy = 0; S.jumpK = M.air ? 1 : 0; }
    S.grounded = !S.air;
    S.lookTarget = st.camera.position;
    if (rig && rig.root) {
      rig.root.position.y = y;
      if (cur.def.animate) { try { cur.def.animate(rig, dt, S, cur.values); } catch (e) { showErr('animate: ' + (e && e.message || e)); } }
      checkStray();
    }
    frameCam();
    st.renderer.render(st.scene, st.camera);
  }

  /* ------------------------------------------------------------------ تحميل */
  function loadFromText(text, name, keepValues) {
    try {
      const c = compile(text);
      const prevVals = keepValues && cur ? cur.values : null;
      const fromExp = valuesFromExport(text);
      const vals = Object.assign(defaults(c.def), fromExp || {}, prevVals || {});
      cur = { id: (keepValues && cur && cur.id) || ('c' + Date.now().toString(36)), name: (keepValues && cur && cur.name) || c.def.name || name || 'شخصية', code: c.core, def: c.def, values: vals, folder: keepValues && cur ? cur.folder : null, folderName: keepValues && cur ? cur.folderName : null };
      afterLoad(); dirty = true;
      tip('✔ الشخصية «' + cur.name + '» اتحمّلت — عدّل من البارامترات');
      return true;
    } catch (e) { console.warn(e); showErr(e && e.message || String(e)); tip('⚠ ' + (e && e.message || e)); return false; }
  }
  function loadSaved(ch) {
    try {
      const c = compile(ch.code);
      cur = { id: ch.id, name: ch.name, code: c.core, def: c.def, values: Object.assign(defaults(c.def), ch.values || {}), folder: ch.folder || null, folderName: ch.name };
      afterLoad(); dirty = false; toggleDrawer(false);
    } catch (e) { showErr(e && e.message || String(e)); }
  }
  function afterLoad() {
    document.getElementById('hcsEmpty').hidden = true;
    document.getElementById('hcsParams').hidden = false;
    ['hcsSave', 'hcsExport'].forEach(id => { document.getElementById(id).disabled = false; });
    document.getElementById('hcsTitle').textContent = cur.name;
    root.classList.add('has-char');
    if (!barModes(cur.def).some(m => m.id === anim)) anim = 'idle';
    renderAnimBar();
    renderParams(); buildRig(); setTimeout(resize, 30);
  }
  function clearStage() {
    cur = null; disposeRig(); dirty = false; showErr(''); measured = null; showSize();
    document.getElementById('hcsEmpty').hidden = false;
    document.getElementById('hcsParams').hidden = true;
    ['hcsSave', 'hcsExport'].forEach(id => { document.getElementById(id).disabled = true; });
    document.getElementById('hcsTitle').textContent = 'إنشاء الشخصيات';
    root.classList.remove('has-char');
    setTimeout(resize, 30);
  }

  /* ------------------------------------------------------------------ البارامترات */
  function renderParams() {
    const list = document.getElementById('hcsPList'); list.innerHTML = '';
    if (!cur) return;
    const groups = new Map();
    cur.def.params.forEach(p => { if (!p || !p.key) return; const g = p.group || 'عام'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); });
    groups.forEach((arr, g) => {
      const sec = document.createElement('details'); sec.className = 'hcs-g'; sec.open = true;
      sec.innerHTML = '<summary>' + esc(g) + ' <small>' + arr.length + '</small></summary>';
      arr.forEach(p => sec.appendChild(paramRow(p)));
      list.appendChild(sec);
    });
  }
  function setVal(k, v) { cur.values[k] = v; dirty = true; scheduleRebuild(); }
  function paramRow(p) {
    const row = document.createElement('div'); row.className = 'hcs-row'; row.dataset.q = (p.label || p.key) + ' ' + p.key;
    const v = cur.values[p.key], lab = '<label class="hcs-lab">' + esc(p.label || p.key) + '</label>';
    const t = p.type || (typeof p.value === 'boolean' ? 'boolean' : typeof p.value === 'number' ? 'number' : 'text');
    if (t === 'color') {
      row.innerHTML = lab + '<div class="hcs-ctl"><input type="color" value="' + esc(toHex(v)) + '"><input type="text" class="hcs-hex" value="' + esc(v) + '"></div>';
      const [c, h] = row.querySelectorAll('input');
      c.oninput = () => { h.value = c.value; setVal(p.key, c.value); };
      h.onchange = () => { c.value = toHex(h.value); setVal(p.key, h.value); };
    } else if (t === 'number' || t === 'range') {
      const mn = p.min != null ? p.min : 0, mx = p.max != null ? p.max : Math.max(1, (+p.value || 1) * 3), stp = p.step != null ? p.step : (mx - mn) / 100;
      row.innerHTML = lab + '<div class="hcs-ctl"><input type="range" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + (+v) + '"><input type="number" class="hcs-num" step="' + stp + '" value="' + (+v) + '"></div>';
      const [r, n] = row.querySelectorAll('input');
      r.oninput = () => { n.value = r.value; setVal(p.key, +r.value); };
      n.onchange = () => { r.value = n.value; setVal(p.key, +n.value); };
    } else if (t === 'boolean' || t === 'checkbox' || t === 'bool') {
      row.classList.add('hcs-row-b');
      row.innerHTML = '<label class="hcs-chk"><input type="checkbox"' + (v ? ' checked' : '') + '><span></span>' + esc(p.label || p.key) + '</label>';
      const c = row.querySelector('input'); c.onchange = () => setVal(p.key, c.checked);
    } else if (t === 'select' || t === 'choice') {
      const opts = (p.options || []).map(o => (o && typeof o === 'object') ? o : { value: o, label: o });
      if (opts.length <= 6) {
        row.innerHTML = lab + '<div class="hcs-chips">' + opts.map(o => '<button type="button" data-v="' + esc(o.value) + '" class="' + (String(o.value) === String(v) ? 'on' : '') + '">' + esc(o.label != null ? o.label : o.value) + '</button>').join('') + '</div>';
        row.querySelector('.hcs-chips').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; row.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); const o = opts.find(x => String(x.value) === b.dataset.v); setVal(p.key, o ? o.value : b.dataset.v); };
      } else {
        row.innerHTML = lab + '<div class="hcs-ctl"><select>' + opts.map(o => '<option value="' + esc(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + esc(o.label != null ? o.label : o.value) + '</option>').join('') + '</select></div>';
        const s = row.querySelector('select'); s.onchange = () => { const o = opts.find(x => String(x.value) === s.value); setVal(p.key, o ? o.value : s.value); };
      }
    } else {
      row.innerHTML = lab + '<div class="hcs-ctl"><input type="text" class="hcs-txt" value="' + esc(v) + '"></div>';
      const i = row.querySelector('input'); i.onchange = () => setVal(p.key, i.value);
    }
    return row;
  }
  function filterParams(q) {
    q = String(q || '').trim().toLowerCase();
    root.querySelectorAll('.hcs-g').forEach(g => {
      let any = false;
      g.querySelectorAll('.hcs-row').forEach(r => { const ok = !q || r.dataset.q.toLowerCase().includes(q); r.hidden = !ok; if (ok) any = true; });
      g.hidden = !any; if (q && any) g.open = true;
    });
  }
  function toHex(c) { try { return '#' + new T.Color(c || '#ffffff').getHexString(); } catch (_) { return '#ffffff'; } }

  /* ------------------------------------------------------------------ حفظ / شخصياتي */
  async function save() {
    if (!cur) return;
    let name = cur.name;
    try { if (window.HawaUI && HawaUI.prompt) name = await HawaUI.prompt('اسم الشخصية؟', cur.name, 'حفظ'); } catch (_) {}
    if (name == null) return; name = String(name).trim(); if (!name) return;
    let asCopy = false;
    if (cur.folder && cur.folderName !== name) {
      /* اسم جديد على شخصية محفوظة قبل كده = شخصية جديدة جنب القديمة (القديمة ما تتمسّحش) */
      cur = Object.assign({}, cur, { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), values: Object.assign({}, cur.values), folder: null, folderName: null });
      asCopy = true;
    }
    cur.name = name; document.getElementById('hcsTitle').textContent = name;
    try {
      const where = await Store.save(cur); dirty = false;
      tip(where === 'folder' ? '✔ ' + (asCopy ? 'اتحفظت شخصية جديدة' : 'اتحفظت') + ' في «' + DIR + '/' + cur.folder + '»' + (asCopy ? ' — القديمة فضلت زي ما هي' : '') : '✔ اتحفظت (مفيش مجلد مشروع مفتوح — افتح مشروع عشان تتحفظ في المجلد)');
      await refreshDrawer();
    } catch (e) { console.warn(e); tip('⚠ فشل الحفظ: ' + (e && e.message || e)); }
  }
  /* صور الشخصيات: بنبني كل شخصية في مشهد صغير مستقل ونصوّرها (مرة واحدة لكل نسخة محفوظة) */
  let thumbR = null, thumbS = null, thumbC = null, thumbBusy = false;
  const thumbs = new Map();
  function thumbOf(ch) {
    try {
      if (!thumbR) {
        thumbR = new T.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true, preserveDrawingBuffer: true });
        thumbR.setPixelRatio(1); thumbR.setSize(192, 192, false);
        thumbS = new T.Scene(); thumbC = new T.PerspectiveCamera(28, 1, 0.01, 100);
        thumbS.add(new T.HemisphereLight(0xffffff, 0x3a2f55, 1.2));
        const dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(2, 4, 3); thumbS.add(dl);
      }
      const c = compile(ch.code);
      let r = c.def.build(T, Object.assign(defaults(c.def), ch.values || {}));
      if (r && r.isObject3D) r = { root: r };
      const g = r.root; thumbS.add(g); g.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(g), sz = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
      const h = Math.max(sz.x, sz.y, sz.z, 0.2);
      const dist = (h * 0.62) / Math.tan(T.MathUtils.degToRad(14));
      thumbC.position.set(ctr.x + Math.sin(0.4) * dist, ctr.y + h * 0.05, ctr.z + Math.cos(0.4) * dist);
      thumbC.lookAt(ctr.x, ctr.y, ctr.z);
      thumbR.render(thumbS, thumbC);
      const url = thumbR.domElement.toDataURL('image/png');
      thumbS.remove(g);
      g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
      return url;
    } catch (e) { console.warn('[CharStudio] thumb', e); return ''; }
  }
  async function fillThumbs() {
    if (thumbBusy) return; thumbBusy = true;
    try {
      for (const ch of saved.slice()) {
        const key = ch.id + ':' + (ch.updated || 0);
        if (!thumbs.has(key)) { thumbs.set(key, thumbOf(ch)); await new Promise(r => setTimeout(r, 0)); }
        const url = thumbs.get(key); if (!url) continue;
        const slot = Array.from(document.querySelectorAll('#hcsDList .hcs-card-pic')).find(x => x.dataset.tid === ch.id);
        if (slot && !slot.querySelector('img')) slot.innerHTML = '<img alt="" src="' + url + '">';
      }
    } finally { thumbBusy = false; }
  }
  /* بحث بيتجاهل التشكيل وأشكال الألف والتاء المربوطة */
  const normQ = s => String(s || '').toLowerCase().replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  function renderList() {
    const l = document.getElementById('hcsDList'); if (!l) return;
    const raw = document.getElementById('hcsDSearch').value, q = normQ(raw);
    const shown = q ? saved.filter(ch => normQ(ch.name).includes(q)) : saved;
    document.getElementById('hcsDCount').textContent = saved.length ? saved.length + ' شخصية' : '';
    if (!saved.length) { l.innerHTML = '<div class="hcs-d-empty">مفيش شخصيات محفوظة لسه — اعمل شخصية جديدة واحفظها</div>'; return; }
    if (!shown.length) { l.innerHTML = '<div class="hcs-d-empty">مفيش شخصية باسم «' + esc(raw.trim()) + '»</div>'; return; }
    l.innerHTML = shown.map(ch => {
      const url = thumbs.get(ch.id + ':' + (ch.updated || 0));
      return '<article class="hcs-card' + (cur && cur.id === ch.id ? ' on' : '') + '" data-id="' + esc(ch.id) + '">'
        + '<button type="button" class="hcs-card-pic" data-act="open" data-tid="' + esc(ch.id) + '" aria-label="فتح ' + esc(ch.name) + '">'
        + (url ? '<img alt="" src="' + url + '">' : '<span class="hcs-card-ph">🧬</span>') + '</button>'
        + '<div class="hcs-card-body"><b title="' + esc(ch.name) + '">' + esc(ch.name) + '</b><small>' + (ch.updated ? new Date(ch.updated).toLocaleDateString('ar-EG') : '') + '</small></div>'
        + '<div class="hcs-card-acts"><button type="button" data-act="rename" title="تعديل الاسم">✏ الاسم</button><button type="button" class="del" data-act="del" title="حذف">🗑</button></div>'
        + '</article>';
    }).join('');
    fillThumbs();
  }
  async function onListClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const card = b.closest('.hcs-card'); const ch = card && saved.find(x => x.id === card.dataset.id); if (!ch) return;
    const act = b.dataset.act;
    if (act === 'open') { if (dirty && !(await ask('في تعديلات مش محفوظة — تفتح شخصية تانية؟'))) return; loadSaved(ch); }
    else if (act === 'rename') await renameChar(ch);
    else if (act === 'del') {
      if (!(await ask('تحذف «' + ch.name + '» نهائي؟ مجلدها هيتمسح من مجلد المشروع'))) return;
      try { await Store.remove(ch); } catch (e) { tip('⚠ فشل الحذف: ' + (e && e.message || e)); return; }
      if (cur && cur.id === ch.id) clearStage();
      tip('🗑 اتحذفت «' + ch.name + '»');
      await refreshDrawer();
    }
  }
  /* تغيير الاسم = نقل الشخصية لمجلد باسم جديد وحذف القديم — كله جوه «characters creator» */
  async function renameChar(ch) {
    let name = ch.name;
    try { if (window.HawaUI && HawaUI.prompt) name = await HawaUI.prompt('اسم جديد للشخصية؟', ch.name, 'تعديل الاسم'); } catch (_) {}
    if (name == null) return; name = String(name).trim(); if (!name || name === ch.name) return;
    try {
      const oldFolder = ch.folder;
      const moved = Object.assign({}, ch, { name, folder: null, folderName: null, values: Object.assign({}, ch.values || {}) });
      await Store.save(moved);
      if (oldFolder && moved.folder && moved.folder !== oldFolder) await Store.remove({ id: ch.id, folder: oldFolder });
      if (cur && cur.id === ch.id) { cur.name = name; cur.folder = moved.folder; cur.folderName = name; document.getElementById('hcsTitle').textContent = name; }
      tip('✔ اتغيّر الاسم' + (moved.folder ? ' — المجلد: «' + DIR + '/' + moved.folder + '»' : ''));
      await refreshDrawer();
    } catch (e) { console.warn(e); tip('⚠ فشل تغيير الاسم: ' + (e && e.message || e)); }
  }
  async function refreshDrawer() {
    const l = document.getElementById('hcsDList'); if (!l) return;
    l.innerHTML = '<div class="hcs-d-empty">جاري التحميل…</div>';
    saved = await Store.list();
    const top = await rootDir(false);
    document.getElementById('hcsDFt').textContent = top ? '📁 المجلد: ' + DIR + ' (جوه مجلد المشروع)' : '⚠ مفيش مجلد مشروع — افتح مشروع';
    renderList();
  }
  function toggleDrawer(on) {
    const d = document.getElementById('hcsDrawer');
    const show = on == null ? d.hidden : !!on;
    d.hidden = !show; if (show) refreshDrawer();
  }

  /* ------------------------------------------------------------------ تصدير */
  function literalParams() {
    return cur.def.params.filter(p => p && p.key).map(p => {
      const o = Object.assign({}, p); o.value = cur.values[p.key];
      if (o.type === 'checkbox' || o.type === 'bool') o.type = 'boolean';
      if (o.type === 'range') o.type = 'number';
      if (o.type === 'choice') o.type = 'select';
      if (o.type === 'select' && Array.isArray(o.options)) o.options = o.options.map(x => (x && typeof x === 'object') ? x.value : x);
      delete o.group; return o;
    });
  }
  function exportCode(target, fileName) {
    const head = [
      '// ==========================================================================',
      '// شخصية «' + cur.name + '» — من استوديو إنشاء الشخصيات (Hawa Character Studio)   ملف: ' + fileName,
      '// نوع الملف: ' + (target === 'sobj' ? 'كائن برمجي (بيتحط في العالم — الشخصية مبنية على root وبتمشي/تجري حسب حركة الكائن)' : 'قسم البرمجة (الشخصية بتتركب على اللاعب مكان الجسم الأصلي وبتتحرك بحركته)'),
      '// كود الشخصية نفسها بين علامتي HC_BEGIN و HC_END — ارفع الملف ده تاني في الاستوديو تقدر تعدّله.',
      '// للبرمجة (AI): الهيكل في root.userData.hawaCharacter = { root, joints, ... } · CH.force = "walk"|"run"|"jump"|"idle"|null يفرض أنيميشن.',
      '// =========================================================================='
    ];
    const runSobj = [
      '(function () {',
      '  const T = Game.THREE || window.THREE, D = HAWA_CHARACTER;',
      '  const CH = { rig: null, force: null, size: null }; root.userData.hawaCharacter = CH;',
      '  function P() { const o = {}; (D.params || []).forEach(function (p) { if (p && p.key) o[p.key] = p.value; }); return Object.assign(o, Game.params || {}); }',
      '  let key = "", prev = null, hv = 0, ph = 0, t = 0, vy = 0;',
      '  function hideBody() { const b = root.userData.body; if (b) b.visible = false; }',
      '  function measure() { try { root.updateMatrixWorld(true); const s = new T.Vector3(); new T.Box3().setFromObject(CH.rig.root).getSize(s); CH.size = { x: s.x, y: s.y, z: s.z }; } catch (e) {} }',
      '  function build(p) {',
      '    if (CH.rig && CH.rig.root) try { root.remove(CH.rig.root); } catch (e) {}',
      '    let r = D.build(T, p); if (r && r.isObject3D) r = { root: r }; if (r && r.root && +p.__hawaScale > 0 && +p.__hawaScale !== 1) r.root.scale.multiplyScalar(+p.__hawaScale);',
      '    CH.rig = r; root.add(r.root); Object.assign(CH, r); CH.rig = r;',
      '    r.root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });',
      '    hideBody(); measure();',
      '    try { if (Game.rebuildSolid) Game.rebuildSolid(); } catch (e) {}',
      '  }',
      '  /* أول بناء فوراً (مش مستنيين أول فريم) عشان التصادم يتحسب على الشكل الحقيقي من أول لحظة */',
      '  try { key = JSON.stringify(P()); build(P()); } catch (e) { console.warn("character build", e); }',
      '  const S = { mode: "idle", moving: false, run: false, air: false, speed: 0, phase: 0, t: 0, vy: 0, jumpK: 0, grounded: true, lookTarget: null };',
      '  function modeOf(id) { const L = D.modes || []; for (let i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return L[i]; return null; }',
      '  const wp = new T.Vector3(), look = new T.Vector3();',
      '  Game.onUpdate(function (dt) {',
      '    dt = Math.min(dt || 0.016, 0.05); t += dt;',
      '    const p = P(), k = JSON.stringify(p);',
      '    if (k !== key || !CH.rig) { key = k; try { build(p); } catch (e) { console.warn("character build", e); return; } }',
      '    hideBody();',
      '    root.getWorldPosition(wp);',
      '    if (prev) { const sp = Math.hypot(wp.x - prev.x, wp.z - prev.z) / Math.max(dt, 1e-4); hv += (sp - hv) * Math.min(1, dt * 8); vy = (wp.y - prev.y) / Math.max(dt, 1e-4); } else prev = new T.Vector3();',
      '    prev.copy(wp);',
      '    const f = CH.force, air = f === "jump" || Math.abs(vy) > 1.5;',
      '    const fm = f && modeOf(f), sp = fm ? (fm.speed != null ? fm.speed : (fm.run ? 6 : fm.moving ? 2.2 : 0)) : (f === "run" ? 6 : f === "walk" ? 2.2 : f ? 0 : hv);',
      '    ph += dt * (sp > 4 ? 11 : sp > 0.3 ? 6.5 : 0) * (f ? 1 : Math.max(0.6, Math.min(1.6, sp / (sp > 4 ? 6 : 2.2) || 1)));',
      '    S.speed = sp; S.moving = sp > 0.3; S.run = sp > 4; S.air = air; S.grounded = !air; S.vy = vy; S.phase = ph; S.t = t;',
      '    S.mode = air ? "jump" : S.run ? "run" : S.moving ? "walk" : "idle"; S.jumpK = air ? 1 : 0; if (fm) { S.mode = fm.id; S.moving = !!fm.moving; S.run = !!fm.run; S.air = !!fm.air; S.grounded = !S.air; S.jumpK = S.air ? 1 : 0; }',
      '    try { const me = Game.getPlayer ? Game.getPlayer("me") : null, pp = me && me.position; if (pp) { look.set(pp.x, (pp.y || 0) + 1.5, pp.z); S.lookTarget = look; } } catch (e) {}',
      '    if (D.animate) try { D.animate(CH.rig, dt, S, p); } catch (e) {}',
      '  });',
      '  root.userData.__bqCleanup = function () { try { if (CH.rig) root.remove(CH.rig.root); } catch (e) {} };',
      '})();'
    ];
    const runProg = [
      '(function () {',
      '  const T = Game.THREE || window.THREE, D = HAWA_CHARACTER;',
      '  const CH = { rig: null, force: null, hidden: [], size: null };',
      '  function P() { const o = {}; (D.params || []).forEach(function (p) { if (p && p.key) o[p.key] = p.value; }); return Object.assign(o, Game.params || {}); }',
      '  let key = "", host = null, prev = null, hv = 0, ph = 0, t = 0, vy = 0, chk = 0;',
      '  const S = { mode: "idle", moving: false, run: false, air: false, speed: 0, phase: 0, t: 0, vy: 0, jumpK: 0, grounded: true, lookTarget: null };',
      '  function modeOf(id) { const L = D.modes || []; for (let i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return L[i]; return null; }',
      '  const wp = new T.Vector3(), ws = new T.Vector3();',
      '  /* الكاميرا (الشخص الثالث): المسافة بتتظبط على طول الشخصية — تقدر تعدّل المعادلة دي براحتك */',
      '  function camDist(h) { return Math.max(3, Math.min(14, h * 2.4 + 2.4)); }',
      '  function hideBody() {',
      '    if (!host) return;',
      '    host.traverse(function (o) { if (!o.isMesh || !o.visible) return; let x = o; while (x) { if (CH.rig && x === CH.rig.root) return; x = x.parent; } o.visible = false; CH.hidden.push(o); });',
      '  }',
      '  function restore() { CH.hidden.forEach(function (o) { try { o.visible = true; } catch (e) {} }); CH.hidden = []; }',
      '  /* التصادم = حجم الشخصية الفعلي: الارتفاع كله والقطر حسب عرضها (مش الطول القياسي للاعب) */',
      '  function fitCollider() {',
      '    try {',
      '      CH.rig.root.updateMatrixWorld(true);',
      '      const s = new T.Vector3(); new T.Box3().setFromObject(CH.rig.root).getSize(s);',
      '      CH.size = { x: s.x, y: s.y, z: s.z };',
      '      Game.player.setCollider(s.y, Math.max(s.x, s.z) * 0.45);',
      '      try { Game.setCameraDist(camDist(s.y)); } catch (e) {}',
      '    } catch (e) {}',
      '  }',
      '  function build(p) {',
      '    if (CH.rig && CH.rig.root && CH.rig.root.parent) CH.rig.root.parent.remove(CH.rig.root);',
      '    let r = D.build(T, p); if (r && r.isObject3D) r = { root: r }; if (r && r.root && +p.__hawaScale > 0 && +p.__hawaScale !== 1) r.root.scale.multiplyScalar(+p.__hawaScale); CH.rig = r;',
      '    host.getWorldScale(ws); r.root.scale.multiplyScalar(1 / Math.max(0.01, ws.y || 1));',
      '    host.add(r.root); hideBody();',
      '    try { Game.player.mesh.userData.hawaCharacter = CH; } catch (e) {}',
      '    fitCollider();',
      '  }',
      '  Game.onUpdate(function (dt) {',
      '    dt = Math.min(dt || 0.016, 0.05); t += dt;',
      '    let m = null; try { m = Game.player.mesh; } catch (e) {} if (!m) return;',
      '    const p = P(), k = JSON.stringify(p);',
      '    if (m !== host || k !== key || !CH.rig) { if (m !== host) { restore(); host = m; } key = k; try { build(p); } catch (e) { console.warn("character build", e); return; } }',
      '    if ((chk += dt) > 0.5) { chk = 0; hideBody(); }',
      '    host.getWorldPosition(wp);',
      '    if (prev) { const sp = Math.hypot(wp.x - prev.x, wp.z - prev.z) / Math.max(dt, 1e-4); hv += (sp - hv) * Math.min(1, dt * 10); vy = (wp.y - prev.y) / Math.max(dt, 1e-4); } else prev = new T.Vector3();',
      '    prev.copy(wp);',
      '    const f = CH.force, fly = (function () { try { return Game.player.isFlying(); } catch (e) { return false; } })();',
      '    const air = f === "jump" || (!fly && Math.abs(vy) > 1.2);',
      '    const fm = f && modeOf(f), sp = fm ? (fm.speed != null ? fm.speed : (fm.run ? 6 : fm.moving ? 2.2 : 0)) : (f === "run" ? 6 : f === "walk" ? 2.2 : f ? 0 : hv);',
      '    ph += dt * (sp > 4 ? 11 : sp > 0.3 ? 6.5 : 0) * (f ? 1 : Math.max(0.6, Math.min(1.6, sp / (sp > 4 ? 6 : 2.2) || 1)));',
      '    S.speed = sp; S.moving = sp > 0.3; S.run = sp > 4; S.air = air; S.grounded = !air; S.vy = vy; S.phase = ph; S.t = t;',
      '    S.mode = air ? "jump" : S.run ? "run" : S.moving ? "walk" : "idle"; S.jumpK = air ? 1 : 0; if (fm) { S.mode = fm.id; S.moving = !!fm.moving; S.run = !!fm.run; S.air = !!fm.air; S.grounded = !S.air; S.jumpK = S.air ? 1 : 0; } S.lookTarget = null;',
      '    if (D.animate) try { D.animate(CH.rig, dt, S, p); } catch (e) {}',
      '  });',
      '  try { Game.onStop && Game.onStop(function () { restore(); try { Game.player.resetCollider(); } catch (e) {} if (CH.rig && CH.rig.root && CH.rig.root.parent) CH.rig.root.parent.remove(CH.rig.root); }); } catch (e) {}',
      '})();'
    ];
    return head.join('\n') + '\nGame.defineParams(' + JSON.stringify(literalParams(), null, 1) + ');\n/*@HC_BEGIN*/\n' + cur.code + '\n/*@HC_END*/\n' + (target === 'sobj' ? runSobj : runProg).join('\n') + '\n';
  }
  async function exportChar() {
    if (!cur) return;
    const b = B(); if (!b || !b.addScriptFile) { tip('⚠ المحرك مش جاهز — افتح مشروع الأول'); return; }
    const ask = HC().askTarget; const target = ask ? await ask('تصدير «' + cur.name + '» لأنهي قسم؟') : 'prog';
    if (!target) return;
    const def = 'شخصية_' + String(cur.name).replace(/\s+/g, '_');
    let name = def;
    try { if (window.HawaUI && HawaUI.prompt) name = await HawaUI.prompt(target === 'sobj' ? 'اسم الكائن البرمجي؟' : 'اسم ملف البرمجة؟', def, 'تصدير'); } catch (_) {}
    if (name == null) return; name = String(name).trim(); if (!name) return;
    try {
      if (target === 'sobj') {
        const r = b.addSobjFile(name, exportCode('sobj', name));
        tip('✔ اتصدّرت كائن برمجي «' + r.name + '» — حطها في العالم من الكائنات البرمجية');
      } else {
        const fn = /\.js$/i.test(name) ? name : name + '.js';
        const r = b.addScriptFile(fn, exportCode('prog', fn));
        tip('✔ اتصدّرت «' + r.name + '» في قسم البرمجة');
      }
    } catch (e) { console.warn(e); tip('⚠ فشل التصدير: ' + (e && e.message || e)); }
  }

  /* ------------------------------------------------------------------ التحميل التلقائي */
  async function downloadAuto() {
    const text = window.HawaCharAutoGuide ? window.HawaCharAutoGuide() : '// guide missing';
    const b = B();
    if (b && b.downloadCode) { try { await b.downloadCode('HAWA_CHARACTER_AUTO', text); return; } catch (_) {} }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); a.download = 'HAWA_CHARACTER_AUTO.js'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } catch (e) { tip('⚠ تعذّر التحميل'); }
  }

  /* ------------------------------------------------------------------ فتح / قفل */
  function open() {
    ensureDom(); initStage();
    document.body.classList.add('hcs-on');
    active = true; resize(); frameCam();
    cancelAnimationFrame(raf); st.last = performance.now(); raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    rootDir(true).then(showLocation).catch(() => {}); // المجلد يتعمل جوه المشروع المفتوح أول ما تفتح
    if (!cur) { clearStage(); Store.list().then(l => { if (l.length && !cur && active) toggleDrawer(true); }).catch(() => {}); }
  }
  async function close() {
    if (dirty && !(await ask('في تعديلات مش محفوظة — تخرج من غير حفظ؟'))) return;
    active = false; cancelAnimationFrame(raf);
    document.body.classList.remove('hcs-on');
    window.removeEventListener('resize', resize);
  }

  /* مجلد «characters creator» يتعمل جوه مجلد المشروع المفتوح دلوقتي (مش قبله).
     أي إنشاء قبل ما المشروع يتفتح كان بيحطه في مجلد البيانات الافتراضي → ممنوع. */
  let shownLocation = false;
  async function showLocation() {
    if (shownLocation) return; shownLocation = true;
    try {
      const r = await fetch('/api/fs/ping', { cache: 'no-store' });
      const j = r.ok ? await r.json() : null;
      if (j && j.dir) tip('📁 شخصياتك في: ' + j.dir + '\\' + DIR);
    } catch (_) {}
  }

  window.HawaCharStudio = { open, close, Store, compile, exportCode: (t, n) => cur ? exportCode(t, n) : '', get current() { return cur; }, _load(code, vals) { const c = compile(code); cur = { id: 'x', name: c.def.name, code: c.core, def: c.def, values: Object.assign(defaults(c.def), vals || {}) }; return cur; } };
})();
