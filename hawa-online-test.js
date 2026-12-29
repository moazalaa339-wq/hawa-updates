/* Hawa — الاختبار الأونلاين (جوه المحرر): 2 أو 3 أجهزة وهمية جنب بعض، والتبديل بـ Shift+5 */
(function () {
  'use strict';
  var MAX = 3, MIN = 2;
  var sim = null, B = window.HawaTestBridge;
  if (!B) return;

  function spawnSlots() {
    var seen = [];
    B.objs().filter(function (o) { return o && o.type === 'online_spawn'; }).forEach(function (o, i) {
      var s = +((o.p && o.p.slot) || (i + 1));
      if (seen.indexOf(s) < 0) seen.push(s);
    });
    return seen.sort(function (a, b) { return a - b; }).slice(0, MAX);
  }

  /* شبكة محلية بنفس شكل رووم اللان الحقيقية (play-runtime.js): المضيف (جهاز 1) متوصل بالكل،
     والضيف متوصل بالمضيف بس — والمضيف هو اللي بيوصّل رسايل الضيوف لبعض (المحرك نفسه بيعمل كده) */
  /* ===== حالة التزامن ===== */
  var SYNC = /\b(setShared|getShared|onShared|syncObject|netEvent|onNetEvent|getRemotePlayers|getAllPlayers|forEachPlayer|setPlayerLimb|controlPlayer|teleportPlayer|teleportAll|mediaEvent|NetMP)\b/g;
  function scriptsInfo(json) {
    var g = JSON.parse(json), out = [];
    [['برمجة', g.scripts], ['كائن برمجي', g.sdefs], ['تقدم', g.progressScripts]].forEach(function (pair) {
      (pair[1] || []).forEach(function (s) {
        if (!s || !s.code || s.enabled === false) return;
        var apis = (s.code.match(SYNC) || []).filter(function (a, i, all) { return all.indexOf(a) === i; });
        out.push({ kind: pair[0], name: s.name || ('ملف ' + s.id), apis: apis, code: s.code });
      });
    });
    return out;
  }
  /* اللي بيعدّي على الشبكة فعلاً: بيتسجل وقت ما يوصل للجهاز التاني */
  function track(from, to, msg) {
    var run = sim;
    run.got[to]++;
    if (msg && msg.t === 'shared') {
      var origin = msg.from != null ? msg.from : run.devices[from].slot;
      var rec = run.shared.get(msg.k), val = JSON.stringify(msg.v);
      if (!rec || rec.val !== val) { rec = { val: val, seen: {} }; run.shared.set(msg.k, rec); }
      rec.seen[origin] = true;
      rec.seen[run.devices[to].slot] = true;
    }
  }
  function renderSync() {
    var run = sim;
    if (!run || run.panel.hidden) return;
    var box = run.panel;
    box.textContent = '';
    function line(text, cls) {
      var d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      box.appendChild(d);
    }
    line('الأجهزة', 'ot-h');
    run.devices.forEach(function (d, i) {
      var live = run.got[i] > run.last[i];
      line('جهاز ' + (i + 1) + ' · سلوت ' + d.slot + (i === 0 ? ' · مضيف' : '') + ' — ' +
        (!d.ready ? '⏳ بيحمّل' : live ? '🟢 بيستقبل' : '⚪ مفيش رسايل جديدة') + ' (' + run.got[i] + ')');
      run.last[i] = run.got[i];
    });
    line('ملفات البرمجة', 'ot-h');
    if (!run.scripts.length) line('مفيش ملفات برمجة مفعّلة');
    run.scripts.forEach(function (s) {
      line((s.apis.length ? '🔗 ' : '💻 ') + s.name + ' (' + s.kind + '): ' + (s.apis.length ? s.apis.join('، ') : 'مفيش أوامر مزامنة'));
    });
    line('القيم المشتركة', 'ot-h');
    if (!run.shared.size) line('لسه مفيش أي ملف بعت قيمة');
    run.shared.forEach(function (rec, key) {
      var all = run.devices.every(function (d) { return rec.seen[d.slot]; });
      var owner = run.scripts.filter(function (s) { return s.code.indexOf("'" + key + "'") >= 0 || s.code.indexOf('"' + key + '"') >= 0; })
        .map(function (s) { return s.name; }).join('، ');
      line((all ? '✅ ' : '⏳ ') + key + ' = ' + String(rec.val).slice(0, 80) + (owner ? ' ← ' + owner : ''));
    });
  }

  function makeNet(from) {
    function send(to, raw) {
      var run = sim;
      if (!run) return;
      setTimeout(function () {
        var d = run.devices[to];
        if (sim !== run || !d || !d.net.onData) return;
        try { var msg = JSON.parse(raw); track(from, to, msg); d.net.onData('sim-' + from, msg); } catch (e) { console.warn(e); }
      }, 0);
    }
    function peers() {
      if (!sim) return [];
      return sim.devices.map(function (d, i) { return i; }).filter(function (i) { return from === 0 ? i !== 0 : i === 0; });
    }
    function raw(msg) { return typeof msg === 'string' ? msg : JSON.stringify(msg); }
    var channels = {};
    return {
      transport: 'lan',
      code: 'TEST',
      onData: null,
      forEachChannel: function (cb) {
        peers().forEach(function (i) {
          if (!channels[i]) channels[i] = {
            remoteId: 'sim-' + i, slot: sim.devices[i].slot,
            dc: { readyState: 'open', send: function (m) { send(i, raw(m)); }, addEventListener: function () {} }
          };
          cb(channels[i], channels[i].slot);
        });
      },
      broadcast: function (msg) { var r = raw(msg); peers().forEach(function (i) { send(i, r); }); },
      sendTo: function (id, msg) { this.broadcast(msg); },
      destroy: function () {}
    };
  }

  function deviceInit(i) {
    var d = sim && sim.devices[i];
    if (!d) return null;
    var roster = sim.devices.map(function (x, k) {
      return { slot: x.slot, name: 'لاعب ' + (k + 1), id: 'sim-' + k, host: k === 0 };
    });
    return {
      game: sim.game,
      net: d.net,
      meta: {
        mode: 'online', transport: 'lan', code: 'TEST', voice: false,
        slot: d.slot, isHost: i === 0, hostSlot: sim.devices[0].slot,
        playerName: 'لاعب ' + (i + 1), players: roster
      }
    };
  }

  function setActive(n) {
    if (!sim) return;
    sim.active = n;
    sim.devices.forEach(function (d, i) {
      var on = i === n;
      d.box.classList.toggle('on', on);
      try { d.frame.contentWindow.__hawaSimSetActive(on); } catch (_) {}
    });
    focusActive();
  }
  function focusActive() {
    if (!sim) return;
    var f = sim.devices[sim.active].frame;
    try { f.focus(); f.contentWindow.focus(); } catch (_) {}
  }
  function next() { if (sim) setActive((sim.active + 1) % sim.devices.length); }

  function onMessage(e) {
    if (!sim || !e.data) return;
    var i = sim.devices.findIndex(function (d) { return d.frame.contentWindow === e.source; });
    if (i < 0) return;
    var d = sim.devices[i];
    if (e.data.t === 'hawa_play_ready') {
      d.ready = true;
      if (sim.devices.every(function (x) { return x.ready; })) go();
      else if (!sim.timer) sim.timer = setTimeout(go, 30000);
    } else if (e.data.t === 'hawa_play_started') {
      setActive(sim.active);
    }
  }
  function go() {
    if (!sim) return;
    clearTimeout(sim.timer);
    sim.devices.forEach(function (d) {
      if (d.ready) try { d.frame.contentWindow.postMessage({ t: 'hawa_go' }, '*'); } catch (_) {}
    });
    setActive(sim.active);
  }

  /* احتياطي لو التركيز على الصفحة الأم: اختصارات المحرر متشتغلش تحت الاختبار */
  function onKey(e) {
    if (!sim) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat && e.shiftKey && (e.code === 'Digit5' || e.code === 'Numpad5')) next();
    else focusActive();
  }

  function stop() {
    if (!sim) return;
    clearTimeout(sim.timer);
    clearInterval(sim.ticker);
    var el = sim.el;
    sim = null;
    window.removeEventListener('message', onMessage);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    el.remove();
    try { B.redraw(); window.focus(); } catch (_) {}
  }

  async function start() {
    if (sim) return;
    var slots = spawnSlots();
    if (slots.length < MIN) { B.tip('⚠ الاختبار الأونلاين محتاج نقطتين أونلاين على الأقل (بأرقام سلوت مختلفة)'); return; }
    var game;
    try {
      game = await B.gameJson();
    } catch (e) { console.error(e); B.tip('⚠ مقدرتش أحوّل المشروع للاختبار: ' + (e.message || e)); return; }
    if (sim) return;

    var el = document.createElement('div');
    el.id = 'onlineTest';
    el.innerHTML = '<div class="ot-bar"><b>اختبار أونلاين</b><span><kbd>Shift</kbd> + <kbd>5</kbd> لتبديل التحكم</span><button type="button" class="ot-sync-btn">حالة التزامن</button><button type="button" class="ot-exit">✕ خروج</button></div><div class="ot-grid"></div><div class="ot-sync" hidden></div>';
    var grid = el.querySelector('.ot-grid');
    el.querySelector('.ot-exit').onclick = stop;
    el.querySelector('.ot-sync-btn').onclick = function () { var p = el.querySelector('.ot-sync'); p.hidden = !p.hidden; renderSync(); };
    sim = { el: el, game: game, active: 0, timer: 0, devices: [], panel: el.querySelector('.ot-sync'),
      scripts: scriptsInfo(game), shared: new Map(), got: slots.map(function () { return 0; }), last: slots.map(function () { return 0; }) };
    sim.ticker = setInterval(renderSync, 500);
    slots.forEach(function (slot, i) {
      var box = document.createElement('div');
      box.className = 'ot-dev' + (i === 0 ? ' on' : '');
      var frame = document.createElement('iframe');
      frame.title = 'جهاز ' + (i + 1);
      frame.allow = 'autoplay; gamepad; camera; microphone';
      var tag = document.createElement('div');
      tag.className = 'ot-tag';
      tag.textContent = 'جهاز ' + (i + 1) + ' · سلوت ' + slot;
      var shield = document.createElement('div');
      shield.className = 'ot-shield';
      box.append(frame, shield, tag);
      grid.appendChild(box);
      sim.devices.push({ slot: slot, box: box, frame: frame, net: makeNet(i), ready: false });
    });
    el.addEventListener('mousedown', function () { setTimeout(focusActive, 0); });
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    document.body.appendChild(el);
    sim.devices.forEach(function (d, i) { d.frame.src = 'play.html?desktop=1&wait=1&hawaSim=' + i; });
  }

  /* الزر يظهر بس لو فيه نقطتين أونلاين على الأقل */
  function sync() {
    var b = document.getElementById('tcOnline');
    /* كمبيوتر بس */
    var mob = document.body.classList.contains('is-mobile');
    if (b) b.hidden = mob || spawnSlots().length < MIN;
  }
  var btn = document.getElementById('tcOnline');
  if (btn) btn.onclick = function () { B.close(); start(); };

  window.HawaOnlineTest = { start: start, stop: stop, next: next, sync: sync, deviceInit: deviceInit };
})();
