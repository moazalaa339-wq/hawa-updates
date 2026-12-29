/* =====================================================================
   Hawa VBC — أشكال الأزرار (مشترك بين شاشة البناء والموبايل)
   - presets: circle, rect, round, pill, triangle, diamond, hexagon,
     octagon, star, heart
   - أي شكل تاني: points=x,y;x,y;... (نسب مئوية 0..100 من الحجم)
   ===================================================================== */
(function () {
  'use strict';
  if (window.HawaVRShapes) return;

  function ring(n, r0, r1, rot) {
    var out = [];
    var k = r1 == null ? 1 : 2;
    for (var i = 0; i < n * k; i++) {
      var a = -Math.PI / 2 + rot + (Math.PI * 2 * i) / (n * k);
      var r = (k === 2 && i % 2 === 1) ? r1 : r0;
      out.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
    }
    return out;
  }
  function heart() {
    var out = [];
    for (var i = 0; i < 40; i++) {
      var t = (Math.PI * 2 * i) / 40;
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      out.push([50 + x * 2.6, 50 - y * 2.6]);
    }
    return out;
  }
  var POLY = {
    triangle: [[50, 0], [100, 100], [0, 100]],
    diamond: [[50, 0], [100, 50], [50, 100], [0, 50]],
    hexagon: [[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]],
    octagon: [[29, 0], [71, 0], [100, 29], [100, 71], [71, 100], [29, 100], [0, 71], [0, 29]]
  };

  // يرجع نقاط مئوية للشكل، أو null لو الشكل دائري/مستطيل بيتعامل بـ border-radius
  function points(shape, custom) {
    if (custom) {
      var pts = parsePoints(custom);
      if (pts.length >= 3) return pts;
    }
    if (POLY[shape]) return POLY[shape];
    if (shape === 'star') return ring(5, 50, 22, 0);
    if (shape === 'heart') return heart();
    return null;
  }

  function parsePoints(s) {
    var out = [];
    String(s || '').split(';').forEach(function (pair) {
      var xy = pair.split(',');
      if (xy.length !== 2) return;
      var x = parseFloat(xy[0]), y = parseFloat(xy[1]);
      if (isFinite(x) && isFinite(y)) out.push([Math.max(0, Math.min(100, x)), Math.max(0, Math.min(100, y))]);
    });
    return out.slice(0, 64);
  }

  // clip-path جاهز للتطبيق على العنصر (أو '' لو مش محتاج)
  function clipPath(shape, custom) {
    var pts = points(shape, custom);
    if (!pts) return '';
    return 'polygon(' + pts.map(function (p) { return p[0].toFixed(2) + '% ' + p[1].toFixed(2) + '%'; }).join(',') + ')';
  }

  // border-radius للأشكال اللي شكلها بيتعمل بالحواف
  function radius(shape) {
    if (shape === 'circle') return '50%';
    if (shape === 'round') return '22%';
    if (shape === 'pill') return '999px';
    return '';
  }

  // تنظيف اسم الشكل (أحرف إنجليزية/أرقام، لحد 24)
  function cleanShape(s) {
    s = String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
    return s || 'rect';
  }
  function cleanPoints(s) {
    s = String(s || '').replace(/[^0-9.,;\-]/g, '').slice(0, 400);
    return s;
  }

  /* ---------- تصميم الزر بالكود (SVG) ----------
     أي شكل/مسار/تدرج/حركة SVG بيتعرض جوه الزر. مفيش سكربت: بنمسح كل عنصر مش في القايمة،
     وأي خاصية فيها javascript: أو مرجع خارجي بتتشال. */
  var SVG_TAGS = { svg: 1, g: 1, path: 1, circle: 1, ellipse: 1, rect: 1, line: 1, polyline: 1, polygon: 1,
    text: 1, tspan: 1, defs: 1, lineargradient: 1, radialgradient: 1, stop: 1, clippath: 1, mask: 1,
    animate: 1, animatetransform: 1, set: 1, title: 1 };
  var SVG_ATTRS = { viewbox: 1, preserveaspectratio: 1, d: 1, x: 1, y: 1, x1: 1, y1: 1, x2: 1, y2: 1, cx: 1, cy: 1,
    r: 1, rx: 1, ry: 1, width: 1, height: 1, points: 1, fill: 1, 'fill-opacity': 1, 'fill-rule': 1, 'clip-rule': 1,
    stroke: 1, 'stroke-width': 1, 'stroke-opacity': 1, 'stroke-linecap': 1, 'stroke-linejoin': 1, 'stroke-dasharray': 1,
    'stroke-dashoffset': 1, opacity: 1, transform: 1, id: 1, offset: 1, 'stop-color': 1, 'stop-opacity': 1,
    gradientunits: 1, gradienttransform: 1, 'font-size': 1, 'font-weight': 1, 'font-family': 1, 'text-anchor': 1,
    'dominant-baseline': 1, 'clip-path': 1, mask: 1, attributename: 1, attributetype: 1, from: 1, to: 1, values: 1,
    keytimes: 1, keyspline: 1, dur: 1, repeatcount: 1, begin: 1, end: 1, calcmode: 1, type: 1, additive: 1, };
  function sanitizeSvg(markup) {
    var src = String(markup || '').slice(0, 20000);
    if (!src.trim() || typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') return '';
    var doc;
    try { doc = new DOMParser().parseFromString(src, 'image/svg+xml'); } catch (_) { return ''; }
    var root = doc && doc.documentElement;
    if (!root || root.localName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) return '';
    function cleanAttrs(n) {
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var an = String(a.name || '').toLowerCase(), v = String(a.value || '');
        var bad = !SVG_ATTRS[an] || an.indexOf('on') === 0 || /javascript:|expression\(|@import/i.test(v) ||
                  (/url\(/i.test(v) && !/url\(\s*['"]?#/.test(v));
        if (bad) n.removeAttribute(a.name);
      });
    }
    function clean(el) {
      Array.prototype.slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 3 || n.nodeType === 4) return;        // نص عادي
        if (n.nodeType !== 1) { el.removeChild(n); return; }
        var tag = String(n.localName || '').toLowerCase();
        if (!SVG_TAGS[tag]) { el.removeChild(n); return; }
        cleanAttrs(n);
        clean(n);
      });
    }
    cleanAttrs(root);
    clean(root);
    if (!root.getAttribute('viewBox')) root.setAttribute('viewBox', '0 0 100 100');
    root.setAttribute('preserveAspectRatio', 'none');
    root.setAttribute('width', '100%');
    root.setAttribute('height', '100%');
    root.removeAttribute('style');
    try { return new XMLSerializer().serializeToString(root); } catch (_) { return ''; }
  }

  window.HawaVRShapes = {
    sanitizeSvg: sanitizeSvg,
    PRESETS: ['rect', 'round', 'pill', 'circle', 'triangle', 'diamond', 'hexagon', 'octagon', 'star', 'heart'],
    points: points,
    clipPath: clipPath,
    radius: radius,
    cleanShape: cleanShape,
    cleanPoints: cleanPoints,
    parsePoints: parsePoints
  };
})();
