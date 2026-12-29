/* hawa-motion.js — v2.89.117 (تتبع أسلس وأذكى) · v2.89.115 (دراع VR: معصم 3 محاور + لف ساعد + صوابع وإبهام 3D — Game.motion.vrArms) · v2.89.101 (متتبّع ذكي للإيدين) · قبلها v2.89.98 (إصلاح الإيد اليمين/الشمال + محاور الدراع)
   v2.89.98: تحديد الإيد (يمين/شمال) بقى بالمكان الفعلي (هندسي) مش بتسمية MediaPipe اللي كانت بتتبدّل،
   وسلسلة الدراع (كتف/كوع/رسغ) بتتحدد بترتيب الكتفين في الصورة مش بأرقام الـ pose. armAngles اتصحّحت لترتيب Euler بتاع المحرك (XYZ).
   تتبع الكاميرا للمحرك كله: الإيد + الجسم + الراس + ثني الصوابع.
   - مش مرتبط بـ VBC. أي سكربت (كائن برمجي / تقدم / برمجي) بيستخدم Game.motion بيشغّل الكاميرا.
   - شغّال على الكمبيوتر (Electron) والموبايل (APK)، أوفلاين وأونلاين.
   - الأدوات (MediaPipe) في vendor/mediapipe — بتتحمّل تلقائي قبل البيلد (get-motion-models.js).
   - كل مكتبة MediaPipe بتشتغل في iframe معزول (motion-solver-hands.html / motion-solver-pose.html).
   - الإيد والجسم بيشتغلوا كل واحد بحلقته المستقلة على أحدث فريم (مش مستنيين بعض) — ده بيقلل التأخير.
   - الإحداثيات مقلوبة زي المرايا (selfieMode): اليد "Right" = إيد اللاعب اليمين.

   الـ API: start / stop / isRunning / status / hand / hands / pose / head / armLift / armAngles / openness /
   pinch / fingers / calibrate / onFrame / onStatus / preview / syncLimbs / setSwap / armPoints / aspect
*/
(function (global) {
  'use strict';
  if (global.HawaMotion) return;

  var TRACK_CONF = 0.5, MIN_CONF = 0.5;
  /* v2.89.119: الإيد مابتختفيش مع أي انقطاع قصير — بتتثبت مكانها لحد ما التعرف يرجّعها.
     ولو ضاعت وهي قريبة من الإيد التانية (مسكة/تشبيك/تغطية) بتستنى أطول. */
  var HAND_HOLD_S = 1.5, HAND_HOLD_NEAR_S = 2.5, HAND_NEAR = 0.3, POSE_LOST_S = 1.2, LIMB_STALE_S = 0.4;
  var CALIB_FRAMES = 45;
  var LOAD_TIMEOUT_MS = 120000, FRAME_TIMEOUT_MS = 3000;

  /* على الموبايل: موديلات أخف وصورة أصغر عشان الفريمات تبقى أسرع */
  var MOBILE = /Android|iPhone|iPad|iPod|Mobi/i.test((global.navigator && navigator.userAgent) || '') ||
    (((global.navigator && navigator.maxTouchPoints) || 0) > 1 && Math.min(global.innerWidth || 0, global.innerHeight || 0) < 600);
  var CFG = {
    handsSize: MOBILE ? [320, 240] : [480, 360],
    poseSize: MOBILE ? [256, 192] : [320, 240],
    handsComplexity: MOBILE ? 0 : 1,
    poseComplexity: MOBILE ? 0 : 1
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return performance.now() / 1000; }
  function r3(v) { return Math.round((+v || 0) * 1000) / 1000; }
  function isLeftName(side) { var s = String(side).toLowerCase(); return s === 'left' || s === 'l'; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* One Euro filter: ناعم وقت الثبات، وسريع وقت الحركة (تأخير أقل من قبل) */
  function OneEuro(minCut, beta) { this.mc = minCut; this.b = beta; this.x = null; this.dx = 0; this.t = 0; }
  OneEuro.prototype.f = function (v, t) {
    if (this.x === null) { this.x = v; this.dx = 0; this.t = t; return v; }
    var dt = Math.max(t - this.t, 0.001);
    this.t = t;
    var al = function (fc) { var r = 2 * Math.PI * fc * dt; return r / (r + 1); };
    this.dx += ((v - this.x) / dt - this.dx) * al(2.5);
    this.x += (v - this.x) * al(this.mc + this.b * Math.abs(this.dx));
    return this.x;
  };

  var S = {
    status: 'idle', msg: '', running: false, starting: null,
    stream: null, video: null, errLogged: false,
    hands: null, pose: null, frame: 0,
    fps: 0, fpsN: 0, fpsT: 0,
    H: { Left: null, Right: null }, P: null, head: null,
    filters: {}, calib: null, calibN: 0, neutral: { yaw: 0, pitch: 0, roll: 0 },
    listeners: [], statusListeners: [],
    preview: null, previewOn: true, previewCv: null, previewLbl: null, bar: null, powerBtn: null, hideBtn: null, camOff: false, previewHidden: false, gen: 0,
    limbOut: null, limbAt: 0, limbSync: true, swap: false, userSwap: false, tracks: [], trackId: 0, swapBtn: null, facing: 'user',
    arms: { Left: null, Right: null }, poseRight12: true, labelFlip: 0, prevPitch: { Left: 0, Right: 0 }
  };

  function aspect() {
    var v = S.video;
    if (v && v.videoWidth && v.videoHeight) return v.videoWidth / v.videoHeight;
    return 4 / 3;
  }

  function filtersFor(key, n) {
    var f = S.filters[key];
    if (!f) {
      f = S.filters[key] = [];
      for (var i = 0; i < n; i++) {
        var z = i % 3 === 2;            /* العمق أكتر اهتزازاً: تنعيمه أقوى */
        f.push(new OneEuro(n === 63 ? (z ? 0.8 : 1.3) : 2.4, n === 63 ? (z ? 9 : 22) : 45));
      }
    }
    return f;
  }
  function dropFilters(key) { delete S.filters[key]; }

  function emit(kind) {
    for (var i = 0; i < S.listeners.length; i++) {
      try { S.listeners[i](kind); } catch (e) { console.warn('[motion] listener', e); }
    }
  }

  function setStatus(state, msg) {
    var changed = state !== S.status || msg !== S.msg;
    S.status = state; S.msg = msg || '';
    if (!changed) return;
    updatePreviewLabel();
    for (var i = 0; i < S.statusListeners.length; i++) {
      try { S.statusListeners[i]({ state: state, msg: S.msg }); } catch (e) { console.warn('[motion] status', e); }
    }
    if (state === 'error' && S.msg) {
      try { if (typeof global.say === 'function') global.say('⚠ الكاميرا: ' + S.msg, 4000); } catch (_) {}
    }
  }

  /* ---------- الـ solvers (كل واحد في iframe معزول) ---------- */
  function Solver(kind, page, complexity, onResult) {
    this.kind = kind;
    this.page = page + '?c=' + complexity;
    this.onResult = onResult;
    this.ready = false;
    this.waiters = {};
    this.nextId = 1;
    this.readyP = null;
    this.frame = null;
    this.pumping = false;
  }

  Solver.prototype.load = function () {
    var self = this;
    if (this.readyP) return this.readyP;
    this.readyP = new Promise(function (resolve, reject) {
      self._resolveReady = resolve;
      self._rejectReady = reject;
      var f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true');
      f.setAttribute('style', 'position:fixed;width:2px;height:2px;left:-9px;top:-9px;border:0;opacity:0;pointer-events:none;');
      f.src = self.page;
      (document.body || document.documentElement).appendChild(f);
      self.frame = f;
      self.loadTimer = setTimeout(function () {
        reject(new Error('أدوات الكاميرا اتأخرت في التحميل (' + self.kind + ')'));
      }, LOAD_TIMEOUT_MS);
    });
    return this.readyP;
  };

  Solver.prototype.handleMessage = function (d) {
    if (d.k === 'ready') {
      this.ready = true;
      clearTimeout(this.loadTimer);
      if (this._resolveReady) this._resolveReady(true);
    } else if (d.k === 'error') {
      var err = new Error(d.msg || 'خطأ في أدوات الكاميرا');
      if (!this.ready && this._rejectReady) { clearTimeout(this.loadTimer); this._rejectReady(err); }
      this.failAll(err);
    } else if (d.k === 'res') {
      this.onResult(d.r);
    } else if (d.k === 'done') {
      var w = this.waiters[d.id];
      if (w) { delete this.waiters[d.id]; clearTimeout(w.timer); w.resolve(true); }
    }
  };

  /* v2.89.117: تخفيف الموديل وهو شغال لو الجهاز بطيء */
  Solver.prototype.setComplexity = function (c) {
    if (this.frame && this.frame.contentWindow) this.frame.contentWindow.postMessage({ k: 'opt', complexity: c }, '*');
  };

  Solver.prototype.failAll = function (err) {
    for (var id in this.waiters) {
      var w = this.waiters[id]; clearTimeout(w.timer); w.reject(err);
    }
    this.waiters = {};
  };

  /* يبعت صورة ويستنى نتيجتها (بيمنع التراكم) */
  Solver.prototype.send = function (bmp) {
    var self = this;
    if (!this.frame || !this.frame.contentWindow) {
      try { bmp.close(); } catch (_) {}
      return Promise.reject(new Error('الأداة مش جاهزة'));
    }
    return new Promise(function (resolve, reject) {
      var id = self.nextId++;
      var timer = setTimeout(function () {
        delete self.waiters[id];
        reject(new Error('الأداة اتأخرت في معالجة الصورة'));
      }, FRAME_TIMEOUT_MS);
      self.waiters[id] = { resolve: resolve, reject: reject, timer: timer };
      self.frame.contentWindow.postMessage({ k: 'frame', id: id, bmp: bmp }, '*', [bmp]);
    });
  };

  var SOLVERS = [];
  window.addEventListener('message', function (e) {
    if (!e.data || typeof e.data !== 'object') return;
    for (var i = 0; i < SOLVERS.length; i++) {
      var sv = SOLVERS[i];
      if (sv && sv.frame && e.source === sv.frame.contentWindow) { sv.handleMessage(e.data); return; }
    }
  });

  function ensureSolvers() {
    if (!S.hands) {
      S.hands = new Solver('hands', 'motion-solver-hands.html', CFG.handsComplexity, onHands);
      SOLVERS.push(S.hands);
    }
    if (!S.pose) {
      S.pose = new Solver('pose', 'motion-solver-pose.html', CFG.poseComplexity, onPose);
      SOLVERS.push(S.pose);
    }
    return Promise.all([S.hands.load(), S.pose.load()]);
  }

  /* ---------- الكاميرا ---------- */
  function openCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(new Error(window.isSecureContext === false ? 'الكاميرا محتاجة localhost أو https' : 'المتصفح مبيدعمش الكاميرا'));
    }
    /* v2.89.117: الصورة بتتصغر لـ 480 على أي حال — دقة 640 بتدي فريمات أعلى على أغلب الكاميرات */
    var base = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } };
    var pref = Object.assign({ facingMode: { ideal: S.facing } }, base);
    return navigator.mediaDevices.getUserMedia({ video: pref, audio: false }).catch(function (e) {
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw new Error('اتقفل إذن الكاميرا — اسمح بيها من إعدادات المتصفح/الجهاز');
      if (e && e.name === 'NotFoundError') throw new Error('مفيش كاميرا على الجهاز');
      return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    });
  }

  function widen(stream) {
    try {
      var tr = stream.getVideoTracks()[0], c = tr.getCapabilities && tr.getCapabilities();
      if (c && c.zoom) tr.applyConstraints({ advanced: [{ zoom: c.zoom.min }] }).catch(function () {});
    } catch (_) {}
  }

  function attachVideo(stream) {
    widen(stream);
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.autoplay = true;
    v.setAttribute('playsinline', ''); v.srcObject = stream;
    return v.play().catch(function () {}).then(function () {
      return new Promise(function (res) {
        if (v.readyState >= 2) return res(v);
        v.onloadeddata = function () { res(v); };
        setTimeout(function () { res(v); }, 2500);
      });
    });
  }

  /* ---------- نتايج الكشف ---------- */
  function wdist(a, b) { var AR = aspect(); return Math.hypot((a.x - b.x) * AR, a.y - b.y); }

  /* v2.89.101: متتبّع ذكي — كل إيد ليها هوية ثابتة (track)، ويمين/شمال بيتحدد من أدلة متراكمة:
     شكل الإيد (تسمية MediaPipe) + اتصالها بالدراع من الجسم + مكانها (أضعف دليل).
     فالإيد اليمين بتفضل يمين حتى لو عدّت للناحية التانية، ومفيش قلب بسبب فريم غلط. */
  var SWITCH_AT = 0.45;

  function freshPose(t) { return !!(S.P && t - S.P.t < 0.5); }

  /* إيدين متطابقين فوق بعض = نفس الإيد اتكشفت مرتين */
  function dedupe(lms, hd, wl) {
    var out = [];
    for (var i = 0; i < lms.length; i++) {
      var h = hd[i] || {}, d = { lm: lms[i], w: wl && wl[i], label: h.label, score: h.score || 0.5 };
      var dup = out.some(function (o) { var r = Math.max(0.07, wdist(o.lm[0], o.lm[9]) * 0.8); /* v2.89.115: التكرار = الكف والمعصم الاتنين فوق بعض (إيدين متقاطعين مايتحسبوش إيد واحدة) */
        return wdist(o.lm[9], d.lm[9]) < r && wdist(o.lm[0], d.lm[0]) < r * 1.5; });
      if (!dup && out.length < 2) out.push(d);
    }
    return out;
  }

  /* منتصف الجسم (بين الكتفين) أو منتصف الصورة */
  function bodyMid(t) {
    if (!freshPose(t)) return 0.5;
    var a = S.P.lm[11], b = S.P.lm[12];
    return (a && b && a.v >= 0.4 && b.v >= 0.4) ? (a.x + b.x) / 2 : 0.5;
  }

  /* دليل الفريم الحالي: موجب = يمين ، سالب = شمال */
  function evidence(d, t) {
    var w = d.lm[0], v = 0, mid = 0.5;
    if (d.label === 'Left' || d.label === 'Right') {
      var sg = d.label === 'Right' ? 1 : -1;
      if (S.labelFlip > 12) sg = -sg;
      if (S.facing === 'environment') sg = -sg;
      v += sg * clamp(d.score, 0.5, 1);
    }
    if (freshPose(t)) {
      var a = S.P.lm[11], b = S.P.lm[12];
      if (a && b && a.v >= 0.4 && b.v >= 0.4) mid = (a.x + b.x) / 2;
      var dist = function (arm) {
        if (!arm) return null;
        if (arm.w.v >= 0.5) return wdist(w, arm.w);
        return arm.e.v >= 0.5 ? wdist(w, arm.e) * 0.7 + 0.08 : null;
      };
      var dr = dist(S.arms.Right), dl = dist(S.arms.Left);
      if (dr !== null && dl !== null) v += 1.2 * clamp((dl - dr) / 0.15, -1, 1);
      else if (dr !== null && dr < 0.12) v += 0.8;
      else if (dl !== null && dl < 0.12) v -= 0.8;
    }
    return v + 0.12 * clamp((w.x - mid) / 0.3, -1, 1);
  }

  /* معايرة قطبية التسمية: من المواقف الواضحة جداً بس */
  function learnLabel(d, t) {
    if (!freshPose(t) || (d.label !== 'Left' && d.label !== 'Right')) return;
    var R = S.arms.Right, L = S.arms.Left;
    if (!R || !L || R.w.v < 0.7 || L.w.v < 0.7 || R.w.x - L.w.x < 0.2) return;
    var dr = wdist(d.lm[0], R.w), dl = wdist(d.lm[0], L.w), real = null;
    if (dr < 0.1 && dl > 0.3) real = 'Right'; else if (dl < 0.1 && dr > 0.3) real = 'Left';
    if (real) S.labelFlip = clamp(S.labelFlip + (d.label === real ? -1 : 1), -40, 40);
  }

  function armSide(w, t) {
    var R = S.arms.Right, L = S.arms.Left;
    if (!freshPose(t)) return null;
    var end = function (A) {
      if (!A) return 9;
      if (A.w.v >= 0.35) return wdist(w, A.w);
      /* الرسغ مش باين: نمدّ الساعد من الكوع */
      return wdist(w, { x: A.e.x + (A.e.x - A.s.x) * 0.8, y: A.e.y + (A.e.y - A.s.y) * 0.8 });
    };
    var dr = end(R), dl = end(L);
    if (dr < 0.4 && dl - dr > 0.04) return 'Right';
    if (dl < 0.4 && dr - dl > 0.04) return 'Left';
    return null;
  }

  /* المعصم فوق رسغ الدراع ده بوضوح وبعيد عن التاني */
  function armSure(w, side) {
    var A = S.arms[side], B = S.arms[side === 'Right' ? 'Left' : 'Right'];
    return !!(A && A.w.v >= 0.7 && wdist(w, A.w) < 0.1 && (!B || wdist(w, B.w) > 0.3));
  }

  /* يربط كشوفات الفريم بالإيدين المتتبَّعين ويرجّع [{d, tr}] */
  function track(dets, t) {
    S.tracks = S.tracks.filter(function (k) { return t - k.t < HAND_HOLD_S; });
    var pairs = [];
    dets.forEach(function (d, i) {
      S.tracks.forEach(function (tr, j) {
        var dt = Math.min(t - tr.t, 0.15);
        var c = wdist(d.lm[0], { x: tr.x + tr.vx * dt, y: tr.y + tr.vy * dt });
        if (c < Math.min(0.65, 0.35 + Math.hypot(tr.vx, tr.vy) * dt)) pairs.push({ i: i, j: j, c: c });
      });
    });
    pairs.sort(function (a, b) { return a.c - b.c; });
    var usedD = {}, usedT = {}, out = [];
    pairs.forEach(function (p) {
      if (usedD[p.i] || usedT[p.j]) return;
      usedD[p.i] = usedT[p.j] = true;
      out.push({ d: dets[p.i], tr: S.tracks[p.j] });
    });
    dets.forEach(function (d, i) {
      if (usedD[i]) return;
      var tr = { id: ++S.trackId, x: d.lm[0].x, y: d.lm[0].y, vx: 0, vy: 0, t: t, e: null, side: null, age: 0, armN: 0, ok: false };
      S.tracks.push(tr); out.push({ d: d, tr: tr });
    });
    out.forEach(function (o) {
      var tr = o.tr, w = o.d.lm[0], dt = t - tr.t;
      if (dt > 0.001) {
        tr.vx += ((w.x - tr.x) / dt - tr.vx) * 0.5;
        tr.vy += ((w.y - tr.y) / dt - tr.vy) * 0.5;
      }
      tr.x = w.x; tr.y = w.y; tr.t = t; tr.age++;
      var v = evidence(o.d, t);
      learnLabel(o.d, t);
      tr.e = tr.e === null ? v : tr.e + (v - tr.e) * 0.2;
      /* v2.89.117: ربط الدراع لازم يتكرر كذا فريم قبل ما يقلب إيد ثابتة (الجسم أبطأ من الإيد في الحركة السريعة) */
      var real = S.P && t - S.P.t < 0.25 ? armSide(o.d.lm[0], t) : null;
      if (real) {
        if (!tr.side || tr.age <= 6 || real === tr.side) { tr.side = real; tr.e = real === 'Right' ? 1 : -1; tr.armN = 0; }
        else if (++tr.armN >= (armSure(o.d.lm[0], real) ? 3 : 7)) { tr.side = real; tr.e = real === 'Right' ? 1 : -1; tr.armN = 0; }
      } else tr.armN = 0;
      /* v2.89.111: من غير ربط بالدراع: تسمية شكل الإيد المتراكمة هي الأساس (مكان الإيد على الشاشة ما يقلبهاش لما الإيد تعدّي الناحية التانية) */
      if (!tr.side) tr.side = tr.e >= 0 ? 'Right' : 'Left';
      tr.wrong = !real && tr.e * (tr.side === 'Right' ? 1 : -1) < -SWITCH_AT ? (tr.wrong || 0) + 1 : 0;
      if (tr.wrong > (tr.age > 15 ? 8 : 2)) { tr.side = tr.side === 'Right' ? 'Left' : 'Right'; tr.wrong = 0; }
    });
    if (out.length === 2) {
      var s0 = armSide(out[0].d.lm[0], t), s1 = armSide(out[1].d.lm[0], t);
      if (s0 && s0 === s1) {
        var A = S.arms[s0], far = wdist(out[0].d.lm[0], A.w) > wdist(out[1].d.lm[0], A.w) ? 0 : 1;
        if (wdist(out[0].d.lm[9], out[1].d.lm[9]) < 0.18) out.splice(far, 1);
      }
    }
    /* إيدين ظاهرين مع بعض لازم يبقوا واحدة يمين وواحدة شمال */
    if (out.length === 2 && out[0].tr.side === out[1].tr.side && Math.abs(out[0].tr.age - out[1].tr.age) > 10) {
      /* v2.89.117: الإيد القديمة الثابتة تفضل زي ما هي، والجديدة تاخد الناحية التانية */
      var young = out[0].tr.age < out[1].tr.age ? out[0].tr : out[1].tr;
      young.side = young.side === 'Right' ? 'Left' : 'Right';
    } else if (out.length === 2 && out[0].tr.side === out[1].tr.side) {
      var first = (s0 || s1) ? out[0].tr.e >= out[1].tr.e : out[0].d.lm[0].x >= out[1].d.lm[0].x;
      out[0].tr.side = first ? 'Right' : 'Left';
      out[1].tr.side = first ? 'Left' : 'Right';
    }
    return out;
  }

  /* ---------- الإشارات ---------- */
  /* v2.89.117: مسافات 3D (world landmarks) — صباع ناحية الكاميرا مابقاش يتقري مقفول */
  function dist3(H, a, b) {
    if (H.w) { var p = H.w[a], q = H.w[b]; return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); }
    var m = H.lm[a], n = H.lm[b], AR = aspect();
    return Math.hypot((m.x - n.x) * AR, m.y - n.y, ((m.z || 0) - (n.z || 0)) * AR);
  }
  function palm3(d) { return dist3(d, 0, 9) || 1e-6; }
  function pinchRatio(H) { return dist3(H, 4, 8) / (dist3(H, 0, 9) || 1e-6); }

  function readGesture(H, pinched) {
    var lm = H.lm, d = function (a, b) { return dist3(H, a, b); };
    var ext = [[8, 6], [12, 10], [16, 14], [20, 18]].map(function (p) { return d(0, p[0]) > d(0, p[1]) * 1.15; });
    var n = ext.filter(Boolean).length;
    var thumb = d(4, 17) > d(3, 17) * 1.1;
    if (pinched && ext[1] && ext[2] && ext[3]) return 'ok';
    if (pinched && d(0, 8) > d(0, 5) * 1.1) return 'pinch';
    if (n === 0) return (thumb && lm[4].y < lm[5].y - wdist(lm[0], lm[9]) * 0.3) ? 'thumbsUp' : 'fist';
    if (n === 1 && ext[0]) return 'point';
    if (n === 2 && ext[0] && ext[1]) return 'peace';
    if (n === 4) return 'open';
    return 'none';
  }

  /* كشف بعيد عن معصمين الجسم الاتنين = غالباً وهمي (وش أو خلفية) */
  function farFromArms(w, t) {
    var R = S.arms.Right, L = S.arms.Left;
    if (!freshPose(t) || !R || !L || R.w.v < 0.7 || L.w.v < 0.7) return false;
    return wdist(w, R.w) > 0.4 && wdist(w, L.w) > 0.4;
  }

  function isFace(lm, t) {
    if (!freshPose(t)) return false;
    var n = S.P.lm[0], a = S.P.lm[7], b = S.P.lm[8];
    if (!n || n.v < 0.5 || !a || !b) return false;
    if (wdist(lm[9], n) > Math.max(wdist(a, b), 0.08)) return false;
    return ![S.arms.Right, S.arms.Left].some(function (A) { return A && A.w.v >= 0.6 && wdist(lm[0], A.w) < 0.18; });
  }

  function onHands(res) {
    var t = now();
    var dets = dedupe((res && res.multiHandLandmarks) || [], (res && res.multiHandedness) || [], res && res.multiHandWorldLandmarks);
    var got = {}, ids = {};
    var swap = !!S.swap !== !!S.userSwap;
    track(dets, t).forEach(function (o) {
      var tr = o.tr, side = tr.side;
      /* v2.89.115: المقاس بالعمق كمان — إيد صوابعها ناحية الكاميرا كانت بتترمي */
      if (Math.hypot(wdist(o.d.lm[0], o.d.lm[9]), ((o.d.lm[9].z || 0) - (o.d.lm[0].z || 0)) * aspect()) < 0.025) return;
      /* إيد راجعة بعد انقطاع (حركة سريعة): نقبلها فوراً من غير فلتر الكشف الجديد */
      var back = S.H[swap ? (side === 'Left' ? 'Right' : 'Left') : side];
      if (tr.age < 3 && o.d.score < 0.85 && !(back && t - back.t > 0.05)) return;
      /* v2.89.117: فلتر الوش للكشوفات الجديدة بس — إيد متتبَّعة وعدّت قدام الوش ماتختفيش */
      if (!tr.ok && isFace(o.d.lm, t)) return;
      if (!tr.ok && tr.age < 8 && farFromArms(o.d.lm[0], t)) return;
      /* فريم شاذ (حجم الكف اتغير فجأة) يترمي مرة، ولو اتكرر يبقى حقيقي */
      var size = palm3(o.d);
      if (tr.ok && tr.size && (size > tr.size * 1.7 || size < tr.size / 1.7) && !tr.odd) { tr.odd = true; got[swap ? (side === 'Left' ? 'Right' : 'Left') : side] = true; return; }
      tr.odd = false; tr.size = size; tr.ok = true;
      if (swap) side = side === 'Left' ? 'Right' : 'Left';
      var key = 'T' + tr.id, f = filtersFor(key, 63), raw = o.d.lm, lm = new Array(21);
      for (var k = 0; k < 21; k++) {
        var p = raw[k];
        lm[k] = { x: f[3 * k].f(p.x, t), y: f[3 * k + 1].f(p.y, t), z: f[3 * k + 2].f(p.z, t) };
      }
      var wm = null;
      if (o.d.w && o.d.w.length === 21) {
        var fw = filtersFor('W' + tr.id, 63);
        wm = o.d.w.map(function (q, i) { return { x: fw[3 * i].f(q.x, t), y: fw[3 * i + 1].f(q.y, t), z: fw[3 * i + 2].f(q.z, t) }; });
      }
      var hn = { lm: lm, w: wm };
      var pr = pinchRatio(hn);
      tr.pinched = tr.pinched ? pr < 0.45 : pr < 0.3;     /* دخول وخروج بحدين مختلفين = مفيش رعشة */
      var g = readGesture(hn, tr.pinched);
      if (g === tr.gNext) tr.gN++; else { tr.gNext = g; tr.gN = 1; }
      if (tr.gN >= 3 || !tr.gesture) tr.gesture = g;
      got[side] = true; ids[tr.id] = side;
      S.H[side] = {
        side: side, lm: lm, w: wm, t: t, id: tr.id, score: o.d.score, gesture: tr.gesture, pinched: tr.pinched,
        vel: { x: tr.vx, y: tr.vy },
        confidence: r3(clamp(Math.abs(tr.e), 0, 1) * clamp(tr.age / 6, 0, 1))
      };
    });
    ['Left', 'Right'].forEach(function (s) {
      var H = S.H[s];
      if (got[s] || !H) return;
      /* نفس الإيد اتنقلت للناحية التانية، أو عدّت مدة الانتظار */
      if ((ids[H.id] && ids[H.id] !== s) || t - Math.max(H.t, H.armT || 0) > holdFor(s, H)) { S.H[s] = null; return; }
      if (t - Math.max(H.t, H.armT || 0) > 0.15) H.vel = { x: 0, y: 0 };      /* إيد متثبتة: من غير سرعة (مفيش رمي بالغلط) */
    });
    for (var key in S.filters) {
      var c0 = key.charAt(0);
      if ((c0 === 'T' || c0 === 'W') && !S.tracks.some(function (k) { return c0 + k.id === key; })) dropFilters(key);
    }
    S.fpsN++;
    if (!S.fpsT) S.fpsT = t;
    if (t - S.fpsT >= 1) { S.fps = S.fpsN / (t - S.fpsT); S.fpsN = 0; S.fpsT = t; }
    updatePreviewLabel();
    if (S.previewOn && !S.previewHidden && S.video && t - (S.drawnAt || 0) >= 0.05) { S.drawnAt = t; drawPreview(S.video); }
    emit('hands');
  }

  function onPose(res) {
    var t = now();
    var raw = res && res.poseLandmarks;
    if (!raw || !raw.length) {
      if (S.P && t - S.P.t > POSE_LOST_S) { S.P = null; S.head = null; dropFilters('P'); dropFilters('PW'); }
      emit('pose');
      return;
    }
    var f = filtersFor('P', 99), lm = new Array(33);
    for (var k = 0; k < 33; k++) {
      var p = raw[k] || { x: 0, y: 0, z: 0, visibility: 0 };
      lm[k] = { x: f[3 * k].f(p.x, t), y: f[3 * k + 1].f(p.y, t), z: f[3 * k + 2].f(p.z, t), v: p.visibility || 0 };
    }
    var rw = res.poseWorldLandmarks, wm = null;
    if (rw && rw.length === 33) {
      var fw = filtersFor('PW', 99);
      wm = rw.map(function (q, i) { return { x: fw[3 * i].f(q.x, t), y: fw[3 * i + 1].f(q.y, t), z: fw[3 * i + 2].f(q.z, t) }; });
    }
    S.P = { lm: lm, w: wm, t: t };
    buildArms(lm);
    followArms(t);
    updateHead(lm, t);
    emit('pose');
  }

  /* v2.89.98: سلسلة الدراع بترتيب الكتفين في الصورة (اليمين = اللي x بتاعه أكبر) مش بأرقام الـ pose اللي ممكن تتبدّل */
  function buildArms(lm) {
    var a = lm[11], b = lm[12];
    var okA = a && a.v >= 0.4, okB = b && b.v >= 0.4;
    if (okA && okB && Math.abs(a.x - b.x) > 0.04) S.poseRight12 = b.x > a.x;
    var out = { Left: null, Right: null };
    [[11, 13, 15], [12, 14, 16]].forEach(function (g) {
      var s0 = lm[g[0]], e0 = lm[g[1]], w0 = lm[g[2]];
      if (!s0 || !e0 || !w0 || s0.v < 0.4 || e0.v < 0.4) return;
      var isRight = (g[0] === 12) === S.poseRight12;
      /* كتف واحد بس باين: مكانه بالنسبة للأنف هو اللي يحدد */
      if (!(okA && okB) && lm[0] && lm[0].v >= 0.5) isRight = s0.x > lm[0].x;
      out[isRight ? 'Right' : 'Left'] = { s: s0, e: e0, w: w0, i: g };
    });
    S.arms = out;
  }
  /* v2.89.119: الإيد ضاعت (حركة سريعة/مغبشة) بس رسغ الدراع لسه باين → الإيد بتمشي معاه بآخر شكل ليها */
  function followArms(t) {
    var swapped = !!S.swap !== !!S.userSwap;
    ['Left', 'Right'].forEach(function (s) {
      var H = S.H[s];
      if (!H || t - H.t < 0.12) return;
      var A = S.arms[swapped ? (s === 'Left' ? 'Right' : 'Left') : s];
      if (!A || A.w.v < 0.5) return;
      var dx = A.w.x - H.lm[0].x, dy = A.w.y - H.lm[0].y;
      var dt = Math.max(t - Math.max(H.t, H.armT || 0), 0.03);
      H.lm = H.lm.map(function (p) { return { x: p.x + dx, y: p.y + dy, z: p.z }; });
      H.vel = dt < 0.3 ? { x: dx / dt, y: dy / dt } : { x: 0, y: 0 };
      H.armT = t;
      /* الـ track يمشي معاها عشان لما الإيد ترجع تتعرف إنها هي هي */
      S.tracks.forEach(function (k) { if (k.id === H.id) { k.x = A.w.x; k.y = A.w.y; k.t = t; k.vx = H.vel.x; k.vy = H.vel.y; } });
    });
  }

  function getArm(side) {
    if (!S.P || now() - S.P.t > POSE_LOST_S) return null;
    var key = isLeftName(side) ? 'Left' : 'Right', H = S.H[key];
    /* زر ⇄ لازم يقلب الدراع مع الإيد، مش الإيد لوحدها */
    var A = S.arms[(!!S.swap !== !!S.userSwap) ? (key === 'Left' ? 'Right' : 'Left') : key];
    if (!A) return null;
    if (H && now() - H.t < 0.2) {
      var hw = getHand(key).lm[0];
      A = { s: A.s, e: A.e, i: A.i, w: { x: hw.x, y: hw.y, z: A.w.z, v: Math.max(A.w.v, 0.9) } };
    }
    return A;
  }

  /* الراس: من الأنف والودنين. yaw موجب = لف لناحية يمين اللاعب (مع تعويض المرايا) */
  function updateHead(lm, t) {
    var nose = lm[0], el = lm[7], er = lm[8];
    if (!nose || !el || !er || nose.v < 0.5 || el.v < 0.3 || er.v < 0.3) { S.head = null; return; }
    var AR = aspect();
    var dx = er.x - el.x, dy = er.y - el.y;
    var span = Math.hypot(dx * AR, dy);
    if (span < 0.02) { S.head = null; return; }
    var mx = (el.x + er.x) / 2, my = (el.y + er.y) / 2;
    var yawRaw = -((nose.x - mx) * AR) / span;
    var pitchRaw = (nose.y - my) / span;
    var rollRaw = Math.atan2(dy, dx * AR);
    if (S.calibN < CALIB_FRAMES) {
      S.calibN++;
      var c = S.calib || (S.calib = { yaw: 0, pitch: 0, roll: 0, n: 0 });
      c.yaw += yawRaw; c.pitch += pitchRaw; c.roll += rollRaw; c.n++;
      if (c.n >= CALIB_FRAMES) {
        S.neutral = { yaw: c.yaw / c.n, pitch: c.pitch / c.n, roll: c.roll / c.n };
        S.calib = null;
      }
    }
    var yaw = (yawRaw - S.neutral.yaw) * 2.2;
    var pitch = (pitchRaw - S.neutral.pitch) * 2.2;
    var roll = rollRaw - S.neutral.roll;
    var f = filtersFor('head', 3);
    S.head = {
      ok: true, t: t,
      x: nose.x, y: nose.y,
      yaw: clamp(f[0].f(yaw, t), -1.5, 1.5),
      pitch: clamp(f[1].f(pitch, t), -1.2, 1.2),
      roll: clamp(f[2].f(roll, t), -1, 1)
    };
  }

  function holdFor(side, H) {
    if (H.near === undefined) {
      var O = S.H[side === 'Right' ? 'Left' : 'Right'];
      H.near = !!(O && Math.abs(O.t - H.t) < 0.3 && wdist(O.lm[9], H.lm[9]) < HAND_NEAR);
    }
    return H.near ? HAND_HOLD_NEAR_S : HAND_HOLD_S;
  }

  /* لو الكشف فات فريم أو اتنين: بنكمّل الحركة بالتوقّع (بحد أقصى 0.12 ثانية) */
  function getHand(side) {
    if (!side) return null;
    var key = isLeftName(side) ? 'Left' : 'Right', H = S.H[key];
    var D = S.shown || (S.shown = {});
    if (!H) { D[key] = null; return null; }
    var t = now(), age = t - Math.max(H.t, H.armT || 0);
    if (age > holdFor(key, H)) { D[key] = null; return null; }
    /* v2.89.111: تنعيم مع كل فريم رسم + توقّع بسيط، بدل قفزات على سرعة الكاميرا */
    var c = D[key];
    if (c && c.id === H.id && t - c.t < 0.004) return c.out;
    /* v2.89.117: السرعة الصغيرة = اهتزاز، مانتوقعش منها. والحركة السريعة تتابع فوراً */
    var sp = Math.hypot(H.vel.x, H.vel.y), go = clamp((sp - 0.08) / 0.4, 0, 1);
    var k = Math.min(age, 0.07) * go, ox = H.vel.x * k, oy = H.vel.y * k;
    var a = c && c.id === H.id && t - c.t < 0.2 ? 1 - Math.exp(-(t - c.t) * (20 + 45 * go)) : 1;
    var lm = H.lm.map(function (p, i) {
      var q = a < 1 ? c.out.lm[i] : p;
      return { x: q.x + (p.x + ox - q.x) * a, y: q.y + (p.y + oy - q.y) * a, z: q.z + (p.z - q.z) * a };
    });
    var out = Object.assign({}, H, { lm: lm, predicted: t - H.t > 0.045 });
    D[key] = { id: H.id, t: t, out: out };
    return out;
  }

  /* ---------- حلقات المعالجة المستقلة (كل مكتبة بسرعتها) ---------- */
  function nextVideoFrame(v) {
    return new Promise(function (res) {
      var done = false;
      var fin = function () { if (!done) { done = true; res(); } };
      try { if (v && v.requestVideoFrameCallback) v.requestVideoFrameCallback(fin); } catch (_) {}
      setTimeout(fin, 33);
    });
  }

  function nextRender() {
    return new Promise(function (res) {
      var done = false, fin = function () { if (!done) { done = true; res(); } };
      try { global.requestAnimationFrame(fin); } catch (_) {}
      setTimeout(fin, 40);
    });
  }

  /* لو الإيد بتاخد وقت طويل: نخفف موديل الجسم الأول، وبعدين الإيد */
  function autoTune() {
    var h = S.hands;
    if (!h || h.count < 20 || h.count - (S.tunedAt || 0) < 30) return;
    if (h.ms > 45 && !S.litePose && CFG.poseComplexity) { S.litePose = true; S.tunedAt = h.count; S.pose.setComplexity(0); }
    else if (h.ms > 65 && !S.liteHands && CFG.handsComplexity) { S.liteHands = true; S.tunedAt = h.count; h.setComplexity(0); }
  }

  function pump(sv, size) {
    if (sv.pumping) return;
    sv.pumping = true;
    (async function () {
      var lastVT = -1;
      try {
        while (S.running && S.video) {
          var v = S.video;
          if (v.readyState < 2 || v.currentTime === lastVT) { await nextVideoFrame(v); continue; }
          lastVT = v.currentTime;
          var t0 = performance.now();
          try {
            var bmp = await createImageBitmap(v, { resizeWidth: aspect() >= 1 ? size[0] : Math.round(size[0] * aspect()), resizeHeight: aspect() >= 1 ? Math.round(size[0] / aspect()) : size[0], resizeQuality: 'medium' });
            var s0 = performance.now();
            await sv.send(bmp);
            var cost = performance.now() - s0;
            sv.ms = sv.ms ? sv.ms + (cost - sv.ms) * 0.08 : cost;
            sv.count = (sv.count || 0) + 1;
            if (sv.kind === 'hands') autoTune();
            await nextRender();                       /* v2.89.117: اللعبة تاخد فريم رسم بين كل تعرف والتاني */
            if (sv.kind === 'pose') {                 /* الجسم أبطأ من الإيد: نديه وقت أقل عشان الإيد تبقى أسلس */
              var lost = (S.H.Left && now() - S.H.Left.t > 0.12) || (S.H.Right && now() - S.H.Right.t > 0.12);
              var every = lost ? 0 : clamp(sv.ms * 3, MOBILE ? 90 : 66, 160);   /* إيد ضايعة: الجسم يشتغل بأقصى سرعة عشان يلاحقها */
              await sleep(Math.max(0, every - (performance.now() - t0)));
            }
          } catch (e) {
            if (!S.errLogged) { S.errLogged = true; console.warn('[motion] ' + sv.kind, e); }
            await sleep(80);
          }
        }
      } finally {
        sv.pumping = false;
      }
    })();
  }

  /* ---------- المعاينة (صغيرة) + زر إخفاء/إظهار ---------- */
  var HIDE_KEY = 'hawa_motion_preview_hidden', SWAP_KEY = 'hawa_motion_swap_v2';  /* مفتاح جديد: يلغي أي قلب قديم متحفظ */
  try { S.userSwap = localStorage.getItem(SWAP_KEY) === '1'; } catch (_) {}
  try { S.previewHidden = localStorage.getItem(HIDE_KEY) === '1'; } catch (_) {}
  S.camOff = false;   /* الإغلاق منفصل عن الإخفاء */

  function ensurePreview() {
    if (S.preview) return S.preview;
    var host = document.body || document.documentElement;
    /* الصندوق: عرض يتناسب مع الشاشة (موبايل) وارتفاع 4:3، ومع safe-area */
    var box = document.createElement('div');
    box.id = 'hawaMotionPreview';
    box.setAttribute('style', 'position:fixed;right:calc(10px + env(safe-area-inset-right,0px));top:calc(54px + env(safe-area-inset-top,0px));' +
      'width:clamp(150px,34vw,300px);max-height:45vh;aspect-ratio:4/3;z-index:2147483000;' +
      'border-radius:12px;overflow:hidden;background:#000;box-shadow:0 4px 18px rgba(0,0,0,.45);' +
      'border:1px solid rgba(255,255,255,.2);pointer-events:none;display:none;');
    var cv = document.createElement('canvas');
    cv.width = 640; cv.height = 480;
    cv.setAttribute('style', 'width:100%;height:100%;display:block;');
    var lbl = document.createElement('div');
    lbl.setAttribute('style', 'position:absolute;left:0;right:0;bottom:0;padding:2px 4px;font:700 clamp(10px,2.6vw,13px)/1.6 Cairo,Tahoma,sans-serif;' +
      'color:#fff;background:rgba(0,0,0,.55);direction:rtl;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;');
    box.appendChild(cv); box.appendChild(lbl);
    Node.prototype.appendChild.call(host, box);

    /* شريط أزرار الكاميرا (فوق على اليمين): إغلاق/تفعيل · إخفاء/إظهار · تبديل يمين وشمال */
    var bar = document.createElement('div');
    bar.id = 'hawaMotionBar';
    bar.setAttribute('style', 'position:fixed;right:calc(10px + env(safe-area-inset-right,0px));top:calc(10px + env(safe-area-inset-top,0px));' +
      'z-index:2147483001;display:none;gap:6px;direction:rtl;flex-wrap:wrap;justify-content:flex-start;max-width:calc(100vw - 20px);pointer-events:none;');
    var stopEv = function (e) { try { e.stopPropagation(); } catch (_) {} };
    var mk = function (id, fn) {
      var b = document.createElement('button');
      b.id = id; b.type = 'button';
      b.setAttribute('style', 'width:38px;height:38px;min-width:38px;margin:0;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;border:1px solid rgba(255,255,255,.35);' +
        'background:rgba(20,20,28,.78);color:#fff;font:700 17px/1 sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.45);' +
        'cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;');
      ['pointerdown', 'touchstart', 'mousedown', 'pointerup', 'touchend', 'mouseup'].forEach(function (n) { b.addEventListener(n, stopEv, { passive: true }); });
      b.addEventListener('click', function (e) {
        try { e.stopPropagation(); e.preventDefault(); b.blur(); } catch (_) {}
        fn();
      });
      bar.appendChild(b);
      return b;
    };
    S.powerBtn = mk('hawaMotionPower', function () { if (S.camOff) openByUser(); else closeByUser(); });
    S.hideBtn = mk('hawaMotionToggle', function () { setPreviewHidden(!S.previewHidden); });
    S.swapBtn = mk('hawaMotionSwap', swapByUser);
    iconBtn(S.swapBtn, '⇄', 'تبديل يمين / شمال');
    Node.prototype.appendChild.call(host, bar);

    S.preview = box; S.previewCv = cv; S.previewLbl = lbl; S.bar = bar;
    refreshButtons();
    return box;
  }

  /* رمز بس على الشاشة، والاسم بيظهر عند الوقوف بالماوس (ولقارئ الشاشة) */
  function iconBtn(b, icon, name) { b.textContent = icon; b.title = name; b.setAttribute('aria-label', name); }

  function refreshButtons() {
    if (!S.bar) return;
    iconBtn(S.powerBtn, S.camOff ? '▶' : '✖', S.camOff ? 'تفعيل الكاميرا' : 'إغلاق الكاميرا');
    S.powerBtn.style.background = S.camOff ? 'rgba(24,128,70,.92)' : 'rgba(170,40,50,.88)';
    iconBtn(S.hideBtn, S.previewHidden ? '👁' : '🙈', S.previewHidden ? 'إظهار الكاميرا' : 'إخفاء الكاميرا');
    S.hideBtn.style.display = S.camOff ? 'none' : 'flex';
    S.swapBtn.style.display = S.camOff ? 'none' : 'flex';
  }

  var noteTimer = 0;
  function note(msg) {
    var n = document.getElementById('hawaMotionNote');
    if (!n) {
      n = document.createElement('div');
      n.id = 'hawaMotionNote';
      n.setAttribute('role', 'status');
      n.setAttribute('style', 'position:fixed;left:50%;top:calc(62px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147483002;' +
        'padding:9px 18px;border-radius:12px;background:rgba(20,20,28,.92);color:#fff;font:700 15px Cairo,Tahoma,sans-serif;direction:rtl;' +
        'white-space:nowrap;pointer-events:none;');
      (document.body || document.documentElement).appendChild(n);
    }
    n.textContent = msg;
    n.style.display = 'block';
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { n.style.display = 'none'; }, 2200);
  }

  function swapByUser() {
    S.userSwap = !S.userSwap;
    try { localStorage.setItem(SWAP_KEY, S.userSwap ? '1' : '0'); } catch (_) {}
    S.H = { Left: null, Right: null };
    note(S.userSwap ? '⇄ تم تبديل الاتجاه (يمين ↔ شمال)' : '⇄ تم تبديل الاتجاه (رجع للوضع العادي)');
  }

  /* إغلاق: الكاميرا نفسها بتقف (اللمبة بتطفي) ومابتفتحش تاني غير بزر التفعيل */
  function closeByUser() {
    S.camOff = true;
    stop(true);
    setStatus('off', '');
    updatePreviewLabel();
    note('تم إغلاق الكاميرا');
  }

  function openByUser() {
    S.camOff = false;
    S.previewHidden = false;
    try { localStorage.setItem(HIDE_KEY, '0'); } catch (_) {}
    refreshButtons();
    start();
    note('تم تفعيل الكاميرا');
  }

  /* إخفاء: من الشاشة بس — الكاميرا والتتبع شغالين */
  function setPreviewHidden(hide) {
    S.previewHidden = !!hide;
    try { localStorage.setItem(HIDE_KEY, S.previewHidden ? '1' : '0'); } catch (_) {}
    refreshButtons();
    updatePreviewLabel();
  }

  function updatePreviewLabel() {
    if (!S.previewLbl) return;
    var t;
    if (S.status === 'loading') t = 'الكاميرا بتتحمّل…';
    else if (S.status === 'error') t = '⚠ ' + S.msg;
    else if (S.status === 'running') t = 'إيد يمين ' + (S.H.Right ? '✔' : '—') + '  شمال ' + (S.H.Left ? '✔' : '—') + '  جسم ' + (S.P ? '✔' : '—') + '  ' + Math.round(S.fps) + 'fps';
    else t = '';
    S.previewLbl.textContent = t;
    var active = (S.previewOn || S.camOff) && (S.status === 'running' || S.status === 'loading' || S.status === 'error' || S.status === 'off');
    if (S.preview) S.preview.style.display = (active && !S.camOff && !S.previewHidden) ? 'block' : 'none';
    if (S.bar) S.bar.style.display = active ? 'flex' : 'none';
    refreshButtons();
  }

  var HAND_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  function drawPreview(v) {
    var cv = S.previewCv; if (!cv || !S.previewOn || S.previewHidden) return;
    var hh = Math.round(cv.width / aspect());
    if (cv.height !== hh) { cv.height = hh; if (S.preview) S.preview.style.aspectRatio = String(aspect()); }
    var g = cv.getContext('2d'); var W = cv.width, Hh = cv.height;
    g.save();
    g.translate(W, 0); g.scale(-1, 1);
    try { g.drawImage(v, 0, 0, W, Hh); } catch (_) {}
    g.restore();
    g.lineWidth = 4; g.lineCap = 'round';
    ['Left', 'Right'].forEach(function (s) {
      var H = S.H[s]; if (!H) return;
      g.strokeStyle = s === 'Right' ? '#7CFC9A' : '#7FC8FF';
      g.fillStyle = g.strokeStyle;
      HAND_LINKS.forEach(function (ln) {
        var a = H.lm[ln[0]], b = H.lm[ln[1]];
        g.beginPath(); g.moveTo(a.x * W, a.y * Hh); g.lineTo(b.x * W, b.y * Hh); g.stroke();
      });
      H.lm.forEach(function (pt) { g.beginPath(); g.arc(pt.x * W, pt.y * Hh, 5, 0, Math.PI * 2); g.fill(); });
      var tag = s === 'Right' ? 'يمين' : 'شمال';
      var tx = clamp(H.lm[0].x * W, 55, W - 55), ty = clamp(H.lm[0].y * Hh + 34, 26, Hh - 60);
      g.font = 'bold 32px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(tx - 52, ty - 22, 104, 44);
      g.fillStyle = s === 'Right' ? '#7CFC9A' : '#7FC8FF'; g.fillText(tag, tx, ty);
    });
    ['Left', 'Right'].forEach(function (s) {
      var A = getArm(s); if (!A) return;
      g.strokeStyle = s === 'Right' ? '#7CFC9A' : '#7FC8FF';
      g.beginPath(); g.moveTo(A.s.x * W, A.s.y * Hh); g.lineTo(A.e.x * W, A.e.y * Hh);
      if (A.w.v >= 0.4) g.lineTo(A.w.x * W, A.w.y * Hh);
      g.stroke();
    });
    if (S.P) {
      g.fillStyle = '#FFD479';
      [0, 11, 12].forEach(function (i) { var q = S.P.lm[i]; if (q.v > 0.4) { g.beginPath(); g.arc(q.x * W, q.y * Hh, 3, 0, Math.PI * 2); g.fill(); } });
    }
  }

  function setPreview(on) {
    S.previewOn = !!on;
    if (S.previewOn) ensurePreview();
    updatePreviewLabel();
  }

  /* ---------- التشغيل / الإيقاف ---------- */
  function start(opt) {
    opt = opt || {};
    setPreview(opt.preview == null ? true : !!opt.preview);
    if (opt.facing) S.facing = opt.facing === 'environment' ? 'environment' : 'user';
    if (opt.swap != null) S.swap = !!opt.swap;
    if (S.running) return Promise.resolve(true);
    if (S.starting) return S.starting;
    if (S.camOff) { ensurePreview(); setStatus('off', ''); updatePreviewLabel(); return Promise.resolve(false); }

    var gen = ++S.gen;                       /* لو اتعمل stop() أثناء التحميل الرقم بيتغير والتشغيل بيتلغي */
    var alive = function () { return gen === S.gen; };
    var cancelled = function () { var e = new Error('cancelled'); e.cancelled = true; return e; };
    setStatus('loading', 'بنجهّز الكاميرا…');
    if (S.previewOn) ensurePreview();
    var p = openCamera()
      .then(function (stream) {
        if (!alive()) {                      /* اللاعب خرج قبل ما الكاميرا تفتح: اقفلها فوراً */
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
          throw cancelled();
        }
        S.stream = stream;
        var track = stream.getVideoTracks()[0];
        if (track) track.onended = function () { if (S.stream === stream) { stop(true); setStatus('error', 'الكاميرا اتقفلت'); } };
        return attachVideo(stream);
      })
      .then(function (video) {
        if (!alive()) { try { video.srcObject = null; } catch (_) {} throw cancelled(); }
        S.video = video;
        setStatus('loading', 'بنحمّل نماذج التعرف…');
        return ensureSolvers();
      })
      .then(function () {
        if (!alive()) throw cancelled();
        S.running = true;
        S.errLogged = false;
        S.calib = null; S.calibN = 0;
        setStatus('running', '');
        pump(S.hands, CFG.handsSize);
        pump(S.pose, CFG.poseSize);
        return true;
      })
      .catch(function (e) {
        if (e && e.cancelled) { return false; }
        var m = (e && e.message) ? e.message : String(e);
        if (alive()) { stop(true); setStatus('error', m); }
        console.warn('[motion] start', e);
        return false;
      })
      .then(function (ok) { if (S.starting === p) S.starting = null; return ok; });
    S.starting = p;
    return p;
  }

  function stop(keepStatus) {
    S.gen++;                                 /* يلغي أي start() لسه بيحمّل */
    S.starting = null;
    S.running = false;
    if (S.stream) { try { S.stream.getTracks().forEach(function (t) { t.onended = null; t.stop(); }); } catch (_) {} S.stream = null; }
    if (S.video) { try { S.video.pause(); } catch (_) {} try { S.video.srcObject = null; } catch (_) {} S.video = null; }
    S.H = { Left: null, Right: null }; S.tracks = []; S.P = null; S.head = null;
    S.filters = {}; S.limbOut = null; S.arms = { Left: null, Right: null }; S.prevPitch = { Left: 0, Right: 0 };
    if (S.previewCv) { try { S.previewCv.getContext('2d').clearRect(0, 0, S.previewCv.width, S.previewCv.height); } catch (_) {} }
    if (!keepStatus) setStatus('idle', '');
    if (S.preview) S.preview.style.display = 'none';
    if (S.bar && !keepStatus) S.bar.style.display = 'none';
  }

  /* شبكة أمان: أي خروج من الصفحة/الـ iframe يقفل الكاميرا */
  try {
    global.addEventListener('pagehide', function () { stop(); });
    global.addEventListener('beforeunload', function () { stop(); });
  } catch (_) {}

  /* مزامنة الأطراف أونلاين: السكربت بيحط الزوايا، والمحرك بيبعتها مع حالة اللاعب */
  function syncLimbs(obj) {
    if (!obj || typeof obj !== 'object') { S.limbOut = null; return; }
    var out = {};
    for (var k in obj) {
      var v = obj[k];
      if (Array.isArray(v) && v.length) out[k] = [r3(v[0]), r3(v[1]), r3(v[2] || 0)];
    }
    S.limbOut = out; S.limbAt = now();
  }
  function limbsOut() {
    if (!S.limbOut || !S.limbSync) return null;
    if (now() - S.limbAt > LIMB_STALE_S) return null;
    return S.limbOut;
  }

  /* زاوية الدراع اللي بتتبع الإيد: 0 = الإيد على مستوى الكتف، π/2 = فوق الكتف، سالب = تحت */
  function armLift(side) {
    var H = getHand(side);
    var A = getArm(side);
    if (!H || !A) return null;
    var sh = A.s;
    if (!sh || sh.v < 0.4) return null;
    var w = H.lm[0];
    var dx = (w.x - sh.x) * aspect(), dy = (w.y - sh.y);
    if (Math.hypot(dx, dy) < 0.02) return 0;
    return Math.atan2(-dy, Math.abs(dx));
  }

  /* زوايا الدراع الكاملة من الجسم (كتف ← كوع ← رسغ) بمحاور المحرك (ترتيب Euler = XYZ):
     الاتجاه المطلوب للدراع = (sin(spread), -cos(spread)·cos(pitch), -cos(spread)·sin(pitch))
     pitch  = rx  (سالب = الدراع للأمام، 0 = نازل، ±π = فوق الراس)  — متفكّك بدون قفزات (unwrap)
     spread = rz  للدراع اليمين، ولـ lArm استخدم -spread (أو الحقل rz الجاهز) — موجب = بعيد عن الجسم
     bend   = ثني الساعد 0..π (استخدمه سالب في rx بتاع Forearm)
     dir    = اتجاه الدراع [يمين، فوق، أمام] */
  function armAngles(side) {
    var A = getArm(side); if (!A) return null;
    var left = isLeftName(side), key = left ? 'Left' : 'Right';
    var s = A.s, e = A.e, w = A.w;
    var AR = aspect();
    function vec(p, q) { return [(q.x - p.x) * AR, -(q.y - p.y), -(q.z - p.z) * AR]; }
    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1e-6; return [v[0] / l, v[1] / l, v[2] / l]; }
    var u = norm(vec(s, e));
    var out = left ? -u[0] : u[0];
    var pitch = Math.atan2(-u[2], -u[1]);
    var prev = S.prevPitch[key];
    while (pitch - prev > Math.PI) pitch -= 2 * Math.PI;
    while (pitch - prev < -Math.PI) pitch += 2 * Math.PI;
    S.prevPitch[key] = pitch;
    var spread = Math.asin(clamp(out, -1, 1));
    var res = {
      pitch: r3(pitch), spread: r3(spread),
      rx: r3(pitch), rz: r3(left ? -spread : spread),
      dir: [r3(u[0]), r3(u[1]), r3(u[2])],
      bend: 0
    };
    if (w.v >= 0.4) {
      var fv = norm(vec(e, w));
      res.bend = r3(Math.acos(clamp(u[0] * fv[0] + u[1] * fv[1] + u[2] * fv[2], -1, 1)));
    }
    return res;
  }

  /* ثني الصوابع: لكل صباع 3 زوايا (من المفصل الأول للتالت). 0 = مفرود، موجب/سالب = ثني */
  var FINGER_CHAINS = {
    thumb: [0, 1, 2, 3, 4], index: [0, 5, 6, 7, 8], middle: [0, 9, 10, 11, 12],
    ring: [0, 13, 14, 15, 16], pinky: [0, 17, 18, 19, 20]
  };
  function fingers(side) {
    var H = getHand(side); if (!H) return null;
    var lm = H.lm, AR = aspect(), out = {};
    Object.keys(FINGER_CHAINS).forEach(function (name) {
      var ch = FINGER_CHAINS[name];
      var pts = ch.map(function (i) { return { x: lm[i].x * AR, y: lm[i].y }; });
      var a = [];
      for (var j = 1; j <= 3; j++) {
        var ax = pts[j].x - pts[j - 1].x, ay = pts[j].y - pts[j - 1].y;
        var bx = pts[j + 1].x - pts[j].x, by = pts[j + 1].y - pts[j].y;
        a.push(clamp(Math.atan2(ax * by - ay * bx, ax * bx + ay * by), -2.2, 2.2));
      }
      out[name] = a;
    });
    return out;
  }

  /* فتح الإيد 0..1 (0 = قبضة، 1 = مفرودة) */
  function openness(side) {
    var H = getHand(side); if (!H) return null;
    var s = dist3(H, 0, 9) || 1e-6, sum = 0;
    [8, 12, 16, 20].forEach(function (i) { sum += dist3(H, 0, i) / s; });
    return clamp((sum / 4 - 1.0) / 0.9, 0, 1);
  }
  /* قرص الإيد: مسافة الإبهام لطرف السبابة (0 = لامسين) */
  function pinch(side) {
    var H = getHand(side); if (!H) return null;
    var d = pinchRatio(H);
    return { dist: r3(d), pinched: !!H.pinched };
  }

  /* إعادة معايرة وضع الراس الطبيعي (الراس مستقيمة قدام الكاميرا) */
  function calibrate() {
    S.calib = null; S.calibN = 0; S.neutral = { yaw: 0, pitch: 0, roll: 0 };
  }

  /* ================= VR (v2.89.115): دراع + ساعد + معصم 3 محاور + صوابع + إبهام =================
     كل الحسابات في فراغ الشخصية: X = شمال الشخصية، Y = فوق، Z = قدام (وشها).
     يمين اللاعب الحقيقي = مفاصل 'l' (rig.AL) ، وشماله = مفاصل 'r' (rig.AR). */
  var VFING = ['index', 'middle', 'ring', 'pinky'];
  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vmul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vcross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function vlen(a) { return Math.hypot(a[0], a[1], a[2]); }
  function vnorm(a) { var l = vlen(a) || 1e-6; return [a[0] / l, a[1] / l, a[2] / l]; }
  function vperp(a, axis) { return vsub(a, vmul(axis, vdot(a, axis))); }
  function vang(a, b) { return Math.acos(clamp(vdot(vnorm(a), vnorm(b)), -1, 1)); }

  /* دراع بالـ IK لما الكوع أو الجسم مش باين (قاعد قريب من الكاميرا) */
  function ikArm(side, H, A) {
    var AR = aspect(), lm = H.lm, sx = side === 'Right' ? 1 : -1;
    var palmLen = Math.hypot((lm[9].x - lm[0].x) * AR, lm[9].y - lm[0].y, (lm[9].z - lm[0].z) * AR);
    var hasS = A && A.s && A.s.v >= 0.5;
    var s = hasS ? A.s : { x: 0.5 + sx * 0.2, y: 0.74 };
    var reach = clamp(palmLen * 6.2, 0.3, 1.2);
    var x = -(lm[0].x - s.x) * AR / reach, y = -(lm[0].y - s.y) / reach;
    var z = Math.sqrt(Math.max(0.04, 0.75 - x * x - y * y));
    var L1 = 0.27, L2 = 0.26, T = vmul([x, y, z], L1 + L2), d = clamp(vlen(T), 0.1, L1 + L2 - 0.004), dir = vnorm(T);
    var out = side === 'Right' ? -1 : 1;
    var pole = vnorm(vperp([out * 0.6, -1, -0.45], dir));
    var ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
    var el = vadd(vmul(dir, L1 * ca), vmul(pole, L1 * sa));
    return { u: vnorm(el), f: vnorm(vsub(vmul(dir, d), el)), ik: true };
  }

  function armDirs(side, H) {
    var A = getArm(side), AR = aspect();
    var seen = S.elbowSeen || (S.elbowSeen = {}), need = seen[side] ? 0.35 : 0.6;
    var ok = !!A && A.s.v >= need && A.e.v >= need && (!!H || A.w.v >= 0.5);
    seen[side] = ok;
    if (!ok) return H ? ikArm(side, H, A) : null;
    var V = function (p) { return [-p.x * AR, -p.y, -p.z * AR]; };
    var W = S.P.w, a, b, c;
    if (W && A.i && (A.w.v >= 0.5)) {
      var Vw = function (p) { return [-p.x, -p.y, -p.z]; };
      a = Vw(W[A.i[0]]); b = Vw(W[A.i[1]]); c = Vw(W[A.i[2]]);
    } else { a = V(A.s); b = V(A.e); c = V(A.w); }
    return { u: vnorm(vsub(b, a)), f: vnorm(vsub(c, b)), ik: false };
  }

  /* اتجاه الكف وزوايا الصوابع من نقاط الإيد ثلاثية الأبعاد */
  function handShape(side, H) {
    var AR = aspect();
    var P = H.w ? H.w.map(function (p) { return [-p.x, -p.y, -p.z]; })
                : H.lm.map(function (p) { return [-p.x * AR, -p.y, -p.z * AR]; });
    var d = vnorm(vsub(P[9], P[0]));
    var n = vcross(vsub(P[5], P[0]), vsub(P[17], P[0]));
    if (side === 'Left') n = vmul(n, -1);
    n = vnorm(vperp(n, d));
    /* محاور الإيد: Y = عكس اتجاه الصوابع ، Z = ضهر الكف ، X = Y × Z */
    var Y = vmul(d, -1), Z = vmul(n, -1), X = vcross(Y, Z);
    var loc = function (v) { return [vdot(v, X), vdot(v, Y), vdot(v, Z)]; };
    var flexOf = function (v) { return Math.atan2(-v[2], -v[1]); };
    var splayOf = function (v) { return Math.atan2(v[0], Math.hypot(v[1], v[2])); };
    var fingers = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].map(function (c) {
      var m = loc(vsub(P[c[0]], P[0])), p1 = loc(vsub(P[c[1]], P[c[0]])),
          p2 = loc(vsub(P[c[2]], P[c[1]])), p3 = loc(vsub(P[c[3]], P[c[2]]));
      var f1 = clamp(flexOf(p1) - flexOf(m), -0.35, 1.65);
      /* الفتحة بتتقاس من محور الإيد: الصوابع المضمومة متوازية حتى لو عضم الكف مفرود زي المروحة */
      var sp = clamp(splayOf(p1), -0.35, 0.35) * clamp(1 - (f1 - 0.6) / 0.6, 0, 1);
      return [f1, clamp(vang(p1, p2), 0, 1.9), clamp(vang(p2, p3), 0, 1.5), sp];
    });
    var t1 = vnorm(loc(vsub(P[3], P[2]))), t2 = vnorm(loc(vsub(P[4], P[3])));
    return { d: d, n: n, fingers: fingers, thumb: [t1, t2] };
  }

  /* وضع الدراع كامل لإيد اللاعب (side = 'Right' | 'Left') — متجهات جاهزة، null لو مش ظاهر */
  function vrPose(side) {
    if (!S.running && !S.P && !S.H.Left && !S.H.Right) return null;
    var key = isLeftName(side) ? 'Left' : 'Right';
    var H = getHand(key), arm = armDirs(key, H);
    if (!arm) return null;
    return { side: key, upper: arm.u, fore: arm.f, ik: arm.ik, hand: H ? handShape(key, H) : null };
  }

  var VR = { arm: {}, headOn: false };
  function vrState(p) {
    return VR.arm[p] || (VR.arm[p] = { cur: {}, lost: 9, on: false, pole: null, twist: null });
  }

  /* يحسب الدوران (quaternion) لكل مفصل في الدراع */
  function solveArm(T, p, pose, st) {
    var sx = p === 'l' ? -1 : 1;                    /* ناحية الدراع على X */
    var u = pose.upper.slice(), f = pose.fore.slice();
    /* منع الدراع من الدخول جوه الجسم */
    if (u[1] < -0.55 && u[0] * sx < 0.06) { u[0] = 0.06 * sx; u = vnorm(u); }
    var bend = Math.min(2.65, vang(u, f));
    var V3 = function (a) { return new T.Vector3(a[0], a[1], a[2]); };
    /* مستوى ثني الكوع (لف العضد). لما الدراع مفرود بنحافظ على آخر مستوى عشان مفيش قلبة */
    var hint = st.pole;
    if (!hint) {
      var q0 = new T.Quaternion().setFromUnitVectors(V3([0, -1, 0]), V3(u));
      var h0 = V3([0, 0, 1]).applyQuaternion(q0); hint = [h0.x, h0.y, h0.z];
    }
    hint = vperp(hint, u);
    if (vlen(hint) < 0.05) hint = vperp([0, 0, 1], u);
    if (vlen(hint) < 0.05) hint = vperp([0, 1, 0], u);
    hint = vnorm(hint);
    var fp = vperp(f, u), w = clamp((Math.sin(bend) - 0.12) / 0.33, 0, 1);
    var z = vlen(fp) > 1e-4 ? vnorm(vadd(vmul(hint, 1 - w), vmul(vnorm(fp), w))) : hint;
    z = vnorm(vperp(z, u));
    st.pole = z;
    var Y = vmul(u, -1), X = vcross(Y, z);
    var qUp = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V3(X), V3(Y), V3(z)));
    var qBend = new T.Quaternion().setFromAxisAngle(V3([1, 0, 0]), -bend);
    var out = { Arm: qUp, Forearm: qBend.clone(), Wrist: new T.Quaternion() };
    var h = pose.hand;
    if (!h) return out;

    /* دوران الإيد المطلوب: وضع الراحة = صوابع لتحت (0,-1,0) وباطن الكف لورا (0,0,-1) */
    var hd = h.d, hn = h.n;
    var hY = vmul(hd, -1), hZ = vmul(hn, -1), hX = vcross(hY, hZ);
    var qHand = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V3(hX), V3(hY), V3(hZ)));
    var qFore = qUp.clone().multiply(qBend);
    var rel = qFore.clone().invert().multiply(qHand);
    /* فصل لف الساعد (حوالين محوره) عن ثني المعصم */
    var raw = 2 * Math.atan2(rel.y, rel.w), center = sx * Math.PI / 2, dA = raw - center;
    dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    var tw = center + dA;
    if (st.twist !== null && Math.abs(tw - st.twist) > Math.PI) tw = st.twist > center ? center + Math.PI : center - Math.PI;
    st.twist = tw;
    var qTwAll = new T.Quaternion().setFromAxisAngle(V3([0, 1, 0]), tw);
    var swing = rel.clone().multiply(qTwAll.clone().invert());
    var qShare = new T.Quaternion().setFromAxisAngle(V3([0, 1, 0]), tw * 0.65);
    out.Forearm.multiply(qShare);
    var qWr = qShare.clone().invert().multiply(swing).multiply(qTwAll);
    /* حدود ثني المعصم الطبيعية (~85°) */
    var dirW = V3([0, -1, 0]).applyQuaternion(qWr), ang = dirW.angleTo(V3([0, -1, 0]));
    if (ang > 1.5) {
      var fix = new T.Quaternion().setFromUnitVectors(dirW.clone(), V3([0, -1, 0]));
      qWr.premultiply(new T.Quaternion().slerp(fix, (ang - 1.5) / ang));
    }
    out.Wrist = qWr;

    var e = new T.Euler();
    h.fingers.forEach(function (a, i) {
      var nm = '_' + VFING[i];
      out[nm + '1'] = new T.Quaternion().setFromEuler(e.set(a[0], 0, a[3]));
      out[nm + '2'] = new T.Quaternion().setFromEuler(e.set(a[1], 0, 0));
      out[nm + '3'] = new T.Quaternion().setFromEuler(e.set(a[2], 0, 0));
    });
    var down = V3([0, -1, 0]);
    var q1 = new T.Quaternion().setFromUnitVectors(down, V3(h.thumb[0]));
    var t2 = V3(h.thumb[1]).applyQuaternion(q1.clone().invert()).normalize();
    out._thumb1 = q1;
    out._thumb2 = new T.Quaternion().setFromUnitVectors(down, t2);
    return out;
  }

  function restArm(T, p) {
    var sx = p === 'l' ? -1 : 1, e = new T.Euler();
    var q = function (x, y, z) { return new T.Quaternion().setFromEuler(e.set(x, y, z)); };
    var o = { Arm: q(0.04, 0, sx * 0.09), Forearm: q(-0.16, 0, 0), Wrist: q(-0.05, 0, 0) };
    VFING.forEach(function (f) { o['_' + f + '1'] = q(0.21, 0, 0); o['_' + f + '2'] = q(0.3, 0, 0); o['_' + f + '3'] = q(0.22, 0, 0); });
    o._thumb1 = q(-0.52, 0, -sx * 0.5); o._thumb2 = q(0.15, 0, 0);
    return o;
  }

  function jointName(p, k) { return k.charAt(0) === '_' ? p + k : p + k; }

  /* دوران الأب بالنسبة لجذر الشخصية (عشان ميل الصدر مايغيّرش اتجاه الدراع) */
  function parentQuat(T, G, joint) {
    var q = new T.Quaternion(), pelvis = G.getBone(0, 'pelvis'), stop = pelvis && pelvis.parent;
    for (var o = joint.parent; o && o !== stop; o = o.parent) q.premultiply(o.quaternion);
    return q;
  }

  /* الدالة الرئيسية: تتنادى كل onUpdate
     opts: { sides:'both'|'right'|'left', fingers, wrist, head, mirror, online, speed, lift } */
  function vrArms(G, dt, opts) {
    var o = opts || {}, T = G && G.THREE;
    if (!T) return null;
    dt = clamp(+dt || 0.016, 0.001, 0.1);
    var speed = +o.speed || 18, limbs = {}, info = { Right: false, Left: false };
    var sides = String(o.sides || 'both').toLowerCase();
    ['l', 'r'].forEach(function (p) {
      var real = p === 'l' ? 'Right' : 'Left';
      var src = o.mirror ? (real === 'Right' ? 'Left' : 'Right') : real;
      var st = vrState(p);
      var allowed = sides === 'both' || sides.charAt(0) === src.charAt(0).toLowerCase();
      var sh = G.getBone(0, p + 'Arm');
      if (!sh) return;
      var pose = allowed ? vrPose(src) : null;
      if (pose && o.mirror) {
        var mx = function (v) { return [-v[0], v[1], v[2]]; };
        pose.upper = mx(pose.upper); pose.fore = mx(pose.fore);
        if (pose.hand) {
          var hh = pose.hand;
          pose.hand = { d: mx(hh.d), n: mx(hh.n),
            fingers: hh.fingers.map(function (a) { return [a[0], a[1], a[2], -a[3]]; }),
            thumb: hh.thumb.map(mx) };
        }
      }
      /* v2.89.116: lift (راديان) = يقدّم العضد لقدام (الكوع بيطلع قدام والساعد والإيد بنفس اتجاههم)
         — للمنظور الأول عشان الإيدين تبان في الشاشة */
      var lift = clamp(+o.lift || 0, -0.5, 1.4);
      if (pose && lift) {
        var lc = Math.cos(lift), ls = Math.sin(lift), u0 = pose.upper;
        pose.upper = [u0[0], u0[1] * lc + u0[2] * ls, -u0[1] * ls + u0[2] * lc];
      }
      var want = null;
      if (pose) {
        want = solveArm(T, p, pose, st);
        st.lost = 0; st.on = true; info[src] = true;
        var rest = null;
        if (!pose.hand) {   /* الإيد مش باينة: المعصم والصوابع يرتاحوا */
          rest = restArm(T, p);
          for (var rk in rest) if (rk !== 'Arm' && rk !== 'Forearm') want[rk] = rest[rk];
        }
      } else if (st.on) {
        st.lost += dt;
        if (st.lost < 0.45) return;           /* ثبّت آخر وضع لحظة */
        want = restArm(T, p);
      } else return;

      var wrist = G.getBone(0, p + 'Wrist');
      if (wrist) wrist.userData.scriptFingers = performance.now();
      var far = 0, e = new T.Euler();
      var keys = ['Arm', 'Forearm', 'Wrist'];
      for (var k0 in want) if (k0.charAt(0) === '_') keys.push(k0);
      keys.forEach(function (k) {
        var isFinger = k.charAt(0) === '_';
        if ((isFinger && o.fingers === false) || (k === 'Wrist' && o.wrist === false)) return;
        var name = jointName(p, k), j = G.getBone(0, name);
        if (!j) return;
        var target = want[k];
        if (k === 'Arm') target = parentQuat(T, G, j).invert().multiply(target);
        var cur = st.cur[k] || (st.cur[k] = j.quaternion.clone());
        var diff = cur.angleTo(target);
        var rate = st.lost ? 7 : speed + Math.min(diff, 1.5) * 30 + (isFinger ? 6 : 0);
        cur.slerp(target, 1 - Math.exp(-rate * dt));
        if (diff > far) far = diff;
        e.setFromQuaternion(cur, 'XYZ');
        var lock = (k === 'Arm' || k === 'Forearm') ? { lock: true } : undefined;
        G.setPlayerLimb(0, name, e.x, e.y, e.z, lock);
        limbs[name] = [e.x, e.y, e.z];
      });
      if (!pose && (far < 0.06 || st.lost > 1.6)) {   /* رجّع التحكم لأنيميشن المشي */
        G.setPlayerLimb(0, p + 'Arm', sh.rotation.x, sh.rotation.y, sh.rotation.z, { lock: false });
        var el = G.getBone(0, p + 'Forearm');
        if (el) G.setPlayerLimb(0, p + 'Forearm', el.rotation.x, el.rotation.y, el.rotation.z, { lock: false });
        VR.arm[p] = null;
      }
    });

    var hd = G.getBone(0, 'head');
    if (hd && o.head && S.head) {
      var yaw = clamp(S.head.yaw * 0.8, -1.1, 1.1) * (o.mirror ? 1 : -1);
      var pitch = clamp(S.head.pitch * 0.7, -0.7, 0.7);
      var P = S.P && S.P.lm, roll = 0;
      if (P && P[7] && P[8]) {
        var a = P[7].x < P[8].x ? P[7] : P[8], b = a === P[7] ? P[8] : P[7];
        roll = clamp(Math.atan2(b.y - a.y, (b.x - a.x) * aspect()), -0.6, 0.6) * (o.mirror ? -1 : 1);
      }
      var k2 = 1 - Math.exp(-14 * dt), h0 = VR.head || (VR.head = [0, 0, 0]);
      h0[0] += (pitch - h0[0]) * k2; h0[1] += (yaw - h0[1]) * k2; h0[2] += (roll - h0[2]) * k2;
      G.setPlayerLimb(0, 'head', h0[0], h0[1], h0[2], { lock: true });
      limbs.head = h0.slice(); VR.headOn = true;
    } else if (hd && VR.headOn) {
      G.setPlayerLimb(0, 'head', 0, 0, 0, { lock: false }); VR.headOn = false; VR.head = null;
    }
    syncLimbs(o.online === false ? null : limbs);
    return info;
  }

  /* نهاية اللعب: فك كل الأقفال وصفّر الحالة */
  function vrReset(G) {
    if (G && G.setPlayerLimb) {
      ['lArm', 'lForearm', 'rArm', 'rForearm', 'head'].forEach(function (n) {
        try { G.setPlayerLimb(0, n, 0, 0, 0, { lock: false }); } catch (_) {}
      });
    }
    VR.arm = {}; VR.head = null; VR.headOn = false; syncLimbs(null);
  }

  var api = {
    vrArms: function (G, dt, opts) { return vrArms(G, dt, opts); },
    vrPose: function (side) { return vrPose(side); },
    vrReset: function (G) { vrReset(G); return true; },
    start: function (opt) { return start(opt); },
    stop: function () { stop(); return true; },
    isRunning: function () { return !!S.running; },
    status: function () {
      return {
        state: S.status, msg: S.msg, running: !!S.running, fps: r3(S.fps),
        ms: Math.round((S.hands && S.hands.ms) || 0), lite: !!S.liteHands,
        hands: { Left: !!S.H.Left, Right: !!S.H.Right }, body: !!S.P, head: !!S.head, labelFlip: S.labelFlip, swapped: !!S.swap !== !!S.userSwap
      };
    },
    hand: function (side) { return getHand(side); },
    hands: function () { return [getHand('Left'), getHand('Right')].filter(Boolean); },
    gesture: function (side) { var H = getHand(side); return H ? H.gesture : null; },
    velocity: function (side) { var H = getHand(side); return H ? { x: r3(H.vel.x), y: r3(H.vel.y) } : null; },
    confidence: function (side) { var H = getHand(side); return H ? H.confidence : 0; },
    pose: function () { return S.P ? S.P.lm : null; },
    head: function () { return S.head; },
    armLift: function (side) { return armLift(side); },
    openness: function (side) { return openness(side); },
    armAngles: function (side) { return armAngles(side); },
    /* v2.89.98: نقاط الدراع الجاهزة {s,e,w} (كتف/كوع/رسغ، كل واحدة {x,y,z,v}) بترتيب اليمين/الشمال الصح، و aspect للصورة */
    armPoints: function (side) { return getArm(side); },
    aspect: function () { return aspect(); },
    pinch: function (side) { return pinch(side); },
    fingers: function (side) { return fingers(side); },
    calibrate: function () { calibrate(); return true; },
    onFrame: function (fn) {
      if (typeof fn !== 'function') return function () {};
      S.listeners.push(fn);
      return function () { S.listeners = S.listeners.filter(function (f) { return f !== fn; }); };
    },
    onStatus: function (fn) {
      if (typeof fn !== 'function') return function () {};
      S.statusListeners.push(fn);
      return function () { S.statusListeners = S.statusListeners.filter(function (f) { return f !== fn; }); };
    },
    preview: function (on) { setPreview(on !== false); return S.previewOn; },
    showPreview: function (show) { setPreviewHidden(show === false); return !S.previewHidden; },
    togglePreview: function () { setPreviewHidden(!S.previewHidden); return !S.previewHidden; },
    syncLimbs: function (obj) { syncLimbs(obj); return true; },
    setSwap: function (on) { S.swap = !!on; return S.swap; },
    /* نقطة اختبار داخلية: بتغذّي نتايج جاهزة بدل الكاميرا (للتحقق من الحسابات فقط) */
    _feed: function (kind, res) {
      if (kind === 'hands') onHands(res); else if (kind === 'pose') onPose(res);
    }
  };

  global.HawaMotion = {
    api: api,
    start: start,
    stop: stop,
    isRunning: function () { return !!S.running; },
    isActive: function () { return !!(S.running || S.starting || S.stream || (S.bar && S.bar.style.display !== 'none')); },
    limbsOut: limbsOut
  };
})(typeof window !== 'undefined' ? window : this);
