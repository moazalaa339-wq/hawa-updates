/* المحرر المتقدم لملفات البرمجة (//@hawa-adv) — نوع العروض التقديمية */
(function () {
  const ANIMS = {none:'بدون', fade:'ظهور', up:'من تحت', side:'من الجنب', zoom:'تكبير', spin:'دوران', custom:'أنيميشن بتاعي'};
  const is = code => /^\s*\/\/\s*@advanced\b/m.test(code || '');
  const frames = it => ({fade:{opacity:0}, up:{opacity:0,transform:'translateY(60px)'}, side:{opacity:0,transform:'translateX(80px)'},
    zoom:{opacity:0,transform:'scale(.4)'}, spin:{opacity:0,transform:'rotate(-180deg) scale(.3)'},
    custom:{opacity:+it.fo || 0, transform:`translate(${+it.fx || 0}px,${+it.fy || 0}px) scale(${it.fs == null ? 1 : +it.fs}) rotate(${+it.fr || 0}deg)`}})[it.anim];

  /* ---------- التصميم المشترك للمحررين ---------- */
  const skin = R => `${R}{position:fixed;inset:0;z-index:2147482000;--bg:#0c0a12;--panel:#14111d;--card:#1b1728;--line:#2a2438;--ac:#2de2c4;--mut:#9a92ad;background:var(--bg);color:#f1eef8;display:flex;flex-direction:column;font:13px/1.5 system-ui,"Segoe UI",sans-serif}
    #myFilesModal,#objPickOv{z-index:2147483000!important}
    ${R} *{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#3a3150 transparent}
    ${R} button{padding:7px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:inherit;cursor:pointer;font:inherit;transition:border-color .15s,background .15s}
    ${R} button:hover{border-color:#2de2c488;background:#231d33}${R} :focus-visible{outline:2px solid var(--ac);outline-offset:1px}
    ${R} button.on{background:#2de2c41f;border-color:var(--ac);color:#c8fff4;font-weight:700}
    ${R} button.pri{background:var(--ac);border-color:var(--ac);color:#06201b;font-weight:700}
    ${R} .top{display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--panel);border-bottom:1px solid var(--line)}
    ${R} .top strong{font-size:14px}${R} .top .name{color:var(--mut);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${R} .grow{flex:1;min-width:0;color:#fca5a5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${R} .body{flex:1;min-height:0;display:grid;grid-template-columns:210px minmax(0,1fr) 330px;grid-template-rows:minmax(0,1fr)}
    ${R} .rail{overflow:auto;padding:10px;background:var(--panel);border-inline-end:1px solid var(--line);display:flex;flex-direction:column;gap:6px}
    ${R} .rail>h3{margin:0 4px 4px;font-size:11px;color:var(--mut);font-weight:600}
    ${R} .slide{display:flex;align-items:center;gap:8px;text-align:start;width:100%;flex:none}
    ${R} .slide i{font-style:normal;width:22px;height:22px;border-radius:7px;background:#0b0910;display:grid;place-items:center;font-size:11px;flex:none;color:var(--mut)}
    ${R} .slide.on i{background:var(--ac);color:#06201b}${R} .slide span{flex:1;min-width:0}${R} .slide em{font-style:normal;font-size:10px;color:var(--mut)}
    ${R} .screens{display:flex;flex-direction:column;gap:2px;margin-inline-start:20px;padding-inline-start:8px;border-inline-start:2px solid #2de2c455;flex:none}
    ${R} .screens h4{margin:6px 6px 2px;font-size:11px;color:var(--mut);font-weight:600}
    ${R} .screens button{text-align:start;background:transparent;border-color:transparent;padding:5px 10px}${R} .screens button.on{background:#2de2c41f;border-color:#2de2c466}
    ${R} .stage{display:flex;flex-direction:column;min-width:0;min-height:0;background:radial-gradient(120% 90% at 50% 0,#1a1628,var(--bg))}
    ${R} .canvas{flex:1;min-height:0;position:relative;margin:10px;border-radius:14px;overflow:hidden;border:1px solid var(--line)}
    ${R} .insp{display:flex;flex-direction:column;min-height:0;background:var(--panel);border-inline-start:1px solid var(--line)}
    ${R} .htabs{display:flex;gap:4px;padding:8px;background:var(--panel);flex:none}${R} .htabs button{flex:1;padding:6px}
    ${R} .jump{display:flex;gap:5px;padding:0 8px 8px;overflow-x:auto;flex:none}${R} .jump:empty{display:none}${R} .jump button{flex:none;padding:3px 10px;font-size:12px;border-radius:99px}
    ${R} .pn{flex:1;min-height:0;overflow:auto;padding:0 10px 40vh;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--line);position:relative}
    ${R} .pn>*{flex:none}${R} .pn>:first-child{margin-top:10px}
    ${R} .sec{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:0 10px 10px;display:flex;flex-direction:column;gap:10px;transition:border-color .3s,box-shadow .3s}
    ${R} .sec h5{margin:0 -10px;padding:8px 12px;font-size:12px;color:var(--ac);border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--card);border-radius:12px 12px 0 0;z-index:1;cursor:pointer}
    ${R} .sec h5::after{content:'▾';float:inline-end;color:var(--mut)}${R} .sec.closed{padding-bottom:0}${R} .sec.closed h5::after{content:'◂'}${R} .sec.closed>:not(h5){display:none}
    ${R} .sec.flash{border-color:var(--ac);box-shadow:0 0 0 3px #2de2c433}
    ${R} label,${R} .field{display:grid;gap:4px;color:#d9d4e6}
    ${R} .num{display:flex;gap:8px;align-items:center}${R} .num input[type=range]{flex:1;min-width:0;accent-color:var(--ac)}${R} .num input[type=number]{width:70px;direction:ltr}
    ${R} input,${R} textarea,${R} select{background:#0b0910;color:#f1eef8;border:1px solid #3a3150;border-radius:8px;padding:6px 8px;font:inherit;min-width:0;max-width:100%}
    ${R} input[type=color]{width:100%;height:32px;padding:2px}${R} input[type=checkbox]{justify-self:start;width:18px;height:18px;accent-color:var(--ac)}${R} textarea{min-height:60px;resize:vertical}
    ${R} .mut{color:var(--mut)}${R} .card{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
    ${R} .wrap{display:flex;gap:6px;flex-wrap:wrap}
    ${R} .selbar{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);z-index:8;display:flex;gap:4px;padding:5px;background:#14111df5;border:1px solid var(--line);border-radius:14px;box-shadow:0 8px 30px #0009;white-space:nowrap;max-width:calc(100% - 16px);overflow-x:auto}
    ${R} .selbar[hidden]{display:none}${R} .selbar button{padding:6px 11px;flex:none}${R} .selbar .x{background:#ff4d6d22;border-color:#ff4d6d66;color:#ffc2ce;font-weight:700}
    ${R} .testbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 10px 10px}${R} .testbar[hidden]{display:none}${R} .testbar span{color:var(--mut);direction:rtl;font-variant-numeric:tabular-nums}
    ${R} .pi{display:none;flex-direction:column;gap:8px;overflow:auto;padding:8px 10px 10px;border-top:1px solid var(--line);min-height:0;position:relative}
    ${R} .pi>*{flex:none}
    ${R} .insp[data-mode=both] .pi{display:flex;flex:0 0 auto;max-height:var(--pi,44%)}
    ${R} .insp[data-mode=item] .pi{display:flex;flex:1 1 auto}
    ${R} .insp[data-mode=item] .pn,${R} .insp[data-mode=item] .split{display:none}
    ${R} .insp[data-mode=link] .pi,${R} .insp[data-mode=link] .split,${R} .insp[data-mode=file] .pi,${R} .insp[data-mode=file] .split{display:none}
    ${R} .insp[data-mode=both] .pn{padding-bottom:16px;min-height:90px}
    ${R} .split{display:none;flex:none;height:18px;cursor:row-resize;touch-action:none;background:var(--panel);border-top:1px solid var(--line);align-items:center;justify-content:center;gap:8px;color:var(--mut);font-size:10px;user-select:none}
    ${R} .insp[data-mode=both] .split{display:flex}
    ${R} .split::before{content:'';width:44px;height:4px;border-radius:4px;background:#4a4160}
    ${R} .split:hover::before,${R} .split.drag::before{background:var(--ac)}
    ${R} .irow{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--line);border-radius:10px;background:#0f0c18;min-height:42px;cursor:pointer}
    ${R} .irow.sel{border-color:var(--ac);background:#2de2c414}
    ${R} .irow .dot{width:18px;text-align:center;color:var(--mut);flex:none}${R} .irow.sel .dot{color:var(--ac)}
    ${R} .irow .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${R} .irow em{font-style:normal;font-size:10px;padding:2px 8px;border-radius:99px;background:#2a2438;color:var(--mut);flex:none;white-space:nowrap}
    ${R} .irow.sel em{background:#2de2c433;color:#c8fff4;font-weight:700}
    ${R} .irow button{flex:none;padding:6px 12px;min-width:64px}
    ${R} .kgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:8px 12px}
    ${R} .kgrid>label{min-width:0}
    ${R} .gh{margin:4px 2px 0;font-size:11px;color:var(--mut);font-weight:600}
    ${R} .stat{display:flex;align-items:center;gap:8px;flex-wrap:wrap}${R} .stat b{padding:2px 10px;border-radius:99px;background:#2de2c433;color:#c8fff4;font-size:11px}
    ${R} [data-tl] button{position:absolute;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;text-align:center;box-shadow:0 8px 24px #0006}
    ${R} [data-tl] button.on2{filter:brightness(1.5);outline:2px solid var(--ac)}
    ${R}:not(.ui) [data-slide] [data-tl],${R}:not(.ui) [data-slide] [data-tl] *{pointer-events:auto!important}
    ${R}.tbonly [data-slide]>:not([data-tl]){visibility:hidden!important}
    ${R}.tbonly [data-slide]{outline-color:var(--ac)!important}
    @supports (height:100dvh){${R}{height:100dvh;bottom:auto}}
    ${R} .top{padding-top:max(8px,env(safe-area-inset-top));padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right))}
    ${R} .top>*{flex:none}${R} .top>.grow{flex:1 1 0;min-width:0}${R} .top{overflow-x:auto;scrollbar-width:none}
    @media (pointer:coarse){${R} button{min-height:38px}${R} input[type=range]{height:30px}${R} input[type=checkbox]{width:24px;height:24px}${R} .num input[type=number]{width:64px}
      ${R} .sec h5{padding:11px 12px}${R} .split{height:24px}${R} .htabs button{min-height:40px}}
    @media (max-width:820px){${R}.big .stage{flex:1 1 26%}${R}.big .insp{flex:1 1 74%}${R} .top strong,${R} .top .name{display:none}${R} .body{display:flex;flex-direction:column}${R} .stage{flex:1 1 42%}${R} .canvas{margin:6px}${R} .rail{order:2;flex:none;flex-direction:row;overflow:auto;max-height:64px;align-items:center;padding:5px 6px;border-top:1px solid var(--line);border-inline-end:0}
      ${R} .rail>h3,${R} .screens h4{display:none}${R} .slide{width:auto}${R} .screens{flex-direction:row;margin:0;align-items:center;border-inline-start:0;padding-inline-start:4px}${R} .screens button{white-space:nowrap}${R} .insp{order:3;flex:1 1 58%;border-inline-start:0;border-top:1px solid var(--line)}
      ${R} .htabs{padding:5px 6px;gap:3px}${R} .htabs button{padding:6px 2px;font-size:12px;min-width:0;white-space:nowrap}
      ${R} .pn{padding-bottom:24vh}${R} .selbar button{padding:6px 9px;font-size:12px}${R} .testbar{padding:0 6px 6px}${R} .testbar select{max-width:48vw}
      ${R} [data-pick],${R} [data-need]{max-height:56px!important;margin:6px 6px 0!important;font-size:12px}
      ${R} .insp[data-mode=both] .pi{max-height:var(--pi,34%)}${R} .insp.hassel[data-mode=both] .pi{max-height:var(--pi,58%)}}
    @media (max-height:560px) and (min-width:560px) and (orientation:landscape){${R} .top{padding-block:4px}${R} .body{display:grid;grid-template-columns:minmax(0,1fr) min(46%,360px);grid-template-rows:auto minmax(0,1fr)}
      ${R} .rail{grid-column:1/-1;grid-row:1;flex-direction:row;overflow:auto;max-height:46px;align-items:center;padding:4px 8px;border-inline-end:0;border-bottom:1px solid var(--line)}${R} .rail>h3,${R} .screens h4{display:none}
      ${R} .slide{width:auto;padding:4px 10px}${R} .screens{flex-direction:row;margin:0;border-inline-start:0;align-items:center}${R} .screens button{white-space:nowrap;padding:4px 10px}
      ${R} .stage{grid-column:1;grid-row:2}${R} .insp{grid-column:2;grid-row:2;order:0}${R} .canvas{margin:4px}${R} .htabs{padding:4px}${R} .htabs button{padding:4px}
      ${R} .noslides .rail{display:none}${R} .insp[data-mode=both] .pi{max-height:var(--pi,40%)}${R} [data-pick],${R} [data-need]{max-height:44px!important;margin:4px 4px 0!important;font-size:12px}}
    ${R}.play .insp,${R}.play .rail{display:none}${R}.play .body{display:flex;flex-direction:column}`;

  /* ---------- طبقة التعديل: تحريك/تكبير/دوران/إخفاء أي عنصر الملف أضافه (تشتغل في المحرر واللعب) ----------
     القيم محفوظة في بارامترات الملف: _adv0_x y z s r h (الرقم = ترتيب إضافة العنصر) */
  function layer(p, host, unit) {
    const list = [], huds = [];
    /* عناصر 2D (HTML) اللي الملف بيضيفها على الشاشة: _hud0_x y (٪ من الشاشة) s h */
    const hud = (i, k, d) => { const v = +p[`_hud${i}_${k}`]; return p[`_hud${i}_${k}`] != null && isFinite(v) ? v : d; };
    const applyHud = () => huds.forEach(n => {
      const i = hudKey(n);
      const [ux, uy] = unit || ['vw', 'vh'], s = hud(i, 's', 1);
      n.style.translate = hud(i, 'x', 0) || hud(i, 'y', 0) ? hud(i, 'x', 0) + ux + ' ' + hud(i, 'y', 0) + uy : '';
      n.style.scale = s * hud(i, 'sx', 1) + ' ' + s * hud(i, 'sy', 1);
      n.style.rotate = hud(i, 'r', 0) + 'deg'; n.style.visibility = hud(i, 'h', 0) ? 'hidden' : '';
      applyInner(n);
    });
    /* عنصر داخل شاشة (زر / عنوان / صورة): _el{مفتاح}_x y r s sx sy h */
    const elKey = n => {
      let id = n.dataset.hawaKey || n.id;
      if (!id) {
        let text = [...n.childNodes].filter(t => t.nodeType === 3).map(t => t.textContent.trim()).join('');
        if (!text) for (let a = n; a.parentElement && !huds.includes(a); a = a.parentElement) text += '.' + [...a.parentElement.children].indexOf(a);
        id = n.tagName + '|' + text;
      }
      let h = 5381; for (const ch of String(id)) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0;
      return h.toString(36);
    };
    function applyInner(root) {
      if (!Object.keys(p).some(k => k.startsWith('_el'))) return;
      const [ux, uy] = unit || ['vw', 'vh'];
      for (const n of root.querySelectorAll('*')) {
        const pre = '_el' + elKey(n) + '_', v = (k, d) => p[pre + k] != null && isFinite(+p[pre + k]) ? +p[pre + k] : d;
        const has = ['x', 'y', 'r', 's', 'sx', 'sy', 'h'].some(k => p[pre + k] != null);
        if (!has) { if (n.dataset.hawaEdited) { n.style.translate = n.style.scale = n.style.rotate = n.style.visibility = ''; delete n.dataset.hawaEdited; } continue; }
        n.dataset.hawaEdited = '1';
        if (getComputedStyle(n).display === 'inline') n.style.display = 'inline-block';
        n.style.translate = v('x', 0) + ux + ' ' + v('y', 0) + uy;
        n.style.scale = v('s', 1) * v('sx', 1) + ' ' + v('s', 1) * v('sy', 1);
        n.style.rotate = v('r', 0) + 'deg'; n.style.visibility = v('h', 0) ? 'hidden' : '';
      }
    }
    const hudKey = n => n.dataset.hawaKey || String(huds.filter(x => !x.dataset.hawaKey).indexOf(n));
    const track = n => { if (n instanceof HTMLElement && !/^(STYLE|SCRIPT|LINK)$/.test(n.tagName) && !huds.includes(n)) huds.push(n); };
    const num = (i, k, d) => { const v = +p[`_adv${i}_${k}`]; return p[`_adv${i}_${k}`] != null && isFinite(v) ? v : d; };
    function restore() {
      for (const t of list) if (t.base) {
        const o = t.obj, b = t.base;
        o.position.copy(b.p); o.scale.copy(b.s); o.rotation.copy(b.r); if (o.isSprite) o.material.rotation = b.m; o.visible = b.v;
      }
    }
    const keyOf = t => t.obj.userData.hawaKey || String(list.filter(x => !x.obj.userData.hawaKey).indexOf(t));
    function apply() {
      list.forEach(t => {
        const i = keyOf(t);
        const o = t.obj, d = Math.PI / 180, s = num(i, 's', 1);
        t.base = {p: o.position.clone(), s: o.scale.clone(), r: o.rotation.clone(), m: o.isSprite ? o.material.rotation : 0, v: o.visible};
        o.position.x += num(i, 'x', 0); o.position.y += num(i, 'y', 0); o.position.z += num(i, 'z', 0);
        o.scale.x *= s * num(i, 'sx', 1); o.scale.y *= s * num(i, 'sy', 1); o.scale.z *= s * num(i, 'sz', 1);
        const rz = (num(i, 'rz', 0) + num(i, 'r', 0) * (o.isSprite ? 1 : 0)) * d;
        if (o.isSprite) o.material.rotation += rz;
        else { o.rotation.x += num(i, 'rx', 0) * d; o.rotation.y += (num(i, 'ry', 0) + num(i, 'r', 0)) * d; o.rotation.z += rz; }
        if (num(i, 'h', 0)) o.visible = false;
      });
    }
    function run(fn, self, args) {
      const proto = window.THREE.Object3D.prototype, add = proto.add;
      proto.add = function (...objs) {
        for (const o of objs) if (!run.skip && o && o.isObject3D && list.length < 40 && !list.some(t => t.obj === o)) list.push({obj: o});
        return add.apply(this, objs);
      };
      const body = document.body, old = {appendChild: body.appendChild, append: body.append, insertBefore: body.insertBefore};
      body.appendChild = n => { track(n); return host ? host.appendChild(n) : old.appendChild.call(body, n); };
      body.append = (...ns) => ns.forEach(n => { track(n); host ? host.append(n) : old.append.call(body, n); });
      body.insertBefore = (n, ref) => { track(n); return host ? host.appendChild(n) : old.insertBefore.call(body, n, ref); };
      restore();
      try { return fn.apply(self, args); } finally { proto.add = add; Object.assign(body, old); apply(); applyHud(); }
    }
    /* العناصر الرئيسية بس (من غير أبناء عنصر تاني في القايمة) */
    const tops = () => list.map(t => ({obj: t.obj, i: keyOf(t)})).filter(({obj}) => {
      for (let a = obj.parent; a; a = a.parent) if (list.some(t => t.obj === a)) return false;
      return !!obj.parent;
    });
    return {run, tops, huds, applyHud, hudKey, elKey};
  }
  /* وسائط المستخدم من «ملفاتي»: _media{n} = المرجع · _media{n}_space = 2d أو 3d (بتشتغل في المحرر واللعب) */
  function spawnMedia(L, p, root) {
    const K = window.HawaKit, T = window.THREE, made = [];
    for (const key of Object.keys(p).filter(k => /^_media\d+$/.test(k))) {
      const ref = p[key], url = K?.resolveParamValue(ref), id = 'm' + key.slice(6); if (!url) continue;
      const kind = K.mediaValueKind(ref) || 'file';
      L.run(() => {
        if (p[key + '_space'] === '3d' && (kind === 'image' || kind === 'video')) {
          const src = document.createElement(kind === 'image' ? 'img' : 'video');
          const tex = kind === 'video' ? new T.VideoTexture(src) : new T.Texture(src);
          const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({map: tex, side: T.DoubleSide, transparent: true}));
          mesh.name = K.mediaLabel(ref); mesh.userData.hawaKey = id; mesh.position.set(1.3, 1.4, 0);
          src.addEventListener(kind === 'image' ? 'load' : 'loadedmetadata', () => { mesh.geometry.dispose(); mesh.geometry = new T.PlaneGeometry((src.videoWidth || src.width) / (src.videoHeight || src.height) || 1, 1); tex.needsUpdate = true; });
          if (kind === 'video') { src.muted = src.loop = src.autoplay = src.playsInline = true; }
          src.src = url; if (kind === 'video') src.play().catch(() => {});
          root.add(mesh); made.push(() => { root.remove(mesh); tex.dispose(); src.removeAttribute('src'); });
        } else {
          const box = document.createElement('div'); box.dataset.hawaKey = id; box.title = K.mediaLabel(ref);
          box.style.cssText = 'position:fixed;left:6%;top:8%;z-index:50;width:' + (kind === 'audio' ? '40%' : '32%');
          if (kind === 'image' || kind === 'video' || kind === 'audio') {
            const m = document.createElement(kind === 'image' ? 'img' : kind); m.src = url; m.style.cssText = 'width:100%;display:block'; m.draggable = false;
            if (kind !== 'image') { m.controls = true; m.playsInline = true; } box.appendChild(m);
            if (kind !== 'image') box.style.paddingTop = '18px', box.style.background = '#0008';
          } else {
            box.style.height = '60%'; box.style.background = '#fff'; box.style.paddingTop = '18px';
            const inner = document.createElement('div'); inner.style.cssText = 'height:100%;overflow:auto'; box.appendChild(inner);
            if (window.HawaDocViewer) window.HawaDocViewer.create(inner, ref, {}); else { const f = document.createElement('iframe'); f.src = url; f.style.cssText = 'width:100%;height:100%;border:0'; inner.appendChild(f); }
          }
          document.body.appendChild(box); made.push(() => box.remove());
        }
      }, null, []);
    }
    return () => made.splice(0).forEach(f => f());
  }

  /* يلف Game الخاص بملف متقدم وقت التشغيل */
  function hook(G, s) {
    const L = layer(s.p || (s.p = {})), on = G.onUpdate;
    /* مواضع أزرار اللمس اللي عدّلتها في المحرر المتقدم: المحرك بيطبّقها لما الملف يعمل Game.touch.show */
    const tbMap = window.__hawaTb || (window.__hawaTb = {}), tbIds = [];
    for (const k of Object.keys(s.p)) { const m = /^_tb_(.+)_(x|y|s|sx|sy|r|h)$/.exec(k); if (m && isFinite(+s.p[k])) { (tbMap[m[1]] || (tbMap[m[1]] = {}))[m[2]] = +s.p[k]; tbIds.push(m[1]); } }
    let first = true;
    G.onUpdate = fn => { if (typeof fn === 'function') on.call(G, dt => L.run(fn, null, [dt])); };
    on.call(G, () => { if (first) { first = false; const stop = spawnMedia(L, s.p, G.__hawaRoot), u = G.__hawaRoot.userData, prev = u.__bqCleanup; u.__bqCleanup = () => { stop(); tbIds.forEach(id => delete tbMap[id]); if (prev) prev(); }; } L.run(() => {}, null, []); });
    return L;
  }

  /* ---------- محرر العالم الفراغي: السلايدات وحالاتها كلها جاية من ملف البرمجة نفسه ---------- */
  /* حركات شخصية المحرك: الملف بيختار منها بالمفتاح ويسميها زي ما هو عايز */
  const POSES = ['idle', 'walk', 'run', 'jump', 'fall', 'crouch', 'sit', 'punch', 'hit', 'wave', 'fly', 'die'];
  const is2d = v => /^(2d|ui|hud|menu)$/i.test(v || '');

  function openWorld(s, save, done) {
    const T = window.THREE, p = s.p || (s.p = {});
    const {openVoiceRecorder, makeManRig, findJoint, expandSchema, schemaOf, resolvedParams, animRig, getFileLinks, linkFindFile, buildSobjGhost, sceneObjToMesh, defOf, state, autoLinkFromCode, openMyFilesPicker, storeMediaFile, mediaLabel, paramAccept, gfxBridge, media,
      objPickOpen, groupEntry, refNamesOf, isObjectParamType, isMultiObjParamType, isGroupParamType} = window.HawaKit || {};
    if (!makeManRig) return alert('المحرك لسه بيحمّل، جرّب تاني.');
    document.getElementById('hawaAdvEditor')?.remove();
    const w = document.createElement('div'); w.id = 'hawaAdvEditor'; w.dir = 'rtl';
    const R = '#hawaAdvEditor';
    const css = skin(R) + `
      ${R}>svg{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5}${R}>svg g circle,${R}>svg g text{pointer-events:all;cursor:grab;touch-action:none}
      ${R} .flat{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden}
      ${R} [data-slide]{position:relative;overflow:hidden;container-type:size;flex:none}
      ${R}.ui .flat [data-slide]{pointer-events:auto;touch-action:none;background:#0b1220;outline:2px solid #3a3150}
      ${R}:not(.ui) [data-slide] *{pointer-events:none!important}
      ${R}:not(.ui):not(.play) [data-cover]{display:none!important}
      ${R}.play .insp,${R}.play .rail,${R}.play>svg,${R}.play .selbar{display:none!important}${R}.play .body{display:flex!important;flex-direction:column}${R}.play .stage{flex:1}`;
    w.innerHTML = '<style>' + css + '</style><div class="top" data-bar><strong>المحرر المتقدم</strong><span class="name" data-title></span><span class="grow" data-msg></span></div><div class="body">'
      + '<nav class="rail"><h3>السلايدات والشاشات</h3><div data-slidetabs style="display:contents"></div></nav>'
      + '<div class="stage"><div data-pick style="display:none;margin:10px 10px 0;padding:8px 12px;border-radius:10px;background:#3b2a07;border:1px solid #f5b942;max-height:110px;overflow:auto"></div><div data-need style="display:none;margin:10px 10px 0;padding:8px 12px;border-radius:10px;background:#7c2d12;white-space:pre-line;max-height:90px;overflow:auto"></div>'
      + '<div class="canvas"><div data-view style="position:absolute;inset:0;overflow:hidden;touch-action:none"></div>'
      + '<div data-flat class="flat"><div data-slide dir="rtl"></div></div><div data-why style="display:none;position:absolute;left:12px;right:12px;top:12px;padding:10px;background:#3b2a07;border:1px solid #f5b942;border-radius:10px;z-index:4;text-align:center"></div>'
      + '<div data-selbar class="selbar" hidden></div></div><div data-testbar class="testbar" hidden></div></div>'
      + '<aside class="insp" data-mode="both"><div data-tabs class="htabs"></div><div data-jump class="jump"></div><div data-pi class="pi"></div><div data-split class="split" title="اسحب لتكبير/تصغير قائمة العناصر"></div><div data-pn class="pn"></div></aside></div><svg data-giz></svg>';
    document.body.appendChild(w);
    const q = k => w.querySelector('[data-' + k + ']'), view = q('view'), pn = q('pn'), pi = q('pi'), slide = q('slide'), insp = w.querySelector('.insp');
    const say = t => { q('msg').textContent = t; };
    const el = (tag, css, parent, text) => { const n = document.createElement(tag); n.style.cssText = css || ''; if (text != null) n.textContent = text; if (parent) parent.appendChild(n); return n; };
    const btn = (t, fn, parent) => { const b = el('button', '', parent, t); b.type = 'button'; b.onclick = fn; return b; };

    const renderer = new T.WebGLRenderer({antialias: true});
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;cursor:grab';
    view.appendChild(renderer.domElement);
    const camera = new T.PerspectiveCamera(50, 1, .05, 500);
    const orbit = {yaw: 0, pitch: .12, dist: 4.5, y: 1.3};
    let fitted = 0;

    /* ---------- حالة المعاينة (مابتتحفظش في الملف) ---------- */
    const V = {slide: null, screen: null, view: '3d', move: 'idle', free: false, look: {yaw: 0, pitch: 0}};
    const chosen = {};         // الحالة المختارة لكل مجموعة، عشان تفضل بعد إعادة التشغيل
    const over = {};           // قيم بارامترات مؤقتة (حالة بتتجرّب)
    let scene, rig, root, L;
    let ups = [], found = new Map(), keyFns = [], timers = [], declared = [], touchBtns = new Set(), touchDefs = new Map(), tl = null, tlSig = '', virt = new Set(), tapped = new Set();
    let fileCam = null, fp = false;
    const conns = new Map(), missing = new Set(), shared = new Map(), sharedFns = [];
    const live = () => ({...p, ...over});
    const params = o => resolvedParams ? resolvedParams(o) : o;

    /* كل كود للملف بيتنفّذ من هنا: نلقط مستمعات الكيبورد والمؤقتات عشان نشغّلها ونقفلها */
    function run(fn, self, args) {
      const saved = [window, document].map(t => [t, t.addEventListener, Object.prototype.hasOwnProperty.call(t, 'addEventListener')]);
      for (const [t, add] of saved) t.addEventListener = function (type, h, o) { if (/^key/.test(type) && typeof h === 'function') keyFns.push({type, h});
        else if (/^(mouse|pointer|touch|wheel$|click$|dblclick$|contextmenu$)/.test(type) && typeof h === 'function') gateInput(t, add, type, h, o);
        else add.call(t, type, h, o); };
      /* اللي الملف بيضيفه بعدين (setTimeout / requestAnimationFrame) يظهر في المعاينة، مش ورا المحرر */
      const si = window.setInterval, st = window.setTimeout, raf = window.requestAnimationFrame, my = gen;
      const later = cb => typeof cb !== 'function' ? cb : (...a) => { if (my === gen && alive) try { run(cb, null, a); } catch (e) { sayErr(e); } };
      window.setInterval = function (cb, ...a) { const id = si.call(window, later(cb), ...a); timers.push(id); return id; };
      window.setTimeout = function (cb, ...a) { return st.call(window, later(cb), ...a); };
      window.requestAnimationFrame = function (cb) { return raf.call(window, later(cb)); };
      try { return L.run(fn, self, args); }
      finally { for (const [t, add, own] of saved) { if (own) t.addEventListener = add; else delete t.addEventListener; } window.setInterval = si; window.setTimeout = st; window.requestAnimationFrame = raf; }
    }
    let gen = 0, alive = true, lastErr = '';
    /* ماوس/لمس الملف: وأنت بتعدّل مابيوصلوش خالص. في «▶ جرّب» بس، ومن جوه المعاينة (الإفلات من أي مكان عشان مايعلقش) */
    let inputs = [];
    function gateInput(t, add, type, h, o) {
      const my = gen, release = /(up|end|cancel|leave|out)$/.test(type);
      const fn = e => { if (my === gen && alive && (release || (test && w.querySelector('.canvas').contains(e.target)))) try { run(h, t, [e]); } catch (err) { sayErr(err); } };
      add.call(t, type, fn, o); inputs.push([t, type, fn, o]);
    }
    const sayErr = e => { lastErr = e.message; need('⚠ خطأ في الملف: ' + e.message); };

    const need = t => { if (missing.has(t)) return; missing.add(t); const n = q('need'); n.style.display = 'block'; n.textContent = [...missing].join('\n'); };

    /* ---------- تشغيل/إعادة تشغيل الملف من الصفر ---------- */
    let extra = 0;
    function dispose() {
      if (!root) return;
      /* نفس اللي بيحصل عند إيقاف اللعبة: الملف ينضف نفسه، وعلامة «المنيو مفتوحة» ماتفضلش معلّقة للملف اللي بعده */
      for (const fn of cleanups) try { run(fn, null, []); } catch (e) { console.warn(e); }
      cleanups.clear(); window.hawa_in_menu = false;
      for (const [t, type, fn, o] of inputs) t.removeEventListener(type, fn, o); inputs = [];
      if (document.pointerLockElement) document.exitPointerLock?.();
      try { root.userData.__bqCleanup?.(); } catch (e) { console.warn(e); }
      stopMedia(); timers.forEach(clearInterval); timers = []; keyFns = []; ups = []; declared = []; touchBtns = new Set(); touchDefs = new Map(); tl = null; tlSig = ''; virt = new Set(); tapped = new Set(); found = new Map(); sharedFns.length = 0; shared.clear();
      slide.innerHTML = '';
      scene.traverse(o => {
        o.geometry?.dispose?.();
        for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose?.(); }
      });
    }
    let stopMedia = () => {};
    const cleanups = new Set();
    function build() {
      dispose(); gen++; lastErr = ''; window.hawa_in_menu = false;
      missing.clear(); conns.clear(); q('need').style.display = 'none'; extra = 0; fileCam = null; fp = false;
      scene = new T.Scene(); scene.background = new T.Color('#1f2937');
      const sun = new T.DirectionalLight(0xffffff, .7); sun.position.set(3, 6, 4);
      rig = makeManRig(); root = new T.Group(); playerTouched = false; chars = []; posed = [];
      scene.add(new T.HemisphereLight(0xffffff, 0x334155, 1.1), new T.GridHelper(20, 20, 0x64748b, 0x374151), sun, rig.root, root);
      L = layer(p, slide, ['cqw', 'cqh']);

      const S = state ? state() : {};
      const show3d = (obj, name) => {
        const g = new T.Group(); g.name = name; g.add(obj);
        g.position.set((extra % 2 ? -1 : 1) * (1.6 + Math.floor(extra / 2) * 1.4), 0, 0); extra++;
        scene.add(g); return g;
      };
      const sobjMesh = def => { const m = def && buildSobjGhost?.(def); return m ? m.clone() : null; };
      /* كائن واحد من المشهد بنفس شكل Game.find وقت اللعب (position / rotation / mesh ...) */
      function findOne(name) {
        const n = String(name || '').trim();
        if (found.has(n)) return found.get(n);
        let ent = null;
        const was = L.run.skip; L.run.skip = true; // كائن المعاينة المتصل مش من عناصر الملف
        try {
          const o = (S.objs || []).find(o => String(o.name).trim() === n);
          const m = o && (o.type === 'sobj' ? sobjMesh(defOf(o.def)) : sceneObjToMesh(o));
          if (m) {
            if (o.type !== 'sobj') m.scale.fromArray(o.scl || [1, 1, 1]);
            /* الكائنات الضخمة (أرضيات/حوائط) بتتصغر عشان ماتغطيش المعاينة */
            const size = new T.Box3().setFromObject(m).getSize(new T.Vector3()), max = Math.max(size.x, size.y, size.z);
            if (max > 3) m.scale.multiplyScalar(3 / max);
            const g = show3d(m, n);
            g.position.y = -Math.min(0, new T.Box3().setFromObject(m).min.y);
            ent = {mesh: g, object: {...o, pos: g.position.toArray()}, name: n, type: o.type, props: params(o.p || {}),
              position: g.position, rotation: g.rotation, scale: g.scale,
              hide() { g.visible = false; }, show() { g.visible = true; }, hideBody: noop,
              dist: () => g.position.distanceTo(rig.root.position),
              setColor(hex) { g.traverse(x => { if (x.isMesh && x.material?.color) { x.material = x.material.clone(); x.material.color.set(hex); } }); },
              setScale(x, y, z) { if (y == null) y = z = x; g.scale.set(+x || 1, +y || 1, +z || 1); },
              setPosition(x, y, z) { g.position.set(+x || 0, +y || 0, +z || 0); }};
          }
        } catch (e) { console.warn(e); }
        L.run.skip = was;
        if (!ent) need('⚠ «' + n + '» مش ظاهر هنا — حطه في العالم ووصّله بالملف عشان تشوفه.');
        conns.set('كائن: ' + n, !!ent); found.set(n, ent); return ent;
      }
      /* اسم واحد · مجموعة group:اسم · قائمة كائنات (type:'objects') */
      function findObj(ref) {
        const n = String(ref == null ? '' : ref).trim();
        if (!n || n === '[]') { if (!unpicked().length) need('⚠ الملف مستني كائن متصل: حدد البارامتر من برّه (⚙ البارامترات) أو من هنا.'); return null; }
        const isList = Array.isArray(ref) || n[0] === '[' || n.startsWith('group:');
        if (!isList) return findOne(n);
        return groupEntry?.(ref, findOne) || null;
      }
      const linked = [];
      for (const l of getFileLinks?.(s) || []) {
        const file = linkFindFile(l.kind, l.id);
        if (!file) need('⚠ فيه ملف متصل مش موجود — وصّله تاني.');
        else if (l.kind === 'sobj') { const m = sobjMesh(file); if (m) show3d(m, file.name); else need('⚠ الكائن المتصل «' + file.name + '» مش هيظهر في المعاينة.'); }
        else if (l.kind === 'script') linked.push(file);
        if (file) conns.set((l.kind === 'sobj' ? 'كائن برمجي: ' : 'ملف: ') + file.name, l.kind === 'sobj' || l.kind === 'script');
        else need('⚠ الملف متصل بـ «' + file.name + '» ومش بيتعرض هنا — جرّبه وقت اللعب.');
      }
      const wanted = [...String(s.code).matchAll(/\/\/\s*@(?:connect|link\s+\w+\s*:)\s*([^\n\r]+)|findFileByName\s*\(\s*['"]([^'"]+)['"]/g)].map(m => (m[1] || m[2]).trim());
      const have = (getFileLinks?.(s) || []).map(l => linkFindFile(l.kind, l.id)?.name || '');
      wanted.forEach(n => { if (!have.some(h => h.includes(n))) conns.set('مطلوب: ' + n, false), need('⚠ الملف محتاج يتصل بـ «' + n + '» — وصّله الأول.'); });

      const base = gameApi(findObj);
      const exec = (file, code, api) => {
        const G = stub(api);
        try { code = gfxBridge ? gfxBridge(code) : code; } catch (_) {}
        run(new Function('Game', 'root', 'game', code), null, [G, root, G]);
      };
      try { exec(s, s.code, base); } catch (e) { sayErr(e); }
      /* كل اللي متحدد في بارامترات الكائنات يظهر، حتى لو الملف لسه ماطلبهوش (مستني زرار أو حدث) */
      for (const e of objParams()) for (const n of refNamesOf?.(live()[e.key] ?? e.value) || []) try { findObj(n); } catch (err) { console.warn(err); }
      drawPick();
      /* الكاميرا تبعد كفاية عشان كل الكائنات المتحددة تبقى في الكادر (من غير ما تلغي تقريب المستخدم) */
      if (extra > fitted) { fitted = extra; orbit.dist = Math.max(orbit.dist, 6.5 + extra * .8); orbit.pitch = Math.max(orbit.pitch, .35); }
      /* ملفات البرمجة المتصلة بتشتغل معاه في المعاينة */
      for (const file of linked) try {
        const own = Object.create(base);
        Object.defineProperty(own, 'params', {get: () => params(file.p || {})});
        own.defineParams = list => { file.p = file.p || {}; for (const e of list || []) if (e.key && file.p[e.key] === undefined) file.p[e.key] = e.value; };
        exec(file, file.code, own);
      } catch (e) { need('⚠ الملف المتصل «' + file.name + '» ماشتغلش هنا: ' + e.message); }
      stopMedia = spawnMedia(L, p, root);
      ups.push(() => {}); // عشان التعديل يتطبق حتى لو الملف من غير onUpdate
      for (const d of declared) if (groupKey(d) in chosen) applyState(d, chosen[groupKey(d)]);
      reopen();
      probeScreens();
    }

    const noop = () => null;
    const none = new Proxy(function () { return null; }, {get: (o, k) => typeof k !== 'string' || k === 'then' ? undefined : none});
    const stub = obj => new Proxy(obj || {}, {get: (o, k) => k in o ? o[k] : none});
    /* ---------- Game المعاينة: الكاميرا والجرافيكس والكيبورد واللاعب شغالين بجد ---------- */
    function gameApi(findObj) {
      const eye = () => { const v = new T.Vector3(0, .12, .12); rig.head.updateWorldMatrix(true, false); return rig.head.localToWorld(v); };
      const setFp = on => { fp = !!on; if (on) fileCam = null; return fp; };
      const setCam = (a, b) => { const c = b === undefined && a && typeof a === 'object' ? a : b; fileCam = c || null; if (c) fp = false; };
      const moving = () => V.move === 'walk' || V.move === 'run';
      const parts = kind => rig.head.children.filter(m => m.userData.hawaPart && (!kind || m.userData.hawaPart === kind));
      const player = stub({
        get position() { return rig.root.position; },
        get velocity() { return new T.Vector3(0, V.move === 'jump' ? 6 : V.move === 'fall' ? -12 : 0, moving() ? (V.move === 'run' ? 7 : 3) : 0); },
        get grounded() { return !['jump', 'fall', 'fly'].includes(V.move); },
        get yaw() { return rig.root.rotation.y; }, get pitch() { return V.look.pitch; },
        get mesh() { return rig.root; }, get root() { return rig.root; }, get head() { return rig.head; },
        getJoint: n => findJoint(rig, n),
        setLimb: (n, x, y, z) => { const j = findJoint(rig, n); j?.rotation.set(+x || 0, +y || 0, +z || 0); return !!j; },
        setJoint: (n, x, y, z) => player.setLimb(n, x, y, z),
        addJoint: (parent, name, o = {}) => { const g = new T.Group(); g.name = name; if (o.pos) g.position.fromArray(o.pos); if (o.rot) g.rotation.set(...o.rot); (parent && findJoint(rig, parent) || rig.root).add(g); return g; },
        getParts: kind => parts(kind).map(object => ({kind: object.userData.hawaPart, object})),
        hideJointOwnMeshes: n => ownMeshes(n, false), showJointOwnMeshes: n => ownMeshes(n, true), removeJointOwnMeshes: n => ownMeshes(n, false),
        setBodyScale: k => { playerTouched = true; rig.root.scale.setScalar(1.2 * Math.max(.2, Math.min(6, +k || 1))); return true; },
        hidePart: kind => { playerTouched = true; parts(kind).forEach(m => { m.visible = false; }); return parts(kind).length; },
        showPart: kind => { parts(kind).forEach(m => { m.visible = true; }); return parts(kind).length; },
        hideJoint: n => { playerTouched = true; const j = findJoint(rig, n); if (j) j.visible = false; return !!j; },
        showJoint: n => { const j = findJoint(rig, n); if (j) j.visible = true; return !!j; },
        getHeadBounds() {
          const head = rig.head, box = new T.Box3(); let any = false;
          head.updateWorldMatrix(true, true);
          head.children.forEach(m => { if (m.userData.hawaPart === 'hair' && m.visible) { box.expandByObject(m); any = true; } });
          if (!any) return {min: [-.2, 0, -.2], max: [.2, .35, .2], top: .35, fallback: true};
          box.applyMatrix4(new T.Matrix4().copy(head.matrixWorld).invert());
          return {min: box.min.toArray(), max: box.max.toArray(), top: box.max.y};
        },
        setFirstPerson: setFp, isFirstPerson: () => fp, getEyePosition: () => eye()
      });
      const ownMeshes = (n, on) => { playerTouched = true; const j = findJoint(rig, n); j?.children.forEach(m => { if (m.isMesh) m.visible = on; }); return !!j; };
      const me = () => ({id: 'local', slot: 1, name: 'لاعب', username: 'لاعب', local: true, isHost: true, mesh: rig.root, position: rig.root.position, yaw: rig.root.rotation.y, state: {}});
      const setShared = (k, v) => { shared.set(k, v); sharedFns.forEach(([key, fn]) => { if (key === k) try { fn(v, k); } catch (e) { sayErr(e); } }); };
      const down = c => virt.has(c);
      return {
        THREE: T, root, player, camera, renderer,
        setPlayerLimb: (i, n, x, y, z) => player.setLimb(n, x, y, z),
        get scene() { return scene; },
        get params() { return params(live()); },
        defineParams(list) { for (const e of list || []) if (e.key && p[e.key] === undefined) p[e.key] = e.value; },
        setParam(k, v) { over[k] = v; return true; },
        onUpdate(fn) { if (typeof fn === 'function') ups.push(fn); },
        onStop(fn) { if (typeof fn === 'function') cleanups.add(fn); }, onCleanup(fn) { if (typeof fn === 'function') cleanups.add(fn); },
        onStart(fn) { if (typeof fn === 'function') { let done = false; ups.push(dt => { if (!done) { done = true; fn(dt); } }); } },
        /* الملف بيعلن سلايداته: {slide:'اسم السلايد', view:'player'|'2d'|'3d', label, states:{key:'اسم'}, value, set(key)} */
        createCharacter(look) { const was = L.run.skip; L.run.skip = true; try { return window.HawaKit.createCharacter(look); } finally { L.run.skip = was; } },
        defineStates(d) { if (d && d.states) declared.push({...d, initial: d.value}); },
        setCamera: setCam, clearCamera: () => { fileCam = null; },
        setCinematic: c => setCam(c || null), clearCinematic: () => { fileCam = null; },
        setFirstPerson: setFp, isFirstPerson: () => fp, getPlayerEyePosition: eye,
        setCameraDist: d => { orbit.dist = +d || orbit.dist; },
        setFog: (c, n, f) => { scene.fog = new T.Fog(c || 0x87ceeb, n || 20, f || 180); }, clearFog: () => { scene.fog = null; },
        setSky: c => { scene.background = new T.Color(c || 0x87ceeb); },
        find: findObj, findByName: findObj,
        findAll: n => { if (Array.isArray(n)) return n.map(findObj).filter(Boolean); const e = findObj(n); return !e ? [] : e.isGroup ? e.members.slice() : [e]; },
        setHud: html => { let h = slide.querySelector(':scope>[data-hud]'); if (!h) { h = el('div', 'position:absolute;inset:0;pointer-events:none', slide); h.dataset.hud = ''; } h.innerHTML = html; },
        clearHud: () => slide.querySelector(':scope>[data-hud]')?.remove(),
        setScreen: k => screenFromFile(k), say: t => say(String(t)), subtitle: t => say(String(t || '')), setPickable: noop,
        key: down, isKeyDown: down, inputDown: down, input: down,
        setKey: (c, d) => { d ? virt.add(c) : virt.delete(c); },
        touch: stub({show: l => { [].concat(l || []).forEach(b => { const id = typeof b === 'string' ? b : b.id || b.key; if (id == null) return; touchBtns.add(id); touchDefs.set(String(id), typeof b === 'string' ? {id: b} : b); }); }, isDown: down, wasPressed: c => tapped.delete(c), isMobile: () => true}),
        look: stub(), mouse: stub(), voice: stub(), progress: stub(), pad: stub(), gamepad: stub(), get media() { return media?.() || none; }, motion: window.HawaMotion?.api || stub(), joints: window.HawaJoints,
        getPlayer: me, getLocalPlayer: me, getAllPlayers: () => [me()], forEachPlayer: fn => fn(me()), mySlot: () => 1, isHost: () => true, isNetworked: () => false,
        getPlayerForward: () => ({x: Math.sin(rig.root.rotation.y), z: Math.cos(rig.root.rotation.y)}),
        getShared: (k, d) => shared.has(k) ? shared.get(k) : d, setShared, onShared: (k, fn) => sharedFns.push([k, fn]),
        linkGet: (k, d) => shared.has('link:' + k) ? shared.get('link:' + k) : shared.has(k) ? shared.get(k) : d, linkSet: (k, v) => setShared('link:' + k, v)
      };
    }

    /* ---------- مين يظهر: الشخصية اللي الملف صممها، ولو مفيش تصميم فشخصية المحرك ---------- */
    let playerTouched = false, chars = [], posed = [], fpHid = false;
    const focus = new T.Vector3();
    function isChar(o) {
      let marked = false, head = false, meshes = 0;
      o.traverse(n => { if (n.userData.hawaCharacter) marked = true; if (/^(head|الرأس|رأس|الراس)$/i.test(n.name)) head = true; if (n.isMesh) meshes++; });
      return marked || (head && meshes >= 8);
    }
    const onPlayer = o => { for (let a = o; a; a = a.parent) if (a === rig.root) return true; return false; };
    function cast() {
      const tops = L.tops();
      chars = tops.filter(t => !onPlayer(t.obj) && isChar(t.obj)).map(t => t.obj);
      const decls = slides().get(V.slide)?.decls || [];
      const usesPlayer = playerTouched || tops.some(t => onPlayer(t.obj)) || decls.some(d => d.view === 'player' && !d.set);
      rig.root.visible = !!test || !chars.length || usesPlayer;
      focus.set(0, 0, 0);
      if (!rig.root.visible) {
        const o = chars[0];
        /* وأنت بتعدّل: الشخصية المبرمجة تفضل ظاهرة حتى لو الملف مستنّي حدث عشان يظهرها */
        if (!L.tops().some(t => t.obj === o && p[`_adv${t.i}_h`])) o.visible = true;
        o.getWorldPosition(focus); focus.y = 0;
      }
    }
    /* تنفّس خفيف للشخصية المبرمجة عشان ماتبقاش واقفة جامدة (بيترجّع قبل كل فريم) */
    function unbreathe() { for (const [n, x, y] of posed) { n.rotation.x = x; n.rotation.y = y; } posed = []; }
    function breathe() {
      if (test) return;
      for (const c of chars) c.traverse(n => {
        const chest = /^(chest|الصدر)$/i.test(n.name), head = /^(head|الرأس|رأس|الراس)$/i.test(n.name);
        if (!chest && !head) return;
        posed.push([n, n.rotation.x, n.rotation.y]);
        if (chest) n.rotation.x += Math.sin(clock * 2.3) * .025; else n.rotation.y += Math.sin(clock * .9) * .12;
      });
    }

    /* ---------- حركات اللاعب ---------- */
    let clock = 0;
    function animate(dt) {
      const move = V.move;
      clock += dt;
      const fall = move === 'fall', fly = move === 'fly', air = move === 'jump' || fall || fly, isRun = move === 'run', moving = isRun || move === 'walk';
      const vy = move === 'jump' ? 6 * Math.cos(clock * 4) : fall ? -12 : 0;
      rig.root.rotation.set(0, 0, 0); rig.root.position.set(0, 0, 0);
      try { animRig(rig, dt, {moving, run: isRun, air, sf: moving ? 1 : 0, ph: clock * (isRun ? 11 : 7), vy, hv: moving ? (isRun ? 7 : 3) : 0, turn: 0, az: 0, camPitch: .35, local: false}); } catch (_) {}
      if (move === 'jump') rig.root.position.y = Math.max(0, Math.sin(clock * 4)) * .7;
      if (fall) rig.root.position.y = Math.max(0, 1.6 - (clock % 1.2) * 1.8);
      const cyc = Math.max(0, Math.sin(clock * 7));
      if (move === 'punch') { rig.AR.sh.rotation.x = -1.6 * cyc; rig.AR.el.rotation.x = -1.4 * (1 - cyc); rig.chest.rotation.y = .35 * cyc; }
      if (move === 'hit') { rig.chest.rotation.x = -.45 * cyc; rig.head.rotation.x = -.5 * cyc; rig.root.position.z = -.25 * cyc; }
      if (move === 'wave') { rig.AR.sh.rotation.z = -2.5; rig.AR.el.rotation.z = Math.sin(clock * 9) * .6; }
      if (move === 'sit') { for (const leg of [rig.L, rig.R]) { leg.hip.rotation.x = -1.55; leg.knee.rotation.x = 1.5; } rig.root.position.y = -.5; }
      if (move === 'crouch') { for (const leg of [rig.L, rig.R]) { leg.hip.rotation.x = -1.1; leg.knee.rotation.x = 1.9; leg.ankle.rotation.x = -.8; } rig.chest.rotation.x = .45; rig.root.position.y = -.35; }
      if (fly) { rig.root.rotation.x = .9; rig.root.position.y = .7 + Math.sin(clock * 2) * .1; for (const a of [rig.AL, rig.AR]) if (a) a.sh.rotation.x = -2.6; }
      if (move === 'die') { const k = Math.min(1, clock * 1.6); rig.root.rotation.x = -Math.PI / 2 * k * k; rig.root.position.y = .2 * k; }
    }
    /* ---------- الكاميرا: لفة المحرر، إلا لو الملف نفسه بيتحكم فيها ---------- */
    function placeCamera() {
      const {yaw, pitch, dist, y} = orbit;
      camera.fov = 50;
      camera.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(focus.x, y, focus.z);
    }
    function follow(off, lookY, world) {
      const at = rig.root.position, o = new T.Vector3().fromArray(off);
      if (!world) o.applyAxisAngle(new T.Vector3(0, 1, 0), rig.root.rotation.y + V.look.yaw);
      camera.position.copy(at).add(o); camera.lookAt(at.x, at.y + lookY, at.z);
    }
    function firstPerson() {
      rig.head.updateWorldMatrix(true, false);
      camera.position.copy(rig.head.localToWorld(new T.Vector3(0, .12, .2)));
      const yaw = rig.root.rotation.y + V.look.yaw, pit = V.look.pitch;
      camera.lookAt(camera.position.x + Math.sin(yaw) * Math.cos(pit), camera.position.y - Math.sin(pit), camera.position.z + Math.cos(yaw) * Math.cos(pit));
    }
    function applyFileCamera() {
      const c = fileCam; if (!c) return;
      const pick = v => v == null ? null : Array.isArray(v) ? v : [v.x || 0, v.y || 0, v.z || 0];
      if (c.isCamera) { camera.position.copy(c.position); camera.quaternion.copy(c.quaternion); camera.fov = c.fov || camera.fov; return; }
      const pos = pick(c.pos) || (c.x != null || c.z != null ? [c.x || 0, c.y || 0, c.z || 0] : null), at = pick(c.lookAt) || (c.lookX != null || c.lookY != null ? [c.lookX || 0, c.lookY || 0, c.lookZ || 0] : null);
      if (pos) { camera.position.fromArray(pos); camera.lookAt(...(at || [0, 1.3, 0])); }
      else follow(pick(c.offset) || [0, 2.05, -5.2], 1.35, c.worldOffset);
      if (c.fov) camera.fov = +c.fov;
    }

    const optionsOf = d => Array.isArray(d.states) ? d.states.map(x => typeof x === 'object' ? [x.key, x.label || x.key] : [x, x]) : Object.entries(d.states);
    let probing = false;
    const sigs = new Map();
    let settle = 0, userAt = -1e9, wantFocus = false;
    const screenFromFile = k => { if (probing) return; if (test) return mark(k); if (performance.now() - userAt > 1500) return; const d = declared.find(d => optionsOf(d).some(o => o[0] === k)); if (d) setTimeout(() => alive && enter(d, k), 0); };
    let test = null, testEvent = 'auto';
    /* منظور السلايد قبل ما المستخدم يحرك الكاميرا — «رجوع» بيرجّعه من غير ما يمسح أي إعداد */
    let home = null;
    function leaveHome() { if (!home) home = {orbit: {...orbit}, look: {...V.look}}; }
    function goHome() { if (home) { Object.assign(orbit, home.orbit); Object.assign(V.look, home.look); home = null; } V.free = false; }
    const homeBtn = el('button', '', w.querySelector('.canvas'), '↩ رجوع للوضع الطبيعي');
    homeBtn.type = 'button'; homeBtn.hidden = true; homeBtn.dataset.home = '';
    homeBtn.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:6;background:#f5b942;color:#1a1207;font-weight:800';
    homeBtn.onclick = goHome;
    w.querySelector('.canvas').addEventListener('contextmenu', e => e.preventDefault());
    build();
    let sel = -1, hel = null, helKey = '', tool = 'move', hudCount = -1, shown = -1, whyT = 0, labelT = 1, lastVis = '', last = performance.now();

    /* عناصر تحكم اللوحة الجانبية */
    function row(label, type, value, on, opt, parent = pn) {
      const l = el('label', '', parent, label);
      let n;
      if (type === 'select') { n = el('select', '', l); (opt.options || []).forEach(o => n.add(typeof o === 'object' ? new Option(o.label, o.value) : new Option(o, o))); }
      else if (type === 'area') n = el('textarea', '', l);
      else if (type === 'range') {
        const box = el('div', '', l); box.className = 'num';
        n = el('input', '', box); const num = el('input', '', box); n.type = 'range'; num.type = 'number';
        n.min = opt.min; n.max = opt.max; n.step = num.step = opt.step; n.value = num.value = value ?? 0;
        n.oninput = () => { num.value = n.value; on(+n.value); };
        num.oninput = () => { if (num.value !== '') { n.value = num.value; on(+num.value); } };
        n.num = num; return n;
      } else { n = el('input', '', l); n.type = type; }
      if (type === 'checkbox') n.checked = !!value; else n.value = value ?? '';
      n.oninput = () => on(type === 'checkbox' ? n.checked : n.value);
      return n;
    }
    /* المحدد حالياً (3D أو 2D) بواجهة واحدة */
    const one = k => (/^s/.test(k) ? 1 : 0);
    const hudAt = n => L.huds.indexOf(n);
    const preOf = n => !n ? null : n.dataset && n.dataset.tb != null ? `_tb_${n.dataset.tb}_` : hudAt(n) >= 0 ? `_hud${L.hudKey(n)}_` : `_el${L.elKey(n)}_`;
    function picked() {
      const t = sel >= 0 && L.tops()[sel];
      const pre = t ? `_adv${t.i}_` : hel ? helKey : null;
      if (!pre) return null;
      return {t, pre, node: t ? null : hel, get: k => +(p[pre + k] ?? one(k)), set(k, v) {
        p[pre + k] = +(+v).toFixed(3); save(); if (!t) { L.applyHud(); applyTouch(); }
        const n = pi.querySelector(`[data-k="${k}"]`); if (n) { n.value = n.num.value = p[pre + k]; }
      }};
    }
    let showHidden = false;
    /* ظاهر فعلاً؟ (اللي المستخدم أخفاه بإيده يفضل في القايمة عشان يرجّعه) */
    function shown3d(t) {
      if (p[`_adv${t.i}_h`]) return true;
      for (let a = t.obj; a; a = a.parent) if (!a.visible) return false;
      let ok = false;
      t.obj.traverseVisible(m => { const mt = (m.isMesh || m.isSprite || m.isLine || m.isPoints) && [].concat(m.material)[0]; if (mt && mt.visible !== false && !(mt.transparent && mt.opacity < .05)) ok = true; });
      return ok;
    }
    function shown2d(n) {
      if (p[preOf(n) + 'h']) return true;
      if (!n.getClientRects().length || getComputedStyle(n).visibility === 'hidden') return false;
      for (let a = n; a && a !== slide; a = a.parentElement) if (+getComputedStyle(a).opacity < .05) return false;
      return true;
    }
    const select = (a, node) => {
      if (node && node.dataset && node.dataset.tb != null && V.slide !== TB) goSlide(TB);
      sel = a; hel = node || null; helKey = preOf(hel) || '';
      if (hel) setView('2d'); else if (a >= 0) setView('3d');
      if ((a >= 0 || hel) && (tab === 'file' || tab === 'link')) tab = 'both';
      pn.scrollTop = 0; pi.scrollTop = 0; wantFocus = true; panel(); selbar();
    };
    const nameOf = (n, i) => n.dataset && n.dataset.tb != null ? 'زر ' + (n.textContent.trim() || n.dataset.tb).slice(0, 18) : (n.getAttribute('aria-label') || [...n.childNodes].filter(t => t.nodeType === 3).map(t => t.textContent.trim()).join(' ') || n.title || n.alt
      || {IMG: 'صورة', VIDEO: 'فيديو', BUTTON: 'زر', INPUT: 'حقل', CANVAS: 'رسم'}[n.tagName] || (hudAt(n) >= 0 ? 'شاشة ' + (hudAt(n) + 1) : 'مربع ' + ((i || 0) + 1))).slice(0, 24);
    const size = k => [k, {s: 'الحجم كله', sx: 'العرض X', sy: 'الطول Y', sz: 'العمق Z'}[k], .1, 5, .05];
    function resetSel() {
      const c = picked(); if (!c) return;
      Object.keys(p).filter(k => k.startsWith(c.pre)).forEach(k => delete p[k]); save(); L.applyHud(); applyTouch(); panel();
    }
    /* شريط التحديد العائم: الأداة + إلغاء التحديد جنب بعض */
    function selbar() {
      const bar = q('selbar'), c = picked(); bar.hidden = !c; bar.innerHTML = ''; if (!c) return;
      for (const [k, label] of [['move', '✥ تحريك'], ['rot', '⟳ تدوير'], ['scale', '⤢ حجم']]) btn(label, () => { tool = k; selbar(); }, bar).className = k === tool ? 'on' : '';
      btn('↺ الأصل', resetSel, bar);
      btn('✕ إلغاء التحديد', () => select(-1, null), bar).className = 'x';
    }
    let tab = 'file';
    function section(title, screen, parent = pn) {
      const box = el('section', '', parent); box.className = 'sec';
      if (screen) box.dataset.screen = screen;
      el('h5', '', box, title).onclick = () => box.classList.toggle('closed');
      return box;
    }
    function jumpTo(node) {
      if (!node) return;
      node.classList.remove('closed');
      pn.scrollTo({top: node.offsetTop - 8, behavior: 'smooth'});
      node.classList.add('flash'); setTimeout(() => node.classList.remove('flash'), 1200);
    }
    /* اللوحة: «الاتنين» = العناصر فوق وإعدادات السلايد تحتها في نفس الوقت (والفاصل بينهم بيتسحب) */
    function panel() {
      pn.innerHTML = ''; pi.innerHTML = ''; q('jump').innerHTML = ''; const tabs = q('tabs'); tabs.innerHTML = '';
      for (const [k, label] of [['both', '⧉ الاتنين'], ['item', 'العناصر'], ['file', 'السلايد'], ['link', 'المتصلات']]) btn(label, () => { tab = k; pn.scrollTop = 0; wantFocus = true; panel(); }, tabs).className = k === tab ? 'on' : '';
      const big = btn(w.classList.contains('big') ? '⤡' : '⤢', () => { w.classList.toggle('big'); panel(); }, tabs); big.title = 'كبّر/صغّر اللوحة'; big.className = 'bigbtn'; big.style.flex = 'none';
      insp.dataset.mode = tab;
      if (tab === 'link') {
        if (!conns.size) el('span', '', pn, 'الملف مش معتمد على أي كائن أو ملف متصل.').className = 'mut';
        for (const [name, ok] of conns) { const c = el('div', '', pn); c.className = 'card'; el('span', '', c, name); el('span', 'color:' + (ok ? '#4ade80' : '#fbbf24'), c, ok ? '✔ ظاهر' : '✖ محتاج توصيل'); }
        return;
      }
      if (tab !== 'file') drawItems();
      if (tab !== 'item') filePanel();
    }
    const TB = '📱 أزرار اللمس';
    function itemRow(parent, name, kind, on, hid, pick) {
      const r = el('div', '', parent); r.className = 'irow' + (on ? ' sel' : '');
      el('span', '', r, on ? '●' : '○').className = 'dot';
      el('span', '', r, name).className = 'nm';
      el('em', '', r, (on ? 'محدد' : 'غير محدد') + (hid ? ' · مخفي' : ''));
      r.title = kind;
      const b = btn(on ? '✕ إلغاء' : '◎ تحديد', e => { e.stopPropagation(); pick(); }, r); b.className = on ? 'on' : 'pri';
      r.onclick = () => pick();
      return r;
    }
    /* قائمة العناصر + المحدد حالياً (بيتحدّث لوحده من غير ما يلمس إعدادات السلايد) */
    function drawItems() {
      const keep = pi.scrollTop; pi.innerHTML = '';
      const tops = L.tops(), c = picked(); insp.classList.toggle('hassel', !!c);
      if (c) {
        const sprite = c.t && c.t.obj.isSprite, far = c.t ? 3 : 100, st = c.t ? .01 : .5;
        const list = c.t ? [['x', 'تحريك X يمين / شمال', -far, far, st], ['y', 'تحريك Y فوق / تحت', -far, far, st], ['z', 'تحريك Z قدام / ورا', -far, far, st],
            ...(sprite ? [['rz', 'تدوير', -180, 180, 1]] : [['rx', 'تدوير X', -180, 180, 1], ['ry', 'تدوير Y', -180, 180, 1], ['rz', 'تدوير Z', -180, 180, 1]]),
            size('s'), size('sx'), size('sy'), ...(sprite ? [] : [size('sz')])]
          : [['x', 'تحريك يمين / شمال', -far, far, st], ['y', 'تحريك فوق / تحت', -far, far, st], ['r', 'تدوير', -180, 180, 1], size('s'), size('sx'), size('sy')];
        const box = section('المحدد: ' + (c.t ? c.t.obj.name || 'مجسم' : nameOf(c.node)), '', pi);
        const stt = el('div', '', box); stt.className = 'stat'; el('b', '', stt, '● محدد حاليًا'); el('span', '', stt, 'المحاور ظاهرة على المعاينة').className = 'mut';
        if (sprite) el('span', '', box, 'العنصر مسطح وبيواجه الكاميرا، فله محور تدوير واحد.').className = 'mut';
        const grid = el('div', '', box); grid.className = 'kgrid';
        for (const [k, label, min, max, step] of list) row(label, 'range', c.get(k), v => c.set(k, v), {min, max, step}, grid).dataset.k = k;
        row('إخفاء العنصر', 'checkbox', c.get('h') && p[c.pre + 'h'], v => c.set('h', v ? 1 : 0), null, box);
        const mid = /^_(?:adv|hud)m(\d+)_$/.exec(c.pre);
        if (mid) btn('حذف الملف من المشهد', () => { Object.keys(p).filter(k => k.startsWith(c.pre) || k === '_media' + mid[1] || k === '_media' + mid[1] + '_space').forEach(k => delete p[k]); save(); restart(); }, box);
        const act = el('div', '', box); act.className = 'wrap';
        btn('↺ رجّعه لأصله', resetSel, act); btn('✕ إلغاء التحديد', () => select(-1, null), act);
        if (tab !== 'both') btn('⚙ إعداداته في السلايد', () => { tab = 'both'; showAll = true; wantFocus = true; panel(); }, act);
        else btn('⚙ إعداداته في السلايد', () => { showAll = true; wantFocus = true; pn.scrollTop = 0; filePanelRefresh(); }, act);
      }
      const all = section('كل العناصر', '', pi), grp = t => { el('div', '', all, t).className = 'gh'; };
      let hidden = 0, n = 0;
      if (!c) { const stt = el('div', '', all); stt.className = 'stat'; stt.innerHTML = ''; el('b', 'background:#2a2438;color:#cfc8e3', stt, '○ مفيش عنصر محدد'); el('span', '', stt, 'دوس «تحديد» أو اضغط العنصر في المعاينة').className = 'mut'; }
      let g3 = false;
      tops.forEach((o, j) => {
        const v = shown3d(o); if (!v) hidden++; if (!(v || showHidden)) return;
        if (!g3) { g3 = true; grp('مجسمات 3D'); }
        const on = j === sel; n++;
        itemRow(all, o.obj.name || 'مجسم ' + (j + 1), '3D', on, !v || p[`_adv${o.i}_h`], () => on ? select(-1, null) : select(j, null));
      });
      const flat = [];
      for (const h of L.huds) { flat.push(h); for (const x of h.querySelectorAll('button,a,h1,h2,h3,p,img,video,input,select,[onclick]')) if (flat.length < 40 && x.getClientRects().length) flat.push(x); }
      let g2 = false;
      flat.forEach((x, i) => {
        const v = shown2d(x); if (!v) hidden++; if (!(v || showHidden)) return;
        if (!g2) { g2 = true; grp('عناصر الشاشة 2D'); }
        const on = x === hel; n++;
        itemRow(all, nameOf(x, i), '2D', on, !v || p[preOf(x) + 'h'], () => on ? select(-1, null) : select(-1, x));
      });
      const tbs = tl ? [...tl.querySelectorAll('button')] : [];
      if (tbs.length) {
        grp('أزرار اللمس (الموبايل)');
        for (const x of tbs) { const on = x === hel || (hel && hel.dataset?.tb === x.dataset.tb); n++; itemRow(all, nameOf(x), 'لمس', on, p[preOf(x) + 'h'], () => on ? select(-1, null) : select(-1, x)); }
      }
      if (hidden) btn(showHidden ? 'خبّي العناصر المخفية' : '👁 العناصر المخفية (' + hidden + ')', () => { showHidden = !showHidden; drawItems(); }, all);
      if (!n && !hidden) el('span', '', all, 'الملف لسه ماأضافش أي عنصر.').className = 'mut';
      pi.scrollTop = keep;
    }
    /* تحديث إعدادات السلايد بس (من غير ما نمسح العناصر) */
    function filePanelRefresh() { pn.innerHTML = ''; q('jump').innerHTML = ''; filePanel(); }
    /* فاصل اللوحتين */
    {
      const sp = q('split');
      sp.onpointerdown = e => {
        e.preventDefault(); try { sp.setPointerCapture(e.pointerId); } catch (_) {} sp.classList.add('drag');
        const top = pi.getBoundingClientRect().top;
        const mv = ev => insp.style.setProperty('--pi', Math.max(64, Math.min(insp.clientHeight - 140, ev.clientY - top)) + 'px');
        const up = () => { sp.classList.remove('drag'); sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); sp.removeEventListener('pointercancel', up); };
        sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
      };
      sp.ondblclick = () => insp.style.removeProperty('--pi');
    }
    /* ---------- أزرار اللمس: بتظهر على شاشة موبايل وهمية جوه سلايد لوحدها، وفي التجربة بتظهر كلها وتتضغط ---------- */
    const tbCss = b => {
      const pos = b.pos || 'br', pad = 'max(12px,env(safe-area-inset-', B = 'bottom:max(18px,calc(12px + env(safe-area-inset-bottom)));', T = 'top:max(12px,calc(12px + env(safe-area-inset-top)));';
      const map = {br: 'right:12px;' + B, bl: 'left:12px;' + B, bc: 'left:50%;transform:translateX(-50%);' + B, tr: 'right:12px;' + T, tl: 'left:12px;' + T, mr: 'right:12px;top:50%;transform:translateY(-50%);', ml: 'left:12px;top:50%;transform:translateY(-50%);'};
      return b.x != null ? `left:${b.x};top:${b.y != null ? b.y : 'auto'};bottom:auto;right:auto;transform:none;` : map[pos] || map.br;
    };
    function applyTouch() {
      if (!tl) return;
      const v = (pre, k, d) => p[pre + k] != null && isFinite(+p[pre + k]) ? +p[pre + k] : d;
      for (const n of tl.children) {
        const pre = `_tb_${n.dataset.tb}_`, sc = v(pre, 's', 1);
        n.style.translate = v(pre, 'x', 0) || v(pre, 'y', 0) ? v(pre, 'x', 0) + 'cqw ' + v(pre, 'y', 0) + 'cqh' : '';
        n.style.scale = sc * v(pre, 'sx', 1) + ' ' + sc * v(pre, 'sy', 1);
        n.style.rotate = v(pre, 'r', 0) + 'deg'; n.style.visibility = v(pre, 'h', 0) ? 'hidden' : '';
      }
    }
    function drawTouch() {
      const on = V.slide === TB || w.classList.contains('play');
      w.classList.toggle('tbonly', V.slide === TB && !test);
      const sig = [...touchDefs].map(([id, b]) => [id, b.label, b.pos, b.x, b.y, b.w, b.h, b.big, b.bg, b.bd, b.round].join('|')).join(';');
      if (!tl || !tl.isConnected || sig !== tlSig) {
        tl?.remove(); tl = null; tlSig = sig;
        if (!touchDefs.size) return;
        tl = el('div', 'position:absolute;inset:0;pointer-events:none;z-index:2147483000', slide); tl.dataset.tl = '';
        for (const [id, b] of touchDefs) {
          const n = el('button', '', tl, b.label != null ? String(b.label) : id); n.type = 'button'; n.dataset.tb = id;
          const wd = b.w || (b.big ? '88px' : '72px'), ht = b.h || (b.big ? '88px' : '72px');
          n.style.cssText = `position:absolute;${tbCss(b)}min-width:${wd};min-height:${ht};padding:10px 14px;border-radius:${b.round != null ? b.round : '18px'};border:2px solid ${b.bd || 'rgba(148,163,184,.45)'};background:${b.bg || 'rgba(15,23,42,.62)'};color:#f8fafc;font:800 14px/1.2 Cairo,system-ui,sans-serif;`;
          const rel = e => { virt.delete(id); n.classList.remove('on2'); };
          n.onpointerdown = e => {
            e.stopPropagation(); e.preventDefault();
            if (w.classList.contains('play')) { virt.add(id); tapped.add(id); n.classList.add('on2'); try { n.setPointerCapture(e.pointerId); } catch (_) {} return; }
            userAt = performance.now(); select(-1, n);
          };
          n.onpointerup = n.onpointercancel = n.onlostpointercapture = rel;
          n.oncontextmenu = e => e.preventDefault();
        }
        applyTouch();
      }
      tl.style.display = on ? '' : 'none';
    }
    /* بارامترات الملف بنظام العناوين: عنوان كبير = سلايد · عنوان فرعي (screen) = شاشة جوه السلايد */
    function schemaList() {
      let major = '', section = '', view = '', screen = '', owner = '';
      const out = [];
      for (const e of expandSchema ? expandSchema(schemaOf(s.code), s) : []) {
        const t = String(e.type || '').toLowerCase();
        if (!e.key || /^(section|title|header|heading|group|sep|separator)$/.test(t)) {
          const big = /^(title|header|heading)$/.test(t) || e.level === 2 || e.big === true;
          section = e.label || e.title || ''; screen = e.screen || ''; view = e.view || (big ? '' : view);
          if (big) { major = section; view = e.view || ''; screen = ''; }
          owner = e.slide || (screen && !major ? declared.find(d => optionsOf(d).some(o => o[0] === screen))?.slide || '' : major);
          continue;
        }
        out.push({...e, section, slide: e.slide || owner, view: e.view || view, screen: e.screen || screen});
      }
      return out;
    }
    /* الشاشة اللي البارامتر تبعها: screen صريح، أو اسم العنوان = اسم الشاشة، أو المفتاح بيبدأ بمفتاحها */
    function screenOf_(e, decls) {
      if (e.screen) return e.screen;
      for (const d of decls) for (const [k, label] of optionsOf(d)) if (e.section === label || String(e.key).startsWith(k + '_')) return k;
      return '';
    }
    let restartT = 0;
    function restart() {
      settle = 0;
      const at = pn.scrollTop, typing = pn.contains(document.activeElement) && document.activeElement.matches('input,textarea,select');
      sel = -1; hel = null;
      const cam = V.free ? {...orbit} : null;   // وأنت في الوضع الحر: إعادة تشغيل الملف ما تحرّكش الكاميرا
      build(); if (cam) Object.assign(orbit, cam);
      hudCount = L.huds.length; shown = L.tops().length; selbar();
      if (!typing) { panel(); pn.scrollTop = at; } // ما نقطعش السحب أو الكتابة
      drawDock();
    }
    const restartSoon = () => { clearTimeout(restartT); restartT = setTimeout(restart, 250); };
    const setParam = (k, v) => { p[k] = v; delete over[k]; save(); restartSoon(); };
    const typeOf = e => ({number: 'range', boolean: 'checkbox', color: 'color', select: 'select'}[e.type] || (/text$/i.test(e.key) ? 'area' : 'text'));
    function isMedia(e) { return /^(audio|sound|image|img|texture|video|pdf|file|media)$/.test(e.type); }
    function objParams() { return schemaList().filter(e => isObjectParamType?.(e.type)); }
    function unpicked() { return objParams().filter(e => !(refNamesOf(live()[e.key] ?? e.value).length)); }
    function pickObj(e) {
      objPickOpen(String(live()[e.key] ?? e.value ?? ''), v => {
        if (!alive) return;
        setParam(e.key, v || ''); panel();
      }, isGroupParamType(e.type), isMultiObjParamType(e.type));
    }
    function drawPick() {
      const box = q('pick'), list = unpicked();
      box.innerHTML = ''; box.style.display = list.length ? 'block' : 'none';
      if (!list.length) return;
      el('div', 'margin-bottom:6px', box, 'حدد البارامتر من برّه (⚙ البارامترات) أو من هنا:');
      const wrap = el('div', 'display:flex;gap:6px;flex-wrap:wrap', box);
      for (const e of list) btn('🎯 ' + (e.label || e.key), () => pickObj(e), wrap).dataset.pickParam = e.key;
    }
    function paramRow(e, parent, on) {
      if (isObjectParamType?.(e.type)) {
        const f = el('div', '', parent); f.className = 'field'; f.dataset.param = e.key;
        const names = refNamesOf(live()[e.key] ?? e.value).map(n => n.replace(/^group:/, '📁 '));
        el('span', '', f, (e.label || e.key) + ': ' + (names.join('، ') || 'لسه ماتحددش'));
        const box = el('div', '', f); box.className = 'wrap';
        btn(isMultiObjParamType(e.type) ? '🎯 حدد الكائنات' : '🎯 اختار كائن', () => pickObj(e), box);
        if (names.length) btn('✕ شيل', () => { setParam(e.key, ''); panel(); }, box);
        return;
      }
      if (isMedia(e)) {
        const f = el('div', '', parent); f.className = 'field'; f.dataset.param = e.key;
        el('span', '', f, (e.label || e.key) + ': ' + mediaLabel(p[e.key]));
        const accept = e.accept || paramAccept(e.type) || '*/*', box = el('div', '', f); box.className = 'wrap';
        btn('📁 اختر من ملفاتي', () => openMyFilesPicker(accept, ref => { if (ref && alive) { setParam(e.key, ref); panel(); } }), box);
        if (/audio|sound/.test(e.type + ' ' + accept)) btn('🎙 تسجيل صوت', () => openVoiceRecorder(ref => { if (ref && alive) { setParam(e.key, ref); panel(); } }), box);
        if (p[e.key]) btn('✕ شيل', () => { setParam(e.key, ''); panel(); }, box);
        if (String(p[e.key] || '').startsWith('media:')) { const pv = el('div', '', f); pv.className = 'mprev'; pv.setAttribute('data-mprev', p[e.key]); }
        return;
      }
      row(e.label || e.key, typeOf(e), live()[e.key] ?? e.value, on, {min: e.min ?? 0, max: e.max ?? 100, step: e.step ?? 1, options: e.options}, parent).closest('label').dataset.param = e.key;
    }
    function filePanel() {
      if (V.slide === TB) { el('span', '', pn, 'ده سلايد أزرار اللمس: الأزرار على شاشة الموبايل الوهمية. اضغط زر لتحديده وحرّكه بالمحاور، أو اضغط «▶ جرّب» وهتلاقيها كلها شغالة.').className = 'mut'; return; }
      const all = schemaList(), mine = all.filter(e => slideOf(e) === V.slide || (V.slide === camDecl.slide && /cam|fov|shoulder|ads(Dist|Fov)|كاميرا|زاوية/i.test(e.key + ' ' + e.label))), decls = slides().get(V.slide)?.decls || [];
      const list = mine.length && !showAll ? mine : all, jump = q('jump');
      let key = null, box = null, hit = null;
      for (const e of list) {
        const screen = screenOf_(e, decls), id = (e.slide || '') + '|' + e.section + '|' + screen;
        if (id !== key) {
          key = id;
          const title = e.section || (screen && decls.flatMap(optionsOf).find(o => o[0] === screen)?.[1]) || 'عام';
          const sec = box = section((showAll && e.slide && e.slide !== e.section ? e.slide + ' › ' : '') + title, screen);
          btn(title, () => jumpTo(sec), jump);
        }
        paramRow(e, box, v => setParam(e.key, v));
        const val = String(live()[e.key] ?? e.value ?? '').trim(), txt = hel?.isConnected ? hel.textContent.trim() : '';
        if (!hit && val.length > 2 && txt && (txt === val || (txt.length < 200 && txt.includes(val)))) hit = box.lastElementChild;
      }
      if (hit && wantFocus) {
        wantFocus = false; hit.parentElement.classList.remove('closed');
        pn.scrollTo({top: pn.scrollTop + hit.getBoundingClientRect().top - pn.getBoundingClientRect().top - 8, behavior: 'smooth'});
        hit.classList.add('flash'); setTimeout(() => hit.classList.remove('flash'), 1500);
      }
      if (jump.children.length < 2) jump.innerHTML = '';
      if (!all.length) el('span', '', pn, 'الملف مفيهوش إعدادات.').className = 'mut';
      if (mine.length && mine.length < all.length) btn(showAll ? '▤ إعدادات السلايد ده بس' : '☰ كل إعدادات الملف', () => { showAll = !showAll; pn.scrollTop = 0; panel(); }, pn);
    }

    /* ---------- نافذة السلايدات ---------- */
    const code = String(s.code);
    const fileKeys = () => [...new Set([...[...code.matchAll(/['"](Key[A-Z]|Digit\d|Space|Escape|Tab|Enter|Arrow(?:Up|Down|Left|Right)|Shift(?:Left|Right)|Control(?:Left|Right))['"]/g)].map(m => m[1]),
      ...schemaList().filter(e => /^(key|button|bind)$/.test(e.type)).map(e => live()[e.key]).filter(Boolean)])];
    /* المجموعة = إعلان واحد من الملف · السلايدات = أسماء الملف (slide) أو أقسام بارامتراته */
    function groupKey(d) { return (d.slide || 'الحالات') + '|' + (d.label || ''); }
    const slideOf = e => e.slide || e.section || 'الحالات';
    let showAll = false;
    /* سلايد «الكاميرا» جاهز لأي ملف بيتحكم في الكاميرا ومعندوش سلايد كاميرا */
    let camView = 'file';
    const camDecl = {slide: 'الكاميرا', view: 'player', label: 'منظور الكاميرا', value: 'file',
      states: {file: 'كاميرا اللعب', aim: 'كاميرا التصويب', front: 'من قدام', side: 'من الجنب'},
      set: k => {
        camView = k; goHome();
        for (const d of declared) { const a = optionsOf(d).find(o => /^(aim|ads)$/i.test(o[0])); if (a) d.set?.(k === 'aim' ? a[0] : d.initial); }
      }};
    function slides() {
      const map = new Map(), auto = L.huds.length && !L.tops().length ? '2d' : '3d';
      const at = (name, view) => { if (!map.has(name)) map.set(name, {view: view || auto, params: [], decls: [], inputs: false}); const g = map.get(name); if (view) g.view = view; return g; };
      for (const d of declared) at(d.slide || 'الحالات', d.view || (is2d(d.slide) ? '2d' : '')).decls.push(d);
      for (const e of schemaList()) { const g = at(slideOf(e), e.view); if (e.type === 'select' || e.type === 'boolean') g.params.push(e); }
      if (/setCamera\s*\(/.test(code) && ![...map.keys()].some(n => /كاميرا|camera/i.test(n))) at(camDecl.slide, 'player').decls.push(camDecl);
      if (fileKeys().length || touchBtns.size || clickables().length) at('أزرار الملف', L.huds.length ? '2d' : '').inputs = true;
      if (touchDefs.size) at(TB, '2d');
      return map;
    }
    function setView(v) {
      V.view = is2d(v) ? '2d' : '3d'; w.classList.toggle('ui', V.view === '2d');
      if (V.view === '2d') sel = -1; else hel = null;
    }
    function goSlide(name) {
      const g = slides().get(name); if (!g) return;
      camView = 'file';
      settle = 0;
      V.slide = name; V.screen = null; tab = name === TB ? 'item' : 'both'; showAll = false; pn.scrollTop = 0; sel = -1; hel = null; selbar(); V.move = 'idle'; goHome(); clock = 0; setView(g.view);
      for (const d of g.decls) if (d.view === 'player' && POSES.includes(d.value)) V.move = d.value;
      V.screen = g.decls.find(d => d.view !== 'player')?.value ?? null;
      for (const d of g.decls) if (d.view === 'player' && d.set && d.value !== undefined) applyState(d, d.value);
      reopen(); drawDock(); panel();
    }
    function applyState(d, key) {
      d.value = key; chosen[groupKey(d)] = key;
      if (d.view === 'player') { V.move = POSES.includes(key) ? key : 'idle'; clock = 0; }
      if (d.set) try { run(d.set, null, [key]); } catch (e) { sayErr(e); }
    }
    /* شاشات 2D تفضل ظاهرة طول ما إنت مش في السلايد اللي بيتحكم فيها (مقفولة / openOnStart) */
    function reopen() {
      for (const d of declared) if ((is2d(d.view) || is2d(d.slide)) && d.initial !== undefined && (d.slide || 'الحالات') !== V.slide) {
        delete chosen[groupKey(d)]; applyState(d, d.initial); delete chosen[groupKey(d)];
      }
    }
    let dock = null;
    function chips(title, items, current, on) {
      if (title) el('h4', '', dock, title);
      for (const [k, label] of items) btn(label, () => { on(k); drawDock(); }, dock).className = [].concat(current).map(String).includes(String(k)) ? 'on' : '';
    }
    /* دخول شاشة: تتعلّم في القائمة، والإعدادات تتسكرول لعنوانها */
    function enter(d, key) {
      settle = 0;
      d.value = key; chosen[groupKey(d)] = key; V.screen = key;
      const name = d.slide || 'الحالات', moved = V.slide !== name;
      if (moved) { V.slide = name; showAll = false; setView(slides().get(name)?.view || '2d'); }
      sel = -1; hel = null; selbar(); tab = 'both'; drawDock(); panel();
      jumpTo(pn.querySelector(`.sec[data-screen="${CSS.escape(String(key))}"]`));
    }
    /* حالات سلايد واحد: اللي الملف أعلنه، ولو مفيش فاختيارات البارامترات */
    function drawStates(g) {
      if (!g.decls.length) for (const e of g.params) {
        const preview = v => { setParam(e.key, v); setTimeout(() => jumpTo(pn.querySelector(`[data-param="${CSS.escape(e.key)}"]`)?.closest('.sec')), 320); }, cur = live()[e.key] ?? e.value;
        if (e.type === 'select') chips(e.label || e.key, (e.options || []).map(o => typeof o === 'object' ? [o.value, o.label] : [o, o]), cur, preview);
        else chips(e.label || e.key, [[true, 'شغال'], [false, 'مقفول']], !!cur, preview);
      }
      for (const d of g.decls) chips(g.decls.length > 1 ? d.label || 'الحالات' : '', optionsOf(d), d.value, key => { applyState(d, key); enter(d, key); });
    }
    /* بصمة الظاهر على الشاشة → نعرف الملف دخل أنهي شاشة بعد ضغطة جوه المعاينة */
    function signature() {
      const out = [];
      (function walk(n) {
        for (const c of n.children) {
          if (/^(STYLE|SCRIPT)$/.test(c.tagName) || c.hasAttribute('data-tl')) continue;
          const st = getComputedStyle(c);
          if (st.display === 'none' || st.visibility === 'hidden') continue;
          out.push(c.tagName + '.' + c.getAttribute('class') + ':' + [...c.childNodes].filter(t => t.nodeType === 3).map(t => t.textContent.trim()).join(''));
          walk(c);
        }
      })(slide);
      return out;
    }
    function probeScreens() {
      sigs.clear(); probing = true;
      for (const d of declared) {
        if (!d.set || d.view === 'player' || d.value === undefined || optionsOf(d).length > 12) continue;
        const map = new Map(), was = d.value;
        try { for (const [k] of optionsOf(d)) { run(d.set, null, [k]); map.set(k, signature()); } run(d.set, null, [was]); sigs.set(d, map); } catch (e) { console.warn(e); }
      }
      probing = false;
    }
    function detect() {
      const now = signature(), bag = new Set(now);
      const score = a => { const set = new Set(a); let same = 0; for (const x of set) if (bag.has(x)) same++; return same / (set.size + bag.size - same || 1); };
      for (const [d, map] of sigs) {
        let best = null, top = .6;
        for (const [k, sg] of map) { const v = score(sg); if (v > top) { top = v; best = k; } }
        if (best != null && String(best) !== String(d.value) && top > score(map.get(d.value) || [])) { enter(d, best); return true; }
      }
      return false;
    }
    function fire(type, code) {
      const e = {type, code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code === 'Space' ? ' ' : code, repeat: false, target: document.body, preventDefault() {}, stopPropagation() {}};
      for (const k of keyFns) if (k.type === type) try { run(k.h, null, [e]); } catch (err) { sayErr(err); }
    }
    function press(code) {
      virt.add(code); tapped.add(code); fire('keydown', code); fire('keypress', code);
      setTimeout(() => { if (!alive) return; virt.delete(code); fire('keyup', code); drawDock(); }, 160);
    }
    const clickables = () => [...slide.querySelectorAll('*')].filter(n => !n.closest('[data-tl]')).filter(n => n.matches('button,a,select,input,[onclick],[role=button]') || n.onclick || (n.style.cursor === 'pointer' && n.parentElement?.style.cursor !== 'pointer')).filter(shown2d).slice(0, 40);
    let uiSig = '';
    function drawDock() {
      const all = slides(), tabs = q('slidetabs'), rail = tabs.parentElement, at = rail.scrollTop; tabs.innerHTML = '';
      rail.style.display = all.size ? '' : 'none';
      w.classList.toggle('noslides', !all.size); w.querySelector('.body').style.gridTemplateColumns = all.size || matchMedia('(max-width:1000px),(max-height:560px)').matches ? '' : 'minmax(0,1fr) 330px';
      let i = 0;
      for (const [name, g] of all) {
        const b = btn('', () => goSlide(name), tabs); b.className = 'slide' + (name === V.slide ? ' on' : '');
        el('i', '', b, String(++i)); el('span', '', b, name); el('em', '', b, g.view === '2d' ? '2D' : '3D');
        if (name !== V.slide) continue;
        dock = el('div', '', tabs); dock.className = 'screens';
        drawStates(g);
        if (g.inputs) {
          const list = clickables(), keys = fileKeys();
          const label = (n, j) => (n.textContent || n.value || n.title || '').trim().slice(0, 18) || 'زر ' + (j + 1);
          if (list.length) chips('أزرار المنيو', list.map((n, j) => [j, label(n, j)]), null, j => { try { run(() => list[j].click(), null, []); detect(); } catch (e) { sayErr(e); } });
          if (keys.length) chips('الكيبورد', keys.map(c => [c, c.replace(/^Key|^Digit/, '')]), [...virt], press);
          if (touchBtns.size) chips('أزرار اللمس', [...touchBtns].map(c => [c, c]), [...virt], press);
        }
        if (!dock.children.length) dock.remove();
      }
      rail.scrollTop = at;
      uiSig = sig();
    }
    const sig = () => clickables().map(n => n.textContent.slice(0, 20)).join('|') + '#' + touchBtns.size + '#' + declared.length;

    /* الضغط على أي زرار في المنيو: أي عنصر جديد يتضاف جوه شاشة المعاينة، مش ورا المحرر */
    slide.addEventListener('click', e => {
      if (!e.isTrusted) return;
      const body = document.body, old = {appendChild: body.appendChild, append: body.append, insertBefore: body.insertBefore};
      body.appendChild = n => slide.appendChild(n); body.append = (...n) => slide.append(...n); body.insertBefore = n => slide.appendChild(n);
      setTimeout(() => { Object.assign(body, old); }, 0);
    }, true);

    /* الماوس/اللمس: ضغطة على عنصر = تحديده وسحبه · أي مكان تاني = لف الكاميرا · العجلة/إصبعين = تقريب */
    const cv = renderer.domElement, pts = new Map(); let drag = null, pinch = 0;
    const zoom = f => { if (test) return; leaveHome(); V.free = true; orbit.dist = Math.max(.8, Math.min(30, orbit.dist * f)); };
    const screenOf = v => { const r = cv.getBoundingClientRect(), n = v.clone().project(camera); return [r.left + (n.x + 1) / 2 * r.width, r.top + (1 - n.y) / 2 * r.height]; };
    const worldOf = o => o.getWorldPosition(new T.Vector3());
    const unitAt = a => 2 * a.distanceTo(camera.position) * Math.tan(camera.fov * Math.PI / 360) / cv.clientHeight;
    function moveWorld(c, delta) {
      const o = c.t.obj, a = worldOf(o), d = o.parent.worldToLocal(a.clone().add(delta)).sub(o.parent.worldToLocal(a.clone()));
      for (const k of ['x', 'y', 'z']) c.set(k, c.get(k) + d[k]);
      o.position.add(d);
    }
    cv.onwheel = e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : .9); };
    cv.onpointerdown = e => {
      /* في التجربة المحرر ما يحركش الكاميرا (الماوس للملف). بس في الشخص الأول: السحب بالشمال يبص حواليه زي اللعبة */
      if (test) { if (e.button === 0 && fp) { pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); drag = {x: e.clientX, y: e.clientY, look: true}; } return; }
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size > 1) { drag = null; pinch = 0; return; }
      let best = null, bd = 60;
      if (!w.classList.contains('play')) L.tops().forEach((t, j) => { if (!showHidden && !shown3d(t)) return; const [x, y] = screenOf(worldOf(t.obj)), d = Math.hypot(x - e.clientX, y - e.clientY); if (d < bd) { bd = d; best = j; } });
      if (!w.classList.contains('play')) {
        const r = cv.getBoundingClientRect(), ray = new T.Raycaster(), tops = L.tops();
        ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
        let hit = null; try { hit = ray.intersectObjects(tops.filter(t => showHidden || shown3d(t)).map(t => t.obj), true)[0]?.object; } catch (_) {}
        for (let a = hit; a; a = a.parent) { const j = tops.findIndex(t => t.obj === a); if (j >= 0) { best = j; break; } }
      }
      if (e.button > 0) best = null; // كليك يمين / وسط = كاميرا بس، من غير تحديد
      drag = {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, right: e.button > 0, empty: e.button === 0 && best == null}; // الضغط بيحدد بس · التحريك من المحاور
      if (best != null && best !== sel) select(best, null);
    };
    /* محاور التحديد: أحمر X · أخضر Y · أزرق Z */
    const giz = q('giz');
    let outline = null, hov = null;
    /* المحور القريب من الماوس بيتميّز */
    w.addEventListener('pointermove', e => {
      if (drag?.axis) return;
      let best = null, bd = 16;
      for (const a of (giz.innerHTML && giz.axes) || []) {
        if (tool === 'rot' && a.pts) { for (const p of a.pts) { const d = Math.hypot(e.clientX - p[0], e.clientY - p[1]); if (d < bd) { bd = d; best = a.k; } } continue; }
        const [x, y] = giz.at, k = Math.max(.2, Math.min(1, ((e.clientX - x) * a.dx + (e.clientY - y) * a.dy) / (a.dx * a.dx + a.dy * a.dy)));
        const d = Math.hypot(e.clientX - x - a.dx * k, e.clientY - y - a.dy * k);
        if (d < bd) { bd = d; best = a.k; }
      }
      hov = best;
    });
    function gizmo() {
      const c = picked(); let at, axes, box;
      const o3 = c?.t?.obj || null;
      if (outline && (outline.object !== o3 || outline.parent !== scene)) { outline.removeFromParent(); outline.geometry.dispose(); outline.material.dispose(); outline = null; }
      if (o3 && !outline) { outline = new T.BoxHelper(o3, 0x0a9cff); outline.material.depthTest = false; outline.renderOrder = 998; outline.raycast = () => {}; scene.add(outline); }
      outline?.update();
      if (c?.t) {
        const o = c.t.obj, a = worldOf(o); at = screenOf(a);
        axes = ['x', 'y', 'z'].filter((k, i) => !(o.isSprite && tool !== 'move' && (tool === 'rot' ? i < 2 : i > 1))).map(k => {
          const v = new T.Vector3(+(k === 'x'), +(k === 'y'), +(k === 'z'));
          const b = screenOf(a.clone().addScaledVector(v, unitAt(a) * 70));
          let dx = b[0] - at[0], dy = b[1] - at[1];
          if (Math.hypot(dx, dy) < 25) { dx = -38; dy = 38; }
          return {k, dx, dy, v};
        });
      } else if (c && V.view === '2d') {
        if (!hel.isConnected || !slide.contains(hel)) { // الملف أعاد رسم الشاشة
          const again = [...slide.querySelectorAll('*')].find(n => preOf(n) === helKey);
          if (!again) return select(-1, null);
          hel = again;
        }
        const r = hel.getBoundingClientRect(); if (!r.width && !r.height) return select(-1, null);
        box = r; at = [r.left + r.width / 2, r.top + r.height / 2];
        axes = [{k: 'x', dx: 70, dy: 0}, {k: 'y', dx: 0, dy: -70}].slice(0, tool === 'rot' ? 1 : 2);
      }
      if (!at) { giz.innerHTML = ''; return; }
      if (drag?.axis) return;
      const col = {x: '#ff4d5e', y: '#3ddc84', z: '#3b8cff', u: '#f8fafc'};
      const clrOf = k => hov === k ? '#ffd54a' : col[k], op = k => hov && hov !== k ? .35 : 1;
      if (tool === 'rot') axes.forEach(ax => {   // حلقات دوران ثلاثية الأبعاد
        if (c.t && !c.t.obj.isSprite) {
          const o = worldOf(c.t.obj), R0 = unitAt(o) * 72, u = new T.Vector3(ax.v.y, ax.v.z, ax.v.x), w2 = new T.Vector3(ax.v.z, ax.v.x, ax.v.y);
          ax.pts = Array.from({length: 65}, (_, i) => screenOf(o.clone().addScaledVector(u, Math.cos(i / 32 * Math.PI) * R0).addScaledVector(w2, Math.sin(i / 32 * Math.PI) * R0)));
          ax.sign = ax.v.dot(camera.position.clone().sub(o)) >= 0 ? -1 : 1;
        } else { ax.pts = Array.from({length: 65}, (_, i) => [at[0] + Math.cos(i / 32 * Math.PI) * 72, at[1] + Math.sin(i / 32 * Math.PI) * 72]); ax.sign = c.t ? -1 : 1; }
      });
      else if (tool === 'scale' && c.t && !c.t.obj.isSprite) axes.push({k: 'u', dx: 0, dy: 0});
      giz.innerHTML = (box ? `<rect x="${box.left}" y="${box.top}" width="${box.width}" height="${box.height}" rx="4" fill="none" stroke="#2de2c4" stroke-width="2" stroke-dasharray="6 4"/>` : '')
        + (tool === 'rot' ? `<circle cx="${at[0]}" cy="${at[1]}" r="86" fill="#ffffff0d" stroke="#ffffff66" stroke-width="1.5"/>` : '')
        + axes.map(a => {
          const clr = clrOf(a.k), W = hov === a.k ? 6 : 3.5, x = at[0] + a.dx, y = at[1] + a.dy;
          if (tool === 'rot') { const p = a.pts.map(q => q.join(',')).join(' ');
            return `<g data-a="${a.k}" opacity="${op(a.k)}"><polyline points="${p}" fill="none" stroke="transparent" stroke-width="30"/><polyline points="${p}" fill="none" stroke="#000a" stroke-width="${W + 3}"/><polyline points="${p}" fill="none" stroke="${clr}" stroke-width="${W}"/></g>`; }
          if (a.k === 'u') return `<g data-a="u" opacity="${op('u')}"><rect x="${at[0] - 9}" y="${at[1] - 9}" width="18" height="18" rx="3" fill="${clr}" stroke="#111827" stroke-width="2"/></g>`;
          const l = Math.hypot(a.dx, a.dy) || 1, ux = a.dx / l, uy = a.dy / l;
          const tip = tool === 'move'
            ? `<polygon points="${x + ux * 20},${y + uy * 20} ${x - uy * 10},${y + ux * 10} ${x + uy * 10},${y - ux * 10}" fill="${clr}" stroke="#000a" stroke-width="1.5" stroke-linejoin="round"/>`
            : `<rect x="${x - 9}" y="${y - 9}" width="18" height="18" rx="2" fill="${clr}" stroke="#000a" stroke-width="1.5" transform="rotate(${Math.atan2(uy, ux) * 180 / Math.PI} ${x} ${y})"/>`;
          return `<g data-a="${a.k}" opacity="${op(a.k)}"><line x1="${at[0]}" y1="${at[1]}" x2="${x}" y2="${y}" stroke="transparent" stroke-width="30"/><line x1="${at[0]}" y1="${at[1]}" x2="${x}" y2="${y}" stroke="#000a" stroke-width="${W + 3}" stroke-linecap="round"/><line x1="${at[0]}" y1="${at[1]}" x2="${x}" y2="${y}" stroke="${clr}" stroke-width="${W}" stroke-linecap="round"/>${tip}<text x="${x + ux * 34}" y="${y + uy * 34 + 4}" text-anchor="middle" font-size="12" font-weight="800" fill="${clr}" stroke="#000" stroke-width="3" paint-order="stroke">${a.k.toUpperCase()}</text></g>`;
        }).join('')
        + (tool === 'scale' && axes.some(a => a.k === 'u') ? '' : `<circle cx="${at[0]}" cy="${at[1]}" r="6" fill="#ffd54a" stroke="#111827" stroke-width="2"/>`);
      giz.axes = axes; giz.at = at;
    }
    giz.onpointerdown = e => {
      const g = e.target.closest('g'), c = picked(); if (!g || !c) return;
      e.preventDefault();
      const a = giz.axes.find(a => a.k === g.dataset.a), len = Math.hypot(a.dx, a.dy) || 1, ux = a.dx / len, uy = a.dy / len;
      let x = e.clientX, y = e.clientY;
      drag = {axis: true};
      const mv = ev => {
        const mx = ev.clientX - x, my = ev.clientY - y, along = mx * ux + my * uy; x = ev.clientX; y = ev.clientY;
        if (tool === 'move') {
          if (c.t) moveWorld(c, a.v.clone().multiplyScalar(along * unitAt(worldOf(c.t.obj))));
          else { const r = slide.getBoundingClientRect(); c.set(a.k, c.get(a.k) + (a.k === 'x' ? mx / r.width : my / r.height) * 100); }
        } else if (tool === 'rot') { const k = c.t ? 'r' + a.k : 'r', ang = (px, py) => Math.atan2(py - giz.at[1], px - giz.at[0]);
          let d = (ang(x, y) - ang(x - mx, y - my)) * 180 / Math.PI; d = ((d + 540) % 360) - 180;
          c.set(k, ((c.get(k) + d * (a.sign || 1) + 540) % 360) - 180); }
        else if (a.k === 'u') c.set('s', Math.max(.1, c.get('s') + (mx - my) * .01));
        else c.set('s' + a.k, Math.max(.1, c.get('s' + a.k) + along * .012));
      };
      const up = () => { drag = null; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
    cv.onpointermove = e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && d) zoom(pinch / d); pinch = d; return; }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (test && !drag.look) return;
      if (!dx && !dy) return;
      if (!test) leaveHome();
      if (fp && !drag.right && !V.free) { V.look.yaw -= dx * .006; V.look.pitch = Math.max(-1.3, Math.min(1.3, V.look.pitch + dy * .006)); return; }
      V.free = true; // المستخدم مسك الكاميرا
      orbit.yaw -= dx * .008; orbit.pitch = Math.max(-1.3, Math.min(1.3, orbit.pitch + dy * .008));
    };
    cv.onpointerup = cv.onpointercancel = e => {
      if (drag?.empty && e.type === 'pointerup' && sel >= 0 && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) select(-1, null); // ضغطة في الفاضي = إلغاء
      pts.delete(e.pointerId); drag = null; pinch = 0;
    };

    slide.onpointerdown = e => {
      if (w.classList.contains('play') || V.view !== '2d') return;
      userAt = performance.now();
      const root = L.huds.find(n => n === e.target || n.contains(e.target));
      if (!root) { if (hel) select(-1, null); return; }
      const node = e.target instanceof HTMLElement ? e.target : e.target.closest('svg')?.parentElement || root;
      const inter = clickables().find(n => n === node || n.contains(node)), target = inter || node;
      e.stopPropagation();
      const tr = target.getBoundingClientRect(), sr = slide.getBoundingClientRect();
      if (!inter && tr.width * tr.height > sr.width * sr.height * .6) { if (hel) select(-1, null); return; } // الخلفية = فاضي
      if (!inter) select(-1, target);
      const x0 = e.clientX, y0 = e.clientY;
      const up = ev => {
        removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        /* ضغطة على زر: لو دخّلتنا شاشة تانية نعلّمها، وإلا الزر نفسه يتحدد. السحب على العنصر ما بيحركوش */
        if (inter && ev.type === 'pointerup' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) {
          const later = (ms, last) => setTimeout(() => { if (!alive || jumped) return; jumped = detect(); if (last && !jumped && target.isConnected && target.getClientRects().length) select(-1, target); }, ms);
          let jumped = false; later(60); later(450, true);
        }
      };
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
    w.querySelector('.canvas').addEventListener('pointerdown', e => {
      if (V.view === '2d' && hel && !slide.contains(e.target) && !e.target.closest('[data-selbar],[data-why]')) select(-1, null);
    });
    const esc_ = e => { if (e.key === 'Escape' && picked() && !document.getElementById('myFilesModal')?.offsetParent) { e.stopPropagation(); select(-1, null); } };
    addEventListener('keydown', esc_, true);

    function close() {
      alive = false; clearTimeout(restartT); removeEventListener('keydown', esc_, true);
      dispose();
      renderer.dispose(); renderer.forceContextLoss(); w.remove();
    }
    q('title').textContent = s.name || '';
    /* ملف بيستخدم الكاميرا/VR → نفتحها على طول (الإغلاق والإخفاء من أزرارها) */
    if (window.HawaMotion && /\b[Gg]ame\s*\.\s*motion\b/.test(s.code || '')) window.HawaMotion.start({preview: true});
    const bar = q('bar'), back = btn('→ رجوع', () => { close(); done(); }, bar); bar.prepend(back);
    btn('−', () => zoom(1.25), bar).title = 'بعّد'; btn('+', () => zoom(.8), bar).title = 'قرّب';
    const play = btn('▶ جرّب', () => { if (test) return stopTest(); testEvent = 'auto'; startTest(); }, bar);
    play.className = 'pri';

    /* ---------- التجربة: بتتحدد من السلايد / الشاشة / العنصر المحدد، وليها زمن وحدث ---------- */
    const keyName = c => 'زر ' + c.replace(/^Key|^Digit/, '');
    const btnName = (n, j) => (n.textContent || n.value || n.title || '').trim().slice(0, 18) || 'زر ' + (j + 1);
    function events() {
      return [...fileKeys().map(c => ['key:' + c, keyName(c)]), ...[...touchBtns].map(c => ['key:' + c, 'لمس «' + c + '»']),
        ...clickables().map((n, j) => ['click:' + j, 'ضغطة «' + btnName(n, j) + '»'])];
    }
    function testPlan() {
      const g = slides().get(V.slide), decls = g?.decls || [];
      const d = decls.find(d => optionsOf(d).some(o => o[0] === V.screen)) || decls[0];
      const state = d ? (optionsOf(d).some(o => o[0] === V.screen) ? V.screen : d.value) : null;
      const nameOfState = k => d && optionsOf(d).find(o => o[0] === k)?.[1] || k;
      const plan = {view: g?.view || V.view, gk: d && groupKey(d), state, until: null, labels: d ? Object.fromEntries(optionsOf(d)) : {}};
      const fireEvent = id => {
        const [kind, val] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
        if (kind === 'key') press(val);
        else { const n = clickables()[+val]; if (n) run(() => n.click(), null, []); }
      };
      const byEvent = (ev, label) => Object.assign(plan, {label: label || ev[1], go: () => fireEvent(ev[0])});
      const all = events(), pickedEv = all.find(e => e[0] === testEvent);
      /* الشاشات اللي الملف بيبلّغ عنها وهو شغال = مراحل زمنية */
      const phases = new Set([...code.matchAll(/setScreen\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]));
      const sequence = d && !is2d(d.view) && !is2d(plan.view) && optionsOf(d).some(o => phases.has(o[0]));
      if (sequence && phases.has(state) && state !== d.initial) plan.until = state;
      if (pickedEv) return byEvent(pickedEv);
      const i = hel ? clickables().indexOf(hel) : -1;
      if (i >= 0) { plan.until = null; return byEvent(all.find(e => e[0] === 'click:' + i)); }
      const trigger = all.find(e => e[0].startsWith('key:'));
      if (d?.test) return Object.assign(plan, {until: null, label: nameOfState(state), go: () => { const n = declared.find(x => groupKey(x) === plan.gk); if (n?.test) run(n.test, null, [state]); }});
      if (sequence && trigger) return byEvent(trigger, plan.until ? nameOfState(state) : trigger[1]);
      if (d && state !== undefined) return Object.assign(plan, {until: null, label: nameOfState(state), go: () => { const n = declared.find(x => groupKey(x) === plan.gk) || (slides().get(V.slide)?.decls || []).find(x => groupKey(x) === plan.gk); if (n) applyState(n, state); }});
      if (trigger) return byEvent(trigger);
      return Object.assign(plan, {label: V.slide || 'الملف', go: () => {}});
    }
    function applySlideChoices(main) {
      const list = [...(slides().get(V.slide)?.decls || [])].sort((a, b) => (b === camDecl) - (a === camDecl));
      for (const d of list) { const k = groupKey(d), v = chosen[k] ?? d.value; if (k !== main && !is2d(d.view) && v !== undefined) applyState(d, v); }
    }
    const testBar = q('testbar');
    let evSel, pauseBtn, speedBtn, info;
    function info_() {
      if (!test) return;
      const marks = test.marks.map(([k, t]) => (test.plan.labels[k] || k) + ' ' + t.toFixed(2)).join(' ← ');
      info.textContent = test.t.toFixed(2) + 'ث' + (marks ? ' · ' + marks : '') + (test.paused ? ' · واقف' : '');
      pauseBtn.textContent = test.paused ? '▶ كمّل' : '⏸ وقّف';
    }
    function mark(k) {
      test.marks.push([k, test.t]);
      if (!test.plan.until) return;
      if (k === test.plan.until) test.reached = true;
      else if (test.reached) { test.reached = false; test.paused = true; } // المرحلة المطلوبة خلصت
    }
    function startTest() {
      const plan = testPlan(), speed = test?.speed || 1, keep = {...chosen};
      select(-1, null);
      test = null; V.move = 'idle'; goHome(); clock = 0;
      for (const k in chosen) delete chosen[k];
      build(); Object.assign(chosen, keep);
      w.classList.add('play'); setView(plan.view);
      test = {plan, speed, t: 0, paused: false, marks: [], frames: 0};
      play.textContent = '■ إيقاف';
      testBar.hidden = false; testBar.innerHTML = '';
      evSel = el('select', '', testBar); evSel.add(new Option('تلقائي: ' + plan.label, 'auto'));
      for (const [v, label] of events()) evSel.add(new Option(label, v));
      evSel.value = testEvent; evSel.onchange = () => { testEvent = evSel.value; startTest(); };
      btn('↻ من الأول', startTest, testBar);
      pauseBtn = btn('', () => { test.paused = !test.paused; info_(); }, testBar);
      speedBtn = btn(speed + '×', () => { test.speed = test.speed === 1 ? .5 : test.speed === .5 ? .25 : 1; speedBtn.textContent = test.speed + '×'; }, testBar);
      info = el('span', '', testBar);
      info_();
    }
    function stopTest() {
      if (document.pointerLockElement) document.exitPointerLock?.();
      test = null; testBar.hidden = true; w.classList.remove('play');
      const g = slides().get(V.slide); if (g) setView(g.view);
      clock = 0; restart();
    }

    /* الضبط التلقائي: أول سلايد في الملف، ولو مفيش نعرض 2D أو 3D حسب اللي الملف بيضيفه */
    let step = 0, autoDone = false;
    function autoSlide() {
      const first = slides().keys().next().value;
      if (first) return goSlide(first);
      setView(L.huds.length && !L.tops().length ? '2d' : '3d'); drawDock(); panel();
    }

    const seen = n => {
      const box = slide.getBoundingClientRect(), r = n.getBoundingClientRect(), c = getComputedStyle(n);
      if (r.width < 2 || r.height < 2 || r.right <= box.left || r.left >= box.right || r.bottom <= box.top || r.top >= box.bottom || c.visibility === 'hidden') return false;
      for (let a = n; a && a !== slide; a = a.parentElement) if (+getComputedStyle(a).opacity < .05) return false;
      return /^(IMG|CANVAS|VIDEO|IFRAME|INPUT|SELECT|BUTTON|svg)$/.test(n.tagName) || [...n.childNodes].some(t => t.nodeType === 3 && t.textContent.trim())
        || c.backgroundImage !== 'none' || !/rgba\(.*, 0\)|transparent/.test(c.backgroundColor) || parseFloat(c.borderTopWidth) > 0;
    };
    /* في سلايد 3D: الشاشة المعتمة اللي مغطية كل حاجة تستخبى عشان المجسم يبان */
    function markCover() {
      const area = slide.getBoundingClientRect();
      for (const n of L.huds) {
        if (n.hasAttribute('data-cover') || !n.getClientRects().length) continue;
        const r = n.getBoundingClientRect(), c = getComputedStyle(n);
        if (r.width > area.width * .85 && r.height > area.height * .85 && (c.backgroundImage !== 'none' || !/rgba\(.*, 0(\.[0-4]\d*)?\)|transparent/.test(c.backgroundColor))) n.setAttribute('data-cover', '');
      }
    }
    function explain() {
      const box = q('why'), blank = V.view === '2d' && !w.classList.contains('play') && ![...slide.querySelectorAll('*')].some(seen);
      box.style.display = blank ? 'block' : 'none';
      if (!blank) return;
      const added = L.huds.length || slide.querySelector('*');
      const msg = lastErr ? 'الملف وقف بخطأ: ' + lastErr : !added ? 'الملف لسه ماأضافش أي عنصر على الشاشة.'
        : 'الملف ضاف عنصر 2D بس مش باين دلوقتي (مخفي أو فاضي أو برا الشاشة). لو بيظهر بزرار، جرّبه من «السلايدات».';
      if (box.dataset.why2 === msg) return;
      box.dataset.why2 = msg; box.textContent = ''; el('div', '', box, msg);
      if (added) btn('👁 أظهر المخفي عشان أعدّله', () => {
        for (const n of slide.querySelectorAll('*')) { const c = getComputedStyle(n); if (/^(STYLE|SCRIPT)$/.test(n.tagName)) continue;
          if (c.display === 'none') n.style.display = 'block'; if (c.visibility === 'hidden') n.style.visibility = 'visible'; if (+c.opacity < .05) n.style.opacity = 1; }
        for (const a of slide.getAnimations?.({subtree: true}) || []) try { a.finish(); } catch (_) {}
        const box0 = slide.getBoundingClientRect();
        for (const n of slide.children) {
          if (/^(STYLE|SCRIPT)$/.test(n.tagName)) continue;
          n.hidden = false; const r = n.getBoundingClientRect();
          if (r.width < 2 || r.height < 2 || r.right <= box0.left || r.left >= box0.right || r.bottom <= box0.top || r.top >= box0.bottom)
            Object.assign(n.style, {position: 'absolute', inset: '0', width: '100%', height: '100%', transform: 'none', translate: 'none'});
        }
        explain();
      }, box);
    }

    (function frame(now) {
      if (!alive) return;
      if (!w.isConnected) return close();
      const real = Math.max(.001, Math.min(.05, (now - last) / 1000 || .016)); last = now;
      const held = !!test?.paused, dt = test ? real * test.speed : real;
      const width = view.clientWidth || 1, height = view.clientHeight || 1;
      renderer.setSize(width, height, false);
      if (!held) animate(dt);
      if (camera.parent !== scene) scene.add(camera); // عناصر منظور اللاعب تترسم وتتحدد
      placeCamera();
      camera.aspect = width / height; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      unbreathe();
      if (!held && (test || V.view !== '2d' || (settle += real) < .4)) for (const fn of ups) try { run(fn, null, [dt]); } catch (e) { sayErr(e); }
      cast(); breathe();
      if (test && !held) {
        /* الحدث بيتنفّذ بعد أول إطارين عشان الملف يكون جهّز نفسه */
        if (++test.frames === 2) { try { applySlideChoices(test.plan.gk); test.plan.go(); } catch (e) { sayErr(e); } }
        else if (test.frames > 2) test.t += dt;
        info_();
      }
      if (!test && (labelT += real) > .25) { labelT = 0; const t = '▶ جرّب: ' + testPlan().label; if (play.textContent !== t) play.textContent = t; }
      const vis = L.tops().map(t => shown3d(t) ? 1 : 0).join('');
      if (vis !== lastVis) { lastVis = vis; if ((tab === 'item' || tab === 'both') && !pi.contains(document.activeElement)) drawItems(); }
      if (V.free) placeCamera(); else if (fp) firstPerson(); else applyFileCamera();
      if (!V.free && (camView === 'front' || camView === 'side')) follow(camView === 'front' ? [0, 1.8, 3.6] : [3.6, 1.8, 0], 1.2, true);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      /* في الشخص الأول الراس ما يغطيش الكاميرا */
      if (fp && !V.free && rig.head.visible) { rig.head.visible = false; fpHid = true; } else if ((!fp || V.free) && fpHid) { rig.head.visible = true; fpHid = false; } // ما نرجّعش راس الملف أخفاها
      const away = !!home && !test && V.view !== '2d';
      if (homeBtn.hidden === away) homeBtn.hidden = !away;
      /* شاشة 2D معتمة = من غير مشهد وراها */
      view.style.visibility = V.view === '2d' ? 'hidden' : 'visible';
      /* نفس مقاس شاشة اللعبة (عشان px و vw و vh و innerWidth يطلعوا في مكانهم) ومتصغّرة على قد المكان */
      const flat = q('flat'), W = innerWidth, H = innerHeight, k = Math.min(flat.clientWidth / W, flat.clientHeight / H) * (V.view === '2d' ? .96 : 1);
      slide.style.width = W + 'px'; slide.style.height = H + 'px'; slide.style.transform = 'scale(' + k + ')';
      if ((whyT += real) > .5) { whyT = 0; explain(); }
      if (V.view === '3d') markCover();
      drawTouch();
      if (L.huds.length !== hudCount) { hudCount = L.huds.length; shown = -1; }
      if (L.tops().length !== shown) { shown = L.tops().length; if (tab === 'item' || tab === 'both') drawItems(); if (autoDone) drawDock(); }
      if (!autoDone) { autoDone = true; autoSlide(); }
      else if (sig() !== uiSig) drawDock();
      renderer.render(scene, camera);
      gizmo();
      requestAnimationFrame(frame);
    })(last);
  }

  /* كل القيم هي نفس بارامترات الملف العادية: s1_bg و s1_t1_text ... */
  function open(s, save, done) {
    const P = s.p || (s.p = {});
    const nums = [...new Set(Object.keys(P).map(k => (k.match(/^s(\d+)_/) || [])[1]).filter(Boolean))].sort((x, y) => x - y);
    /* سلايدات بس → محرر الشرائح · فيه 3D (حتى مع 2D) → العالم الفراغي + شاشة 2D */
    if (!nums.length || /\bTHREE\b|getJoint|Game\.find|root\.add/.test(s.code)) return openWorld(s, save, done);
    const K = ['text','color','size','x','y','w','weight','align','font','anim','dur','delay','fx','fy','fs','fr','fo'];
    const item = (n, m) => { const o = {}; for (const k of K) Object.defineProperty(o, k, {get:() => P[`s${n}_t${m}_${k}`], set:v => { P[`s${n}_t${m}_${k}`] = v; }}); return o; };
    const D = {slides: nums.map(n => ({
      get bg() { return P[`s${n}_bg`]; }, set bg(v) { P[`s${n}_bg`] = v; },
      items: Object.keys(P).map(k => (k.match(new RegExp(`^s${n}_t(\\d+)_text$`)) || [])[1]).filter(Boolean).map(m => item(n, m))
    }))};
    let si = 0, ii = -1;
    document.getElementById('hawaAdvEditor')?.remove(); // محرر واحد بس في المرة
    const w = document.createElement('div'); w.id = 'hawaAdvEditor'; w.dir = 'rtl';
    const R = '#hawaAdvEditor';
    w.innerHTML = '<style>' + skin(R) + '</style><div class="top" data-bar></div><div class="body"><nav class="rail" data-rail></nav>'
      + '<div class="stage"><div class="canvas" data-cv style="display:flex;align-items:center;justify-content:center;border:0"><div data-st dir="rtl" style="position:relative;aspect-ratio:16/9;overflow:hidden;container-type:size;touch-action:none;width:100%;border-radius:10px;box-shadow:0 10px 40px #0008;flex:none"></div>'
      + '<div data-selbar class="selbar" hidden></div></div></div><aside class="insp"><div data-jump class="jump" style="padding-top:8px"></div><div data-pn class="pn"></div></aside></div>';
    const q = k => w.querySelector('[data-' + k + ']');
    const commit = () => save();
    const play = (el, it) => { const f = frames(it); if (f) el.animate([f, {opacity:1, transform:'none'}], {duration:(+it.dur || .7) * 1000, delay:(+it.delay || 0) * 1000, fill:'backwards', easing:'ease-out'}); };
    const mk = (tag, parent, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; parent.appendChild(n); return n; };
    const btn = (t, fn, parent, cls) => { const b = mk('button', parent, t, cls); b.type = 'button'; b.onclick = fn; return b; };
    const pick = i => { ii = i; q('pn').scrollTop = 0; draw(); };

    function stage(anim) {
      const sl = D.slides[si], st = q('st'); st.innerHTML = ''; st.style.background = sl.bg;
      const cv = q('cv'); st.style.width = Math.max(100, Math.min(cv.clientWidth - 8, (cv.clientHeight - 8) * 16 / 9)) + 'px';
      sl.items.forEach((it, i) => {
        const el = mk('div', st, it.text);
        el.style.cssText = `position:absolute;left:${it.x}%;top:${it.y}%;width:${it.w}%;font-size:${it.size}cqw;color:${it.color};font-weight:${it.weight};text-align:${it.align};font-family:${it.font};white-space:pre-wrap;line-height:1.4;cursor:move;outline:${i === ii ? '2px dashed #2de2c4' : 'none'};outline-offset:3px`;
        el.onpointerdown = e => {
          e.preventDefault(); e.stopPropagation();
          const r = st.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, ox = +it.x, oy = +it.y, axis = e.target.dataset.axis;
          const mv = ev => {
            if (axis !== 'y') it.x = +(ox + (ev.clientX - x0) / r.width * 100).toFixed(1);
            if (axis !== 'x') it.y = +(oy + (ev.clientY - y0) / r.height * 100).toFixed(1);
            el.style.left = it.x + '%'; el.style.top = it.y + '%';
          };
          const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); commit(); pick(i); };
          addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        };
        if (i === ii && !anim) for (const [a, css, t] of [['x', 'left:100%;top:50%;margin:-11px 0 0 10px;background:#ff5d5d', '↔'], ['y', 'left:50%;bottom:100%;margin:0 0 10px -11px;background:#4ade80', '↕']]) {
          const h = mk('span', el, t); h.dataset.axis = a;
          h.style.cssText = 'position:absolute;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font:14px/1 system-ui;color:#000;direction:ltr;' + css;
        }
        if (anim) play(el, it);
      });
      st.onpointerdown = () => { if (ii >= 0) pick(-1); };
    }
    function section(title) {
      const box = mk('section', q('pn'), null, 'sec'); mk('h5', box, title).onclick = () => box.classList.toggle('closed');
      btn(title, () => { box.classList.remove('closed'); q('pn').scrollTo({top: box.offsetTop - 8, behavior: 'smooth'}); }, q('jump'));
      return box;
    }
    function field(box, label, obj, k, type, a, b, step) {
      const l = mk('label', box, label);
      const n = mk(type === 'select' ? 'select' : type === 'area' ? 'textarea' : 'input', l);
      let num = null;
      if (type === 'select') for (const [v, t] of Object.entries(a)) n.add(new Option(t, v));
      else if (type !== 'area') n.type = type;
      if (type === 'range') {
        const wrap = mk('div', l, null, 'num'); wrap.append(n); num = mk('input', wrap); num.type = 'number';
        n.min = a; n.max = b; n.step = num.step = step || 1; num.value = obj[k] ?? '';
      }
      n.value = obj[k] == null ? '' : obj[k];
      const set = v => { obj[k] = type === 'range' ? +v : v; commit(); stage(false); };
      n.oninput = () => { if (num) num.value = n.value; set(n.value); };
      if (num) num.oninput = () => { if (num.value !== '') { n.value = num.value; set(num.value); } };
      if (k === 'anim') n.onchange = () => { draw(); stage(true); };
    }
    function draw() {
      const bar = q('bar'), pn = q('pn'), rail = q('rail'), sb = q('selbar'), sl = D.slides[si], at = pn.scrollTop;
      bar.innerHTML = pn.innerHTML = rail.innerHTML = q('jump').innerHTML = sb.innerHTML = '';
      btn('→ رجوع', () => { close(); done(); }, bar); mk('strong', bar, 'المحرر المتقدم'); mk('span', bar, s.name || '', 'name'); mk('span', bar, null, 'grow');
      btn('▶ معاينة الحركة', () => stage(true), bar, 'pri');
      mk('h3', rail, 'السلايدات');
      D.slides.forEach((x, i) => {
        const b = btn('', () => { si = i; pick(-1); }, rail, 'slide' + (i === si ? ' on' : '')); mk('i', b, i + 1); mk('span', b, String(x.items[0]?.text || 'سلايد ' + (i + 1)).slice(0, 22));
        if (i !== si) return;
        const sub = mk('div', rail, null, 'screens');
        x.items.forEach((it, j) => btn(String(it.text || 'نص ' + (j + 1)).slice(0, 22), () => pick(j), sub, j === ii ? 'on' : ''));
      });
      const it = sl.items[ii];
      sb.hidden = !it;
      if (!it) {
        field(section('السلايد'), 'لون الخلفية', sl, 'bg', 'color');
        sl.items.forEach((x, j) => { const box = section('نص ' + (j + 1)); field(box, 'النص', x, 'text', 'area'); field(box, 'اللون', x, 'color', 'color'); field(box, 'الحجم', x, 'size', 'range', 1, 12, .1); btn('✥ حدده للتحريك والحركة', () => pick(j), box); });
      } else {
        const t = section('النص');
        field(t, 'النص', it, 'text', 'area'); field(t, 'اللون', it, 'color', 'color'); field(t, 'الحجم', it, 'size', 'range', 1, 12, .1);
        field(t, 'السمك', it, 'weight', 'select', {300:'خفيف', 400:'عادي', 700:'عريض', 900:'أعرض'});
        field(t, 'المحاذاة', it, 'align', 'select', {right:'يمين', center:'وسط', left:'شمال'});
        field(t, 'الخط', it, 'font', 'select', {'system-ui':'حديث', serif:'كلاسيك', monospace:'ثابت', cursive:'يدوي'});
        const m = section('المكان والمقاس');
        field(m, 'مكان أفقي', it, 'x', 'range', 0, 100, .1); field(m, 'مكان رأسي', it, 'y', 'range', 0, 100, .1); field(m, 'عرض المربع', it, 'w', 'range', 5, 100);
        const a = section('الحركة');
        field(a, 'الأنيميشن', it, 'anim', 'select', ANIMS);
        field(a, 'مدة الحركة (ث)', it, 'dur', 'range', .1, 3, .1); field(a, 'تأخير (ث)', it, 'delay', 'range', 0, 3, .1);
        if (it.anim === 'custom') { field(a, 'يبدأ من X', it, 'fx', 'range', -500, 500); field(a, 'يبدأ من Y', it, 'fy', 'range', -500, 500); field(a, 'حجم البداية', it, 'fs', 'range', 0, 3, .1); field(a, 'دوران البداية', it, 'fr', 'range', -360, 360); field(a, 'شفافية البداية', it, 'fo', 'range', 0, 1, .1); }
        btn('✕ إلغاء التحديد', () => pick(-1), sb, 'x');
      }
      pn.scrollTop = at;
      stage(false);
    }
    const onKey = e => { if (e.key === 'Escape' && ii >= 0) { e.stopPropagation(); pick(-1); } };
    const onSize = () => stage(false);
    const close = () => { removeEventListener('keydown', onKey, true); removeEventListener('resize', onSize); w.remove(); };
    addEventListener('keydown', onKey, true); addEventListener('resize', onSize);
    document.body.appendChild(w); draw();
  }
  window.HawaAdvanced = {is, open, hook};
})();
