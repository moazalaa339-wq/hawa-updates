/* Hawa Engine — علامة تحميل التحديث العايمة (فوق على اليمين) في كل الصفحات — كمبيوتر + موبايل */
(function () {
  'use strict';
  if (window.top !== window) return;
  var api = window.hawaDesktop && window.hawaDesktop.updater;
  var h = window.HawaNative || window.HawaAndroid;
  if (!api && !(h && h.getApkProgress)) return;

  function start() {
    var style = document.createElement('style');
    style.textContent =
      '#hawaDl{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));right:8px;z-index:2147483600;display:none;direction:rtl;font:700 13px Cairo,Tahoma,sans-serif;color:#f4efe4}' +
      '#hawaDl .ic{width:44px;height:44px;border-radius:50%;border:0;cursor:pointer;padding:4px;margin-left:auto;display:block;background:conic-gradient(#ffbe3d var(--p,0%),#3a3142 0);animation:hawaDlP 1.4s ease-in-out infinite}' +
      '#hawaDl .ic span{display:flex;width:100%;height:100%;border-radius:50%;background:#14101a;color:#ffbe3d;align-items:center;justify-content:center;font-size:17px}' +
      '#hawaDl .pn{display:none;margin-top:6px;width:min(260px,80vw);background:#14101a;border:1px solid #ffbe3d;border-radius:12px;padding:12px}' +
      '#hawaDl .pn button{margin:8px 0 0 6px;padding:7px 12px;border-radius:8px;border:0;cursor:pointer;font:inherit;background:#ffbe3d;color:#1c1005}' +
      '@keyframes hawaDlP{50%{box-shadow:0 0 18px #ffbe3d}}';
    document.head.appendChild(style);
    var w = document.createElement('div');
    w.id = 'hawaDl';
    w.innerHTML = '<button type="button" class="ic" aria-label="تحميل التحديث"><span></span></button><div class="pn"><div></div><button type="button"></button><button type="button">إخفاء</button></div>';
    document.body.appendChild(w);
    var ic = w.querySelector('.ic'), pn = w.querySelector('.pn'), txt = pn.querySelector('div'), btns = pn.querySelectorAll('button');
    var cur = {};
    /* المحرك بيمسك اللمس والماوس في البناء واللعب: ماتخليهمش يعدّوا من العلامة */
    ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(function (ev) { w.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    ic.onclick = function () { pn.style.display = pn.style.display === 'block' ? 'none' : 'block'; };
    btns[1].onclick = function () { pn.style.display = 'none'; };
    btns[0].onclick = function () {
      if (cur.done) { if (api) api.install(); else h.installApk(cur.path); return; }
      if (api) api.cancel(); else h.cancelApkDownload();
    };
    function show(s) {
      cur = s;
      w.style.display = s.on ? 'block' : 'none';
      if (!s.on) { pn.style.display = 'none'; return; }
      ic.style.setProperty('--p', s.percent + '%');
      ic.firstChild.textContent = s.done ? '✓' : '⬇';
      txt.textContent = s.done ? 'التحميل اكتمل' : 'جاري تحميل التحديث ' + s.percent + '% — ' + (s.got / 1048576).toFixed(1) + ' / ' + (s.total / 1048576).toFixed(1) + ' ميجا';
      btns[0].textContent = s.done ? 'تثبيت الآن' : 'إيقاف التحميل';
    }
    /* وضع ملء الشاشة بيخفي أي حاجة برّه العنصر المعروض */
    document.addEventListener('fullscreenchange', function () { (document.fullscreenElement || document.body).appendChild(w); });

    if (api) {
      var fromDesktop = function (s) {
        if (!s) return;
        show({ on: s.state === 'downloading' || s.state === 'downloaded', done: s.state === 'downloaded', percent: s.percent || 0, got: s.transferred || 0, total: s.total || 0 });
      };
      api.onStatus(fromDesktop);
      api.getStatus().then(fromDesktop).catch(function () {});
    } else {
      setInterval(function () {
        var p, wanted = null;
        try { p = JSON.parse(h.getApkProgress()); wanted = JSON.parse(localStorage.getItem('hawa_dl') || 'null'); } catch (_) { return; }
        var done = p.state === 'done' && h.apkExists(p.path) && !(wanted && wanted.version === window.HAWA_VERSION);
        show({ on: p.state === 'downloading' || done, done: done, path: p.path, percent: p.total > 0 ? Math.round(p.done * 100 / p.total) : 0, got: p.done, total: Math.max(0, p.total) });
      }, 700);
    }
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
