/* Hawa — الاختبار الأونلاين: كود بيشتغل جوه كل «جهاز وهمي» (play.html?hawaSim=N). من غير البارامتر مبيعملش حاجة. */
(function () {
  'use strict';
  var m = /[?&]hawaSim=(\d+)/.exec(location.search);
  if (!m || window.parent === window) return;
  var index = +m[1], host = null;
  try { host = window.parent.HawaOnlineTest; } catch (_) {}
  if (!host || !host.deviceInit) return;
  var init = host.deviceInit(index);
  if (!init) return;

  /* الجهاز الوهمي مقطوع عن مكتبة الألعاب الحقيقية: مفيش playPending ولا حفظ تقدم على القرص.
     (كان بيرجّع آخر لعبة اتشغلت من المكتبة ببيانات لاعبها، فالشاشتين يبقوا نفس اللاعب) */
  window.__HAWA_SIM = index;
  try { Object.defineProperty(window, 'hawaDesktop', { value: Object.freeze({}), configurable: false }); } catch (_) {}

  /* تخزين معزول: كل جهاز له بياناته، ومفيش أي حاجة بتتكتب على التخزين الحقيقي */
  var PRIVATE = /^hawa_(play|game|lib|lobby|test|progress|mproj_active|last_play)/;
  var P = Storage.prototype, realGet = P.getItem, mem = new Map();
  var meta = JSON.stringify(init.meta);
  ['hawa_play_meta', 'hawa_play'].forEach(function (k) { mem.set('s:' + k, meta); mem.set('l:' + k, meta); });
  function key(st, k) { return (st === window.sessionStorage ? 's:' : 'l:') + k; }
  P.getItem = function (k) {
    var x = key(this, k);
    if (mem.has(x)) return mem.get(x);
    return PRIVATE.test(k) ? null : realGet.call(this, k);
  };
  P.setItem = function (k, v) { mem.set(key(this, k), String(v)); };
  P.removeItem = function (k) { mem.set(key(this, k), null); };
  P.clear = function () { mem.clear(); };

  window.HAWA_PLAY_ONLY = true;
  /* نفس اللي game.html بيحقنه جوه صفحة اللعب في الرووم الحقيقية */
  window.__HAWA_IDB_GAME = window.HAWA_EMBEDDED_GAME = JSON.parse(init.game);
  window.__HAWA_LIVE_NET__ = init.net;
  window.__HAWA_CODES_READY = true;
  window.__HAWA_PLAY_OPTS = { mode: 'online', slot: init.meta.slot, isHost: init.meta.isHost, transport: 'lan', players: init.meta.players, playerName: init.meta.playerName };
  // 3 مشاهد مع بعض: نقلّل الدقة عشان الأداء
  try { Object.defineProperty(window, 'devicePixelRatio', { get: function () { return 1; } }); } catch (_) {}

  /* الصوت: من الجهاز النشط بس، عشان ميتسمعش 3 مرات */
  var active = false, gains = [];
  try {
    var connect = AudioNode.prototype.connect, byCtx = new WeakMap();
    AudioNode.prototype.connect = function (dest) {
      if (dest && this.context && dest === this.context.destination) {
        var g = byCtx.get(this.context);
        if (!g) {
          g = this.context.createGain();
          g.gain.value = active ? 1 : 0;
          connect.call(g, dest);
          byCtx.set(this.context, g); gains.push(g);
        }
        var args = Array.prototype.slice.call(arguments); args[0] = g;
        return connect.apply(this, args);
      }
      return connect.apply(this, arguments);
    };
    var play = HTMLMediaElement.prototype.play, media = [];
    HTMLMediaElement.prototype.play = function () {
      if (media.indexOf(this) < 0) media.push(this);
      if (!active && !this.muted) { this.muted = true; this.__hawaSimMuted = true; }
      return play.apply(this, arguments);
    };
  } catch (_) {}

  /* Shift+5 = بدّل التحكم. وبنفتكر الزراير المضغوطة عشان نسيبها وقت التبديل */
  var held = new Map();
  window.addEventListener('keydown', function (e) {
    if (e.shiftKey && (e.code === 'Digit5' || e.code === 'Numpad5')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) host.next();
      return;
    }
    if (e.isTrusted) held.set(e.code, e.key);
  }, true);
  window.addEventListener('keyup', function (e) { held.delete(e.code); }, true);

  window.__hawaSimSetActive = function (on) {
    active = !!on;
    gains.forEach(function (g) { try { g.gain.value = active ? 1 : 0; } catch (_) {} });
    try {
      (media || []).forEach(function (el) {
        if (!active && !el.muted) { el.muted = true; el.__hawaSimMuted = true; }
        else if (active && el.__hawaSimMuted) { el.muted = false; el.__hawaSimMuted = false; }
      });
    } catch (_) {}
    if (active) return;
    held.forEach(function (k, code) {
      (document.activeElement || document.body || document).dispatchEvent(new KeyboardEvent('keyup', { code: code, key: k, bubbles: true }));
    });
    held.clear();
    try { window.dispatchEvent(new Event('blur')); } catch (_) {}
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
  };

  // أزرار الخروج/الرجوع للألعاب ملهاش معنى جوه الاختبار
  var css = document.createElement('style');
  css.textContent = 'html body #pOnlineBar#pOnlineBar,html body #pOnlineMenu#pOnlineMenu,html body #pMic#pMic,html body #pProgressWrap#pProgressWrap,#playHome{display:none!important}' +
    // المشهد يملا شاشة الجهاز كلها
    'html body #play#play#play{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;margin:0!important;border:0!important;border-radius:0!important;transform:none!important}' +
    'html body #play#play#play #pvp#pvp{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}';
  (document.head || document.documentElement).appendChild(css);
})();
