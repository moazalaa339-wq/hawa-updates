/* Hawa Engine — شاشة البناء على الموبايل: سلوك الواجهة الجديدة
   (مكان شريط التحديد، طي شريط الأدوات، وضع التركيز، سحب اللوحات السفلية، ارتفاع الشاشة الحقيقي)
   بيشتغل بعد engine.js ومابيغيّرش أي منطق للمحرك — بس بيضيف كلاسات ومتغيرات CSS وأزرار صغيرة. */
(function () {
  'use strict';
  var body = document.body, doc = document;
  var KEY = { pos: 'hawa_mb_gzpos2', rail: 'hawa_mb_rail_off', sheet: 'hawa_mb_sheet_h' };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  function $(s, r) { return (r || doc).querySelector(s); }

  /* ---------- ارتفاع الشاشة الحقيقي (شريط المتصفح / الكيبورد) ---------- */
  function syncVh() {
    var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    if (h > 100) body.style.setProperty('--mb-vh', Math.round(h) + 'px');
  }
  syncVh();
  window.addEventListener('resize', syncVh);
  window.addEventListener('orientationchange', function () { setTimeout(syncVh, 250); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', syncVh);

  /* ---------- مكان شريط التحديد: تحت / فوق / جنب ---------- */
  var POS = ['bottom', 'top', 'side'], POS_ICO = { bottom: '⬇', top: '⬆', side: '➡' };
  var POS_TXT = { bottom: 'الشريط تحت', top: 'الشريط فوق', side: 'الشريط على الجنب' };
  function setPos(p) {
    if (POS.indexOf(p) < 0) p = 'bottom';
    body.setAttribute('data-gzpos', p);
    lsSet(KEY.pos, p);
    var b = $('#mbGzPos');
    if (b) { b.textContent = POS_ICO[p]; b.title = POS_TXT[p] + ' — اضغط لتغيير المكان'; }
  }
  function mountGzPos() {
    var gz = $('#gz');
    if (!gz || $('#mbGzPos')) return;
    var b = doc.createElement('button');
    b.type = 'button'; b.id = 'mbGzPos'; b.className = 'mb-pos';
    b.setAttribute('aria-label', 'تغيير مكان شريط التحديد');
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var cur = body.getAttribute('data-gzpos') || 'bottom';
      setPos(POS[(POS.indexOf(cur) + 1) % POS.length]);
    });
    gz.insertBefore(b, gz.firstChild);
    setPos(body.getAttribute('data-gzpos') || lsGet(KEY.pos) || 'top');
  }

  /* ---------- طي شريط الأدوات ---------- */
  function setRailOff(off) {
    body.classList.toggle('mb-rail-off', !!off);
    lsSet(KEY.rail, off ? '1' : '0');
    var t = $('#mbRailToggle');
    if (t) t.setAttribute('aria-label', off ? 'إظهار الأدوات' : 'إخفاء الأدوات');
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }
  function mountRailToggle() {
    if ($('#mbRailToggle')) return;
    var t = doc.createElement('button');
    t.type = 'button'; t.id = 'mbRailToggle'; t.innerHTML = '<b></b>';
    t.addEventListener('click', function (e) { e.preventDefault(); setRailOff(!body.classList.contains('mb-rail-off')); });
    body.appendChild(t);
    setRailOff(lsGet(KEY.rail) === '1');
  }

  /* ---------- وضع التركيز ---------- */
  function setFocus(on) {
    body.classList.toggle('mb-focus', !!on);
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }
  function mountFocus() {
    var grid = $('#mMore .mm-grid');
    if (grid && !$('#mbFocusBtn')) {
      var f = doc.createElement('button');
      f.type = 'button'; f.id = 'mbFocusBtn';
      f.innerHTML = '<span>👁</span>وضع التركيز';
      f.addEventListener('click', function (e) {
        e.preventDefault();
        var ov = $('#mOverlay'); legitAt = Date.now(); if (ov) ov.click();
        setTimeout(function () { setFocus(true); }, 60);
      });
      grid.insertBefore(f, grid.firstChild);
    }
    if (!$('#mbFocusExit')) {
      var x = doc.createElement('button');
      x.type = 'button'; x.id = 'mbFocusExit'; x.setAttribute('aria-label', 'إظهار الأدوات'); x.textContent = '◧';
      x.addEventListener('click', function (e) { e.preventDefault(); setFocus(false); });
      body.appendChild(x);
    }
  }

  /* ---------- سحب اللوحات السفلية لتغيير ارتفاعها ---------- */
  function mountGrab(sheet) {
    if (!sheet || $('.mb-grab', sheet)) return;
    var g = doc.createElement('div');
    g.className = 'mb-grab'; g.setAttribute('role', 'separator'); g.setAttribute('aria-label', 'اسحب لتغيير الارتفاع');
    sheet.insertBefore(g, sheet.firstChild);
    var sy = 0, sh = 0, drag = false, moved = false;
    function maxH() { return Math.max(200, (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 60); }
    g.addEventListener('pointerdown', function (e) {
      drag = true; moved = false; sy = e.clientY; sh = sheet.getBoundingClientRect().height;
      try { g.setPointerCapture(e.pointerId); } catch (_) {}
      sheet.style.transition = 'none';
      e.preventDefault();
    });
    g.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dy = sy - e.clientY;
      if (Math.abs(dy) > 3) moved = true;
      var h = Math.min(maxH(), Math.max(120, sh + dy));
      body.style.setProperty('--mb-sheet-h', Math.round(h) + 'px');
    });
    function end(e) {
      if (!drag) return;
      drag = false; sheet.style.transition = '';
      try { g.releasePointerCapture(e.pointerId); } catch (_) {}
      var h = sheet.getBoundingClientRect().height;
      if (moved && h < 150) {                       // سحب لتحت لآخر حاجة = قفل اللوحة
        body.style.removeProperty('--mb-sheet-h');
        var ov = $('#mOverlay'); if (ov) ov.click();
        return;
      }
      if (moved) lsSet(KEY.sheet, String(Math.round(h)));
    }
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', function () { body.style.removeProperty('--mb-sheet-h'); lsSet(KEY.sheet, ''); });
  }

  /* ---------- زر الأدوات في وضع الفيديو: بيفتح لوحة الأقسام (الكائنات / الحركات / ملفاتي / الجو) ---------- */
  function videoSheetOpen() { return body.classList.contains('sheet-dock'); }
  function setVideoSheet(on) {
    body.classList.remove('sheet-side', 'sheet-more');
    body.classList.toggle('sheet-dock', !!on);
    var b = $('#mbVidTools');
    if (b) { b.classList.toggle('on', !!on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }
  function mountVidTools() {
    var stack = $('#hvArrowStack');
    if (!stack || $('#mbVidTools')) return;
    var b = doc.createElement('button');
    b.type = 'button'; b.id = 'mbVidTools'; b.className = 'hv-cam-arrow';
    b.title = 'الأدوات: الكائنات / الحركات / ملفاتي / الجو';
    b.setAttribute('aria-label', 'فتح لوحة الأدوات والأقسام');
    b.setAttribute('aria-expanded', 'false');
    b.textContent = '🧰';
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setVideoSheet(!videoSheetOpen());
    });
    stack.appendChild(b);
  }

  /* v2.89.35: زر ✕ يقفل لوحة الأقسام في Hawa Editor + قفلها تلقائي لما تفتح مشروع */
  function mountVidClose() {
    var vp = $('#videoP');
    if (!vp || $('#mbVidClose')) return;
    var x = doc.createElement('button');
    x.type = 'button'; x.id = 'mbVidClose'; x.setAttribute('data-m-close', ''); x.setAttribute('aria-label', 'إغلاق'); x.textContent = '✕';
    x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); setVideoSheet(false); });
    vp.parentNode.insertBefore(x, vp);
  }
  var hvWasOpen = false;
  new MutationObserver(function () {
    var o = body.classList.contains('hv-open');
    if (o !== hvWasOpen) { hvWasOpen = o; if (o) setVideoSheet(false); }
  }).observe(body, { attributes: true, attributeFilter: ['class'] });

  /* ---------- أي نافذة مفتوحة؟ (حوارات / محرر / ملفاتي / تخزين ...) ---------- */
  var WIN_SEL = ['#hawaDialog', '#ed', '#storageModal', '#myFilesModal', '#spawnsModal', '#testChoice', '#testProgressGate',
                 '#paramPanel', '#convOv', '#padGate', '.hawa-modal'];
  function shown(el) {
    if (!el) return false;
    if (el.id === 'hawaDialog') return el.classList.contains('on') || (!el.hidden && getComputedStyle(el).display !== 'none');
    if (el.hidden) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    return el.offsetWidth > 0 || el.offsetHeight > 0 || cs.position === 'fixed';
  }
  function anyWinNow() {
    for (var i = 0; i < WIN_SEL.length; i++) {
      var list = doc.querySelectorAll(WIN_SEL[i]);
      for (var j = 0; j < list.length; j++) if (shown(list[j])) return true;
    }
    return false;
  }
  var winAt = 0, legitAt = 0, pdWin = false, rafWin = 0;
  function syncWin() {
    rafWin = 0;
    var on = anyWinNow();
    if (on) winAt = Date.now();
    body.classList.toggle('mb-win-open', on);
  }
  function schedWin() { if (!rafWin) rafWin = requestAnimationFrame(syncWin); }
  new MutationObserver(function (ml) {
    for (var i = 0; i < ml.length; i++) {
      var tg = ml[i].target;
      if (tg && tg.closest && tg.closest('#mTouch,#cv,#gz,#tip,#mPlaceConfirm,#dock,#side,#hier,#ins,#grid,#pList,#sList,#hvStage,#hvTL,#videoP')) continue;
      schedWin(); return;
    }
  }).observe(body, { attributes: true, subtree: true, attributeFilter: ['hidden', 'class', 'style'] });
  new MutationObserver(schedWin).observe(body, { childList: true });

  /* حارس «اللمسة الشبح»: لما حوار يتقفل على ضغطة، الـ click بيقع على اللي تحته (الغطاء الشفاف) فيقفل القسم.
     بنبلع أي click بدأ ضغطه جوه نافذة وخلص بعد ما النافذة اتقفلت. */
  doc.addEventListener('pointerdown', function (e) {
    pdWin = anyWinNow();
    var tg = e.target;
    if (tg && tg.closest && tg.closest('[data-m-close],#mOverlay,#mMore,.mb-grab,#mbVidTools')) legitAt = Date.now();
  }, true);
  doc.addEventListener('click', function (e) {
    if (pdWin && !anyWinNow() && !(Date.now() - legitAt < 1000)) {
      pdWin = false; e.stopPropagation(); e.preventDefault(); return;
    }
    var tg = e.target;
    if (tg && tg.id === 'mOverlay' && !(Date.now() - legitAt < 1000)) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  /* شبكة أمان: لو قسم اتقفل لوحده وقت/بعد نافذة من غير ما حد يضغط قفل → نرجّعه */
  var prevSheet = '';
  function sheetOf() { return body.classList.contains('sheet-dock') ? 'sheet-dock' : (body.classList.contains('sheet-side') ? 'sheet-side' : ''); }
  prevSheet = sheetOf();
  new MutationObserver(function () {
    var cur = sheetOf();
    if (prevSheet && !cur && Date.now() - legitAt > 1000 && (anyWinNow() || Date.now() - winAt < 900)) {
      body.classList.add(prevSheet);
      return;
    }
    prevSheet = cur;
  }).observe(body, { attributes: true, attributeFilter: ['class'] });

  /* ---------- v2.89.57: وضع مستمر على الموبايل + زر «إلغاء الوضع» ----------
     أول ما تدوس «وضع» من أي قائمة (كائنات / برمجية / جاهزة / هوا فيديو): القائمة المفتوحة بتتقفل تلقائي،
     بيظهر زر «إلغاء الوضع» على الشاشة، والوضع بيفضل شغال (كائن ورا كائن) لحد ما تدوس الزر.
     الزر بيلغي الوضع والتحديد ويرجّع نفس القائمة بنفس المكان والسكرول. */
  var MP = { on: false, restore: null, onCancel: null, btn: null };
  /* v2.89.58: نفتكر آخر عنصر (صف الكائن) اتضغط عليه من أي قائمة، عشان «إلغاء الوضع» يرجّعك لنفس الصف ويعمله سكرول */
  var lastItem = null, lastItemAt = 0;
  function qv(v) { return String(v == null ? '' : v).replace(/["\\]/g, '\\$&'); }
  function itemSelOf(el) {
    var t;
    if ((t = el.closest('[data-it]'))) return '[data-it="' + qv(t.getAttribute('data-it')) + '"]';
    if ((t = el.closest('[data-a="arm"]'))) {
      var k = t.getAttribute('data-kind'), id = t.getAttribute('data-key');
      return '[data-a="arm"]' + (k != null ? '[data-kind="' + qv(k) + '"]' : '') + (id != null ? '[data-key="' + qv(id) + '"]' : '');
    }
    if ((t = el.closest('[data-pl]'))) return '.sobj-card[data-d="' + qv(t.getAttribute('data-pl')) + '"]';
    if ((t = el.closest('.sobj-card[data-d]'))) return '.sobj-card[data-d="' + qv(t.getAttribute('data-d')) + '"]';
    return null;
  }
  doc.addEventListener('click', function (e) {
    var tg = e.target;
    if (!tg || !tg.closest || MP.on) return;
    if (!tg.closest('#dock,#side,#videoP,#hvPane,#grid,#sList,#mMore')) return;
    var sel = null; try { sel = itemSelOf(tg); } catch (_) {}
    if (sel) { lastItem = sel; lastItemAt = Date.now(); }
  }, true);
  function scrollables(el) {
    var out = [], p = el.parentElement;
    while (p && p !== body && p !== doc.documentElement) {
      var cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 2 && p.clientHeight > 0) out.push(p);
      p = p.parentElement;
    }
    return out;
  }
  function revealItem(sel) {
    var el = null; try { el = doc.querySelector(sel); } catch (_) {}
    if (!el) return null;
    var list = scrollables(el);
    for (var i = 0; i < list.length; i++) {
      var sp = list[i], er = el.getBoundingClientRect(), sr = sp.getBoundingClientRect();
      if (!er.height || !sr.height) continue;
      if (er.top < sr.top + 6 || er.bottom > sr.bottom - 6) sp.scrollTop += (er.top - sr.top) - (sr.height - er.height) / 2;
    }
    return el;
  }
  function revealItemSoon(sel) {
    if (!sel) return;
    [30, 130, 300, 520].forEach(function (ms, i) {
      setTimeout(function () {
        var el = revealItem(sel);
        if (el && i === 2) { el.classList.add('mb-pulse'); setTimeout(function () { try { el.classList.remove('mb-pulse'); } catch (_) {} }, 1500); }
      }, ms);
    });
  }
  var SHEETS = ['sheet-dock', 'sheet-side', 'sheet-more'];
  var SCROLLERS = '#dock, #side, #mMore, #grid, #sList, #pList, #hier, #ins, #videoP, #hvPane, #hvTL';
  function collectScroll() {
    var out = [], seen = [];
    function add(el) { if (!el || seen.indexOf(el) >= 0) return; seen.push(el); var t = Math.max(el.scrollTop || 0, el._mpsTop || 0), l = el.scrollLeft || 0; if (t > 0 || l > 0) out.push({ el: el, t: t, l: l }); }
    var roots = doc.querySelectorAll(SCROLLERS);
    for (var i = 0; i < roots.length; i++) {
      add(roots[i]);
      var kids = roots[i].querySelectorAll('*');
      for (var j = 0; j < kids.length; j++) { var k = kids[j]; if (k.scrollHeight > k.clientHeight + 4 && (k.scrollTop > 0 || k._mpsTop > 0)) add(k); }
    }
    return out;
  }
  doc.addEventListener('scroll', function (e) {
    var el = e.target;
    if (el && el.nodeType === 1 && !MP.on && el.scrollTop > 0) el._mpsTop = el.scrollTop;
    else if (el && el.nodeType === 1 && !MP.on) el._mpsTop = 0;
  }, true);
  (function css() {
    var st = doc.createElement('style');
    st.textContent = '#mbCancelPlace{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:2147483000;'
      + 'display:none;padding:12px 22px;border:0;border-radius:999px;background:#e5484d;color:#fff;font:700 15px/1 system-ui,sans-serif;'
      + 'box-shadow:0 6px 20px rgba(0,0,0,.45);touch-action:manipulation;-webkit-tap-highlight-color:transparent}'
      + '#mbCancelPlace.show{display:block}#mbCancelPlace:active{filter:brightness(.85)}'
      + '@keyframes mbPulse{0%,100%{box-shadow:0 0 0 0 rgba(45,226,196,0)}30%{box-shadow:0 0 0 4px rgba(45,226,196,.85)}}'
      + '.mb-pulse{animation:mbPulse 1.4s ease-out 1;border-radius:10px}';
    (doc.head || doc.documentElement).appendChild(st);
  })();
  function cancelBtn() {
    if (MP.btn) return MP.btn;
    var b = doc.createElement('button');
    b.type = 'button'; b.id = 'mbCancelPlace'; b.textContent = '✕ إلغاء الوضع';
    b.setAttribute('aria-label', 'إلغاء الوضع');
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); cancelPlace(); });
    body.appendChild(b); MP.btn = b; return b;
  }
  function restoreScroll(list) {
    function go() { for (var i = 0; i < list.length; i++) { try { list[i].el.scrollTop = list[i].t; list[i].el.scrollLeft = list[i].l; } catch (_) {} } }
    go(); requestAnimationFrame(function () { go(); requestAnimationFrame(go); });
    setTimeout(go, 90); setTimeout(go, 260);
  }
  function beginPlace(onCancel) {
    if (!body.classList.contains('is-mobile')) return false;
    MP.onCancel = onCancel || null;
    if (MP.on) { cancelBtn().classList.add('show'); return true; }
    MP.on = true;
    var cls = SHEETS.filter(function (c) { return body.classList.contains(c); });
    // v2.89.62: حتى لو مفيش sheet مفتوح، لو هوا فيديو مفتوح نرجّع لوحة الأدوات
    var hvOpen = body.classList.contains('hv-open');
    var pane = null;
    try {
      if (window.HawaVideo && HawaVideo.getPane) pane = HawaVideo.getPane();
      else if (window.HawaEngineBridge && HawaEngineBridge.videoPane) pane = HawaEngineBridge.videoPane();
    } catch (_) {}
    MP.restore = {
      cls: cls.slice(),
      scroll: collectScroll(),
      item: (Date.now() - lastItemAt < 8000) ? lastItem : null,
      hvOpen: hvOpen,
      pane: pane
    };
    if (cls.length || hvOpen) {
      legitAt = Date.now();
      cls.forEach(function (c) { body.classList.remove(c); });
      try { var vb = $('#mbVidTools'); if (vb) { vb.classList.remove('on'); vb.setAttribute('aria-expanded', 'false'); } } catch (_) {}
      try { window.dispatchEvent(new Event('resize')); } catch (_) {}
    }
    cancelBtn().classList.add('show');
    return true;
  }
  function endPlace() {
    if (!MP.on) return;
    MP.on = false; MP.restore = null; MP.onCancel = null;
    if (MP.btn) MP.btn.classList.remove('show');
  }
  function cancelPlace() {
    if (!MP.on) return;
    var cb = MP.onCancel, rs = MP.restore;
    MP.on = false; MP.restore = null; MP.onCancel = null;
    if (MP.btn) MP.btn.classList.remove('show');
    try { if (cb) cb(); } catch (e) { console.warn('cancelPlace', e); }
    if (rs) {
      legitAt = Date.now();
      // أعد فتح اللوحات
      if (rs.cls && rs.cls.length) {
        rs.cls.forEach(function (c) { body.classList.add(c); });
      } else if (rs.hvOpen) {
        // هوا فيديو: افتح لوحة الأدوات حتى لو مكنتش متسجلة كـ sheet وقتها
        body.classList.add('sheet-dock');
      }
      try {
        if (rs.hvOpen || (rs.cls && rs.cls.indexOf('sheet-dock') >= 0)) {
          var vb = $('#mbVidTools');
          if (vb) { vb.classList.add('on'); vb.setAttribute('aria-expanded', 'true'); }
          body.classList.add('sheet-dock');
        }
      } catch (_) {}
      // رجّع تبويب القسم (كائنات جاهزة / مؤثرات / ...)
      try {
        if (rs.pane && window.HawaVideo && HawaVideo.setPane) HawaVideo.setPane(rs.pane);
      } catch (_) {}
      try { window.dispatchEvent(new Event('resize')); } catch (_) {}
      restoreScroll(rs.scroll);
      revealItemSoon(rs.item);
      // محاولة تانية بعد ما اللوحة تترسم
      setTimeout(function () {
        try {
          if (rs.pane && window.HawaVideo && HawaVideo.setPane) HawaVideo.setPane(rs.pane);
        } catch (_) {}
        restoreScroll(rs.scroll);
        revealItemSoon(rs.item);
      }, 80);
      setTimeout(function () { revealItemSoon(rs.item); }, 220);
    }
  }
  window.HawaMobPlace = { begin: beginPlace, end: endPlace, cancel: cancelPlace, active: function () { return MP.on; } };

  /* ---------- تشغيل ---------- */
  var booted = false;
  function boot() {
    if (booted || !body.classList.contains('is-mobile')) return;
    booted = true;
    var saved = parseInt(lsGet(KEY.sheet) || '', 10);
    if (saved >= 150) body.style.setProperty('--mb-sheet-h', saved + 'px');
    mountGzPos(); mountRailToggle(); mountFocus();
    mountGrab($('#dock')); mountGrab($('#side'));
    mountVidTools(); mountVidClose();
  }
  boot();
  // الكلاس is-mobile بيتحط من المحرك بعد ما الصفحة تجهز؛ نراقبه
  new MutationObserver(function () { boot(); }).observe(body, { attributes: true, attributeFilter: ['class'] });
  doc.addEventListener('DOMContentLoaded', boot);
  setTimeout(boot, 400); setTimeout(boot, 1500);
})();
