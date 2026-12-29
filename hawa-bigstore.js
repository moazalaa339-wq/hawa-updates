/* Hawa — تخزين القيم الكبيرة على أندرويد.
 * localStorage / sessionStorage في الـ WebView حدهم حوالي 5 ميجا، ولعبة فيها صور وأصوات بتعدّيه
 * فيطلع «مساحة التخزين غير كافية». هنا القيم الكبيرة بتروح لملفات داخل التطبيق (window.HawaNative.kv*)
 * وباقي الكود بيفضل يستخدم setItem / getItem عادي.
 * لازم يتحمّل قبل أي سكربت تاني في الصفحة (android-prepare.js بيحقنه). على الكمبيوتر مالوش أي تأثير. */
(function (global) {
  'use strict';
  if (global.__hawaBigStore || typeof global.Storage !== 'function') return;
  global.__hawaBigStore = true;

  var LIMIT = 200000;   // أكبر من كده (بالحروف) يروح ملف على طول
  var CHUNK = 262144;
  var P = global.Storage.prototype;
  var rawSet = P.setItem, rawGet = P.getItem, rawRemove = P.removeItem, rawClear = P.clear;

  function bridge() {
    var n = global.HawaNative;
    return n && typeof n.kvOpen === 'function' ? n : null;
  }
  function nsOf(store) { return store === global.sessionStorage ? 's' : 'l'; }

  function fullError() {
    try { return new DOMException('مساحة الجهاز ممتلئة', 'QuotaExceededError'); }
    catch (_) { var e = new Error('مساحة الجهاز ممتلئة'); e.name = 'QuotaExceededError'; return e; }
  }

  function writeFile(n, ns, key, value) {
    if (!n.kvBegin(ns, key)) throw fullError();
    for (var off = 0; off < value.length;) {
      var end = Math.min(value.length, off + CHUNK);
      var c = value.charCodeAt(end - 1);
      if (end < value.length && c >= 0xD800 && c <= 0xDBFF) end--;
      if (!n.kvAppend(value.slice(off, end))) throw fullError();
      off = end;
    }
    if (!n.kvCommit()) throw fullError();
  }

  P.setItem = function (key, value) {
    var n = bridge();
    if (!n) return rawSet.call(this, key, value);
    key = String(key); value = String(value);
    var ns = nsOf(this);
    if (value.length <= LIMIT) {
      try {
        rawSet.call(this, key, value);
        n.kvRemove(ns, key);
        return;
      } catch (_) { /* تخزين المتصفح مليان → ملف */ }
    }
    writeFile(n, ns, key, value);
    rawRemove.call(this, key);
  };

  P.getItem = function (key) {
    var v = rawGet.call(this, key);
    var n = bridge();
    if (v !== null || !n) return v;
    var len = n.kvOpen(nsOf(this), String(key));
    if (len < 0) return null;
    var parts = [];
    for (var off = 0; off < len;) {
      var part = n.kvChunk(off, CHUNK);
      if (!part) break;
      parts.push(part);
      off += part.length;
    }
    n.kvClose();
    return parts.join('');
  };

  P.removeItem = function (key) {
    rawRemove.call(this, key);
    var n = bridge();
    if (n) n.kvRemove(nsOf(this), String(key));
  };

  P.clear = function () {
    rawClear.call(this);
    var n = bridge();
    if (n) n.kvClear(nsOf(this));
  };
})(window);
