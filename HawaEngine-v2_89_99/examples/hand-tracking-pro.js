// هاند تراكنج احترافي — دراعات صناعية واقعية بدل شخصية اللاعب
// - بيلغي شخصية اللاعب (إخفاء كامل) ويحط دراعين صناعيين مثبّتين على الكاميرا (منظور شخص أول).
// - الإيد: 21 نقطة من الكاميرا → صوابع بأطوال عظام ثابتة (مفيش مط ولا تشوه) + كف صلب.
// - الدراع: IK بمفصلين (كتف ← كوع ← رسغ). الكوع بيتحدد من الجسم، والرسغ من مكان الإيد الفعلي.
// - اليمين/الشمال بيتحددوا بمكان الإيد الفعلي (hawa-motion v2.89.98+) مش بتسمية MediaPipe.
// - الأشكال: robot / carbon / chrome / skin (سيليكون بلون جلد). كله بارامترات.
// ملاحظة: لأن شخصية اللاعب ملغية، الدراعات دي بتظهر عندك أنت بس (مش بتتبعت للاعبين التانيين).

Game.defineParams([
  { type: 'title', label: 'هاند تراكنج احترافي — دراعات صناعية' },
  { key: 'removePlayer', label: 'إلغاء شخصية اللاعب (إخفاء كامل)', type: 'boolean', value: true },
  { key: 'firstPerson', label: 'منظور شخص أول', type: 'boolean', value: true },
  { type: 'section', label: 'شكل الدراعات' },
  { key: 'style', label: 'الشكل (robot / carbon / chrome / skin)', type: 'select', options: ['robot', 'carbon', 'chrome', 'skin'], value: 'robot' },
  { key: 'bodyColor', label: 'لون الهيكل', type: 'color', value: '#9aa4b2' },
  { key: 'accentColor', label: 'لون الإضاءة', type: 'color', value: '#22d3ee' },
  { key: 'skinColor', label: 'لون الجلد (شكل skin)', type: 'color', value: '#dfae8e' },
  { key: 'glow', label: 'إضاءة مضيئة على الدراع', type: 'boolean', value: true },
  { key: 'armScale', label: 'حجم الدراع والإيد', type: 'number', value: 1, min: 0.6, max: 1.8, step: 0.05 },
  { type: 'section', label: 'الحركة والإحساس' },
  { key: 'smooth', label: 'سرعة الاستجابة (أعلى = أسرع، أقل = أنعم)', type: 'number', value: 26, min: 6, max: 45, step: 1 },
  { key: 'reachGain', label: 'حساسية يمين/شمال/فوق/تحت', type: 'number', value: 1.15, min: 0.5, max: 2.5, step: 0.05 },
  { key: 'depthGain', label: 'حساسية قدام/ورا (قرّب الإيد من الكاميرا)', type: 'number', value: 1.0, min: 0, max: 2.5, step: 0.05 },
  { key: 'viewLift', label: 'رفع الإيدين في الشاشة (متر)', type: 'number', value: 0.12, min: -0.3, max: 0.6, step: 0.01 },
  { key: 'viewForward', label: 'تقديم الإيدين قدام العين (متر)', type: 'number', value: 0.24, min: 0, max: 0.6, step: 0.01 },
  { key: 'camFov', label: 'زاوية عدسة الويب كام الأفقية (درجة)', type: 'number', value: 62, min: 40, max: 110, step: 1 },
  { key: 'swapSides', label: 'اعكس اليمين والشمال (لو لسه مقلوبين)', type: 'boolean', value: false },
  { type: 'section', label: 'الكاميرا والتشخيص' },
  { key: 'preview', label: 'معاينة الكاميرا صغيرة', type: 'boolean', value: true },
  { key: 'debug', label: 'اعرض نقاط التتبع الخام (تشخيص)', type: 'boolean', value: false }
]);

const T = Game.THREE;
const M = Game.motion;

// ===== ثوابت تشريحية (مش للتعديل) =====
const PARENT = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];
const BONE = [0, 0.030, 0.045, 0.033, 0.027, 0.092, 0.040, 0.023, 0.020, 0.095, 0.044, 0.027, 0.022,
  0.090, 0.041, 0.026, 0.021, 0.083, 0.031, 0.018, 0.018];
const CHAINS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const FING_R = [0.0105, 0.0090, 0.0093, 0.0085, 0.0076];
const REAL_PALM = 0.095, REAL_SHOULDER_W = 0.40;
const UPPER = 0.30, FORE = 0.27;
const SHOULDER = [0.20, -0.22, 0.04];            // مكان الكتف بالنسبة للعين (يمين، فوق، ورا)
const RIG_NAME = '__hawaHandProRig';

const V = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0);
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const tmp = { a: V(), b: V(), c: V(), d: V(), e: V(), f: V(), m: new T.Matrix4(), q: new T.Quaternion() };

let rig = null, sig = '', frameN = 0, sentinel = null, addedCam = false, unsubStatus = null;
const sides = { Right: null, Left: null };
let swF = 0, Ds = 0.95, errOnce = false;

// ===== أدوات رسم =====
function colorOf(v, def) { try { return new T.Color(v == null ? def : v); } catch (_) { return new T.Color(def); } }

function makeMats(P) {
  const style = String(P.style || 'robot');
  const body = colorOf(P.bodyColor, '#9aa4b2'), accent = colorOf(P.accentColor, '#22d3ee');
  const glow = P.glow !== false;
  const base = (c, metal, rough, extra) => {
    const m = new T.MeshStandardMaterial(Object.assign({ color: c, metalness: metal, roughness: rough }, extra || {}));
    m.emissive = c.clone().multiplyScalar(0.12);    // عشان متبقاش سودا لو المشهد قليل الإضاءة
    return m;
  };
  let m;
  if (style === 'skin') {
    const sk = colorOf(P.skinColor, '#dfae8e');
    m = { body: base(sk, 0.0, 0.62), dark: base(sk.clone().multiplyScalar(0.8), 0.0, 0.7), joint: base(sk.clone().multiplyScalar(0.92), 0.0, 0.6),
      pad: base(sk.clone().multiplyScalar(0.95), 0.0, 0.75), nail: base(new T.Color('#f2dcd0'), 0.0, 0.25), accent: base(sk.clone().multiplyScalar(0.85), 0, 0.6) };
  } else if (style === 'carbon') {
    const cb = body.clone().multiplyScalar(0.22);
    m = { body: new T.MeshPhysicalMaterial({ color: cb, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, emissive: cb.clone().multiplyScalar(0.35) }),
      dark: base(new T.Color(0x16181d), 0.5, 0.45), joint: base(new T.Color(0x8d96a3), 0.7, 0.3), pad: base(new T.Color(0x101216), 0.0, 0.9), nail: null, accent: null };
  } else if (style === 'chrome') {
    m = { body: base(new T.Color(0xdde4ee), 0.7, 0.16), dark: base(new T.Color(0x39404a), 0.6, 0.35), joint: base(new T.Color(0xb7c0cc), 0.75, 0.2),
      pad: base(new T.Color(0x14161a), 0.0, 0.9), nail: null, accent: null };
  } else {
    m = { body: base(body, 0.5, 0.36), dark: base(new T.Color(0x20242b), 0.45, 0.55), joint: base(body.clone().multiplyScalar(0.55), 0.6, 0.32),
      pad: base(new T.Color(0x15171b), 0.0, 0.92), nail: null, accent: null };
  }
  if (!m.accent) {
    m.accent = new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: glow ? 1.7 : 0.25, metalness: 0.1, roughness: 0.4 });
  }
  m.style = style;
  return m;
}

function mesh(geo, mat, parent) {
  const o = new T.Mesh(geo, mat);
  o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
  o.userData.noPick = true; o.raycast = function () {};
  parent.add(o); return o;
}

// أسطوانة بطول 1 على محور Y (تتمط بـ scale.y)
function cyl(r0, r1, parent, mat) { return mesh(new T.CylinderGeometry(r1, r0, 1, 14, 1), mat, parent); }
function ball(r, parent, mat) { return mesh(new T.SphereGeometry(r, 14, 10), mat, parent); }

// يوجّه أسطوانة من A لـ B، و up = اتجاه مرجعي للدوران حوالين المحور
function setSeg(o, A, B, up) {
  const d = tmp.a.subVectors(B, A), len = d.length();
  if (len < 1e-5) { o.visible = false; return; }
  o.visible = true;
  const y = d.divideScalar(len);
  const z = tmp.b.copy(up || tmp.c.set(0, 0, 1));
  z.addScaledVector(y, -z.dot(y));
  if (z.lengthSq() < 1e-6) { z.set(1, 0, 0); z.addScaledVector(y, -z.dot(y)); }
  z.normalize();
  const x = tmp.c.crossVectors(y, z);
  tmp.m.makeBasis(x, y, z);
  o.quaternion.setFromRotationMatrix(tmp.m);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.scale.set(1, len, 1);
}
function setBasisObj(o, pos, x, y, z) {
  tmp.m.makeBasis(x, y, z);
  o.quaternion.setFromRotationMatrix(tmp.m);
  o.position.copy(pos);
}

// ===== بناء دراع + إيد =====
function buildArm(name, sx, mats, scale) {
  const g = new T.Group(); g.name = name; g.visible = false; rig.add(g);
  const A = { g, sx, scale, mats };
  const m = mats, isSkin = m.style === 'skin';
  const rU = 0.040 * scale, rE = 0.034 * scale, rW = 0.028 * scale;

  A.shoulder = ball(0.052 * scale, g, m.joint);
  A.upper = cyl(rU, rE, g, m.body);
  A.elbow = ball(0.038 * scale, g, m.joint);
  A.fore = cyl(rE * 1.02, rW, g, m.body);
  A.cuff = cyl(rW * 1.25, rW * 1.25, g, m.dark);
  A.bands = [];
  if (!isSkin) {
    [0.28, 0.72].forEach(t => { const b = cyl(rU * 1.12, rU * 1.12, g, m.accent); A.bands.push({ o: b, seg: 'u', t }); });
    const bf = cyl(rE * 0.98, rE * 0.98, g, m.accent); A.bands.push({ o: bf, seg: 'f', t: 0.18 });
    A.piston = cyl(0.007 * scale, 0.007 * scale, g, m.dark);
    A.led = mesh(new T.BoxGeometry(0.008 * scale, 1, 0.004 * scale), m.accent, g);
  }

  // الكف
  A.palm = mesh(new T.BoxGeometry(1, 1, 1), m.body, g);
  A.plate = isSkin ? null : mesh(new T.BoxGeometry(1, 1, 1), m.dark, g);
  A.plateLed = isSkin ? null : mesh(new T.BoxGeometry(1, 1, 1), m.accent, g);
  A.knuckle = []; for (let i = 0; i < 4; i++) A.knuckle.push(ball(0.0105 * scale, g, m.joint));
  A.seg = []; A.jnt = []; A.tip = []; A.nail = [];
  for (let f = 0; f < 5; f++) {
    const r = FING_R[f] * scale, segs = [], jts = [];
    for (let s = 0; s < 3; s++) {
      const r0 = r * (1 - 0.1 * s), r1 = r * (1 - 0.1 * (s + 1));
      segs.push(cyl(r0, r1, g, m.body));
      jts.push(ball(r0 * 1.06, g, m.joint));
    }
    A.seg.push(segs); A.jnt.push(jts);
    A.tip.push(ball(r * 0.82, g, m.pad));
    A.nail.push(m.nail ? mesh(new T.SphereGeometry(r * 0.62, 10, 8), m.nail, g) : null);
  }
  // نقاط التشخيص
  A.dbg = []; const dm = new T.MeshBasicMaterial({ color: 0xff3366, depthTest: false });
  for (let i = 0; i < 21; i++) { const b = mesh(new T.SphereGeometry(0.004, 6, 4), dm, g); b.visible = false; b.renderOrder = 1000; A.dbg.push(b); }
  return A;
}

function disposeRig() {
  if (!rig) return;
  const geos = new Set(), mset = new Set();
  rig.traverse(o => { if (o.geometry) geos.add(o.geometry); if (o.material) mset.add(o.material); });
  if (rig.parent) rig.parent.remove(rig);
  geos.forEach(g => { try { g.dispose(); } catch (_) {} });
  mset.forEach(mm => { try { mm.dispose(); } catch (_) {} });
  rig = null; sides.Right = null; sides.Left = null;
}

function purgeStale(cam) {
  for (const c of cam.children.slice()) {
    if (c && c.name === RIG_NAME) {
      c.traverse(o => { try { if (o.geometry) o.geometry.dispose(); } catch (_) {} });
      cam.remove(c);
    }
  }
}

function sigOf(P) { return [P.style, P.bodyColor, P.accentColor, P.skinColor, P.glow, P.armScale].join('|'); }

function buildAll() {
  const P = Game.params, cam = Game.camera;
  if (!cam) return false;
  disposeRig();
  purgeStale(cam);
  if (!cam.parent && Game.scene) { Game.scene.add(cam); addedCam = true; }   // لازم الكاميرا تكون في المشهد عشان أبنائها يترسموا
  rig = new T.Group(); rig.name = RIG_NAME; cam.add(rig);
  const mats = makeMats(P), sc = +P.armScale || 1;
  sides.Right = mkSide('Right', 1, mats, sc);
  sides.Left = mkSide('Left', -1, mats, sc);
  // حارس: لو الاختبار اتقفل (root اتشال من المشهد) نخفي الدراعات
  sentinel = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ visible: false }));
  sentinel.frustumCulled = false; rig.add(sentinel);
  sentinel.onBeforeRender = function () { try { if (typeof root !== 'undefined' && root && !root.parent) rig.visible = false; } catch (_) {} };
  sig = sigOf(P);
  return true;
}

function mkSide(side, sx, mats, sc) {
  const A = buildArm('arm' + side, sx, mats, sc);
  return {
    side, sx, A,
    S: V(sx * SHOULDER[0] * sc, SHOULDER[1] * sc, SHOULDER[2]),    // كتف في فراغ الكاميرا
    tgt: V(), tgtInit: false, W: V(), E: V(), pole: V(sx * 0.45, -0.85, 0.35).normalize(),
    rel: Array.from({ length: 21 }, () => V()), relInit: false,
    P: Array.from({ length: 21 }, () => V()),
    D: 0.8, seen: false, lost: 99, back: 1
  };
}

// ===== مساعدات التتبع =====
function armPts(side) {
  try {
    if (typeof M.armPoints === 'function') return M.armPoints(side);
  } catch (_) {}
  const lm = M.pose && M.pose(); if (!lm) return null;
  const a = lm[11], b = lm[12]; if (!a || !b || a.v < 0.4 || b.v < 0.4) return null;
  const right = b.x > a.x ? [12, 14, 16] : [11, 13, 15], left = b.x > a.x ? [11, 13, 15] : [12, 14, 16];
  const g = side === 'Left' ? left : right;
  return { s: lm[g[0]], e: lm[g[1]], w: lm[g[2]] };
}

function wdist(a, b, AR) { return Math.hypot((a.x - b.x) * AR, a.y - b.y); }

function updateSide(st, dt, ctx) {
  const P = Game.params, A = st.A, sc = ctx.sc;
  const side = P.swapSides ? (st.side === 'Right' ? 'Left' : 'Right') : st.side;
  const H = M.hand(side);
  const k = 1 - Math.exp(-(+P.smooth || 26) * dt);
  const kd = 1 - Math.exp(-8 * dt);

  if (!H || !H.lm || H.lm.length < 21) {
    st.lost += dt;
    if (st.lost > 0.25 && st.tgtInit) {      // الإيد اختفت: الدراع ينزل لوضع الراحة بنعومة
      tmp.a.set(st.sx * 0.12, -0.62, 0.0);
      st.tgt.lerp(tmp.a, 1 - Math.exp(-3 * dt));
    }
    if (st.lost > 2.5) A.g.visible = false;
    if (st.lost > 0.6) st.relInit = false, st.tgtInit = st.tgtInit && st.lost < 3;   // الإيد الراجعة متتمطش من وضعها القديم
  } else {
    st.lost = 0; st.seen = true; A.g.visible = true;
    const lm = H.lm, AR = ctx.AR, f = ctx.f;
    // --- حجم الكف ← مسافة الإيد من الكاميرا (بالمتر)
    const dx = (lm[9].x - lm[0].x) * AR, dy = lm[9].y - lm[0].y, dz = (lm[9].z - lm[0].z) * AR;
    const L2 = Math.hypot(dx, dy), L3 = Math.hypot(dx, dy, dz);
    const L = Math.max(clamp(L3, L2, L2 * 1.6), 0.02);
    const Dh = f * REAL_PALM / L;
    st.D += (clamp(Dh, 0.25, 2.5) - st.D) * kd;
    // --- مكان الكتف في الصورة (من الجسم، أو تقدير لو الجسم مش ظاهر)
    const arm = armPts(side);
    const sImg = arm ? arm.s : { x: 0.5 + (side === 'Right' ? 1 : -1) * (ctx.sw / AR) * 0.5, y: 0.47 };
    const Xs = (sImg.x - 0.5) * AR * Ds / f, Ys = -(sImg.y - 0.5) * Ds / f;
    const Xw = (lm[0].x - 0.5) * AR * st.D / f, Yw = -(lm[0].y - 0.5) * st.D / f;
    const relX = Xw - Xs, relY = Yw - Ys, fwd = Ds - st.D;
    // --- هدف الرسغ في فراغ الكاميرا
    tmp.d.set(st.S.x + relX * P.reachGain, st.S.y + relY * P.reachGain + P.viewLift,
      st.S.z - (fwd * P.depthGain + P.viewForward));
    if (!st.tgtInit) { st.tgt.copy(tmp.d); st.tgtInit = true; } else st.tgt.lerp(tmp.d, k);
    // --- اتجاه الكوع من الجسم (pole)
    let hint = null;
    if (arm && arm.e && arm.e.v >= 0.4) {
      const De = (Ds + st.D) / 2;
      const Xe = (arm.e.x - 0.5) * AR * De / f, Ye = -(arm.e.y - 0.5) * De / f;
      hint = tmp.e.set(Xe - Xs, Ye - Ys, -(Ds - De));
      if (hint.length() < 0.05) hint = null; else hint.normalize();
    }
    tmp.f.set(st.sx * 0.45, -0.85, 0.35).normalize();
    if (hint) tmp.f.multiplyScalar(0.3).addScaledVector(hint, 0.7).normalize();
    st.pole.lerp(tmp.f, 1 - Math.exp(-6 * dt)).normalize();
    // --- نقاط الإيد النسبية للرسغ (بالمتر) — اتجاهات بس، والأطوال من الهيكل
    const s = REAL_PALM * sc / L;
    for (let i = 0; i < 21; i++) {
      tmp.a.set((lm[i].x - lm[0].x) * AR * s, -(lm[i].y - lm[0].y) * s, (lm[i].z - lm[0].z) * AR * s);
      if (!st.relInit) st.rel[i].copy(tmp.a); else st.rel[i].lerp(tmp.a, k);
    }
    st.relInit = true;
    st.back = side === 'Right' ? -1 : 1;
  }
  if (!st.tgtInit || (!st.relInit && !st.seen)) return;

  // ===== IK =====
  const S = st.S, U = UPPER * sc, F = FORE * sc;
  const to = tmp.a.subVectors(st.tgt, S), d = Math.max(to.length(), 1e-4);
  const n = tmp.b.copy(to).divideScalar(d);
  const dd = clamp(d, Math.abs(U - F) + 0.01, (U + F) * 0.995);
  st.W.copy(S).addScaledVector(n, dd);
  const a = (U * U - F * F + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(U * U - a * a, 0));
  const pp = tmp.c.copy(st.pole); pp.addScaledVector(n, -pp.dot(n));
  if (pp.lengthSq() < 1e-6) pp.set(st.sx * 0.5, -1, 0);
  pp.normalize();
  st.E.copy(S).addScaledVector(n, a).addScaledVector(pp, h);
  drawArm(st, sc, pp);
  drawHand(st, sc, n);
}

function drawArm(st, sc, pp) {
  const A = st.A, S = st.S, E = st.E, W = st.W;
  A.shoulder.position.copy(S);
  setSeg(A.upper, S, E, pp);
  A.elbow.position.copy(E);
  setSeg(A.fore, E, W, pp);
  // كُم الرسغ
  tmp.d.subVectors(W, E).normalize();
  tmp.e.copy(W).addScaledVector(tmp.d, -0.02 * sc);
  setSeg(A.cuff, tmp.e, tmp.f.copy(W).addScaledVector(tmp.d, 0.012 * sc), pp);
  A.bands.forEach(b => {
    const p0 = b.seg === 'u' ? S : E, p1 = b.seg === 'u' ? E : W;
    tmp.e.lerpVectors(p0, p1, b.t); tmp.d.subVectors(p1, p0).normalize();
    setSeg(b.o, tmp.f.copy(tmp.e).addScaledVector(tmp.d, -0.006 * sc), tmp.c.copy(tmp.e).addScaledVector(tmp.d, 0.006 * sc), pp);
  });
  if (A.piston) {
    tmp.d.subVectors(E, S).normalize();
    tmp.e.copy(S).addScaledVector(tmp.d, 0.07 * sc).addScaledVector(pp, 0.045 * sc);
    tmp.f.copy(E).addScaledVector(tmp.d, -0.05 * sc).addScaledVector(pp, 0.045 * sc);
    setSeg(A.piston, tmp.e, tmp.f, pp);
  }
  if (A.led) {
    tmp.d.subVectors(W, E);
    const len = tmp.d.length(); tmp.d.divideScalar(len || 1);
    tmp.e.copy(E).addScaledVector(tmp.d, len * 0.22).addScaledVector(pp, -0.034 * sc);
    tmp.f.copy(E).addScaledVector(tmp.d, len * 0.80).addScaledVector(pp, -0.029 * sc);
    setSeg(A.led, tmp.e, tmp.f, pp);
  }
}

function drawHand(st, sc, fa) {
  const A = st.A, W = st.W, Pp = st.P, rel = st.rel;
  // مواضع المفاصل: اتجاه من الكاميرا × طول عظمة ثابت
  Pp[0].copy(W);
  for (let i = 1; i < 21; i++) {
    const par = PARENT[i];
    tmp.a.subVectors(rel[i], rel[par]);
    if (tmp.a.lengthSq() < 1e-10) tmp.a.set(0, -1, 0);
    tmp.a.normalize();
    Pp[i].copy(Pp[par]).addScaledVector(tmp.a, BONE[i] * sc);
  }
  // إطار الكف
  const mid = tmp.b.copy(Pp[5]).add(Pp[9]).add(Pp[13]).add(Pp[17]).multiplyScalar(0.25);
  const yP = tmp.c.subVectors(mid, Pp[0]); const Lp = Math.max(yP.length(), 1e-4); yP.divideScalar(Lp);
  const xP = tmp.d.subVectors(Pp[5], Pp[17]); const wid = Math.max(xP.length(), 1e-4);
  xP.addScaledVector(yP, -xP.dot(yP)).normalize();
  const zP = tmp.e.crossVectors(xP, yP);                 // اتجاه الكف (للدراع اليمين) — الضهر عكسه
  const back = zP.clone().multiplyScalar(st.back);
  const xx = xP.clone(), yy = yP.clone(), zz = zP.clone();
  const ctr = Pp[0].clone().addScaledVector(yy, Lp * 0.5);
  A.palm.scale.set(wid + 0.018 * sc, Lp + 0.012 * sc, 0.030 * sc);
  setBasisObj(A.palm, ctr, xx, yy, zz);
  if (A.plate) {
    A.plate.scale.set((wid + 0.004) * 0.82, Lp * 0.72, 0.006 * sc);
    setBasisObj(A.plate, ctr.clone().addScaledVector(back, 0.0165 * sc), xx, yy, zz);
    A.plateLed.scale.set((wid + 0.004) * 0.5, 0.004 * sc, 0.0075 * sc);
    setBasisObj(A.plateLed, ctr.clone().addScaledVector(back, 0.0165 * sc).addScaledVector(yy, Lp * 0.2), xx, yy, zz);
  }
  [5, 9, 13, 17].forEach((idx, i) => A.knuckle[i].position.copy(Pp[idx]));
  // الصوابع
  for (let f = 0; f < 5; f++) {
    const ch = CHAINS[f], segs = A.seg[f], jts = A.jnt[f];
    for (let s = 0; s < 3; s++) {
      const p0 = Pp[ch[s]], p1 = Pp[ch[s + 1]];
      setSeg(segs[s], p0, p1, back);
      jts[s].position.copy(p0);
    }
    const tip = Pp[ch[3]];
    A.tip[f].position.copy(tip);
    if (A.nail[f]) {
      const dirT = tmp.a.subVectors(tip, Pp[ch[2]]).normalize().clone();
      const zN = back.clone().addScaledVector(dirT, -back.dot(dirT)).normalize();
      const xN = new T.Vector3().crossVectors(dirT, zN);
      const pos = tip.clone().addScaledVector(dirT, -0.006 * sc).addScaledVector(zN, FING_R[f] * sc * 0.6);
      setBasisObj(A.nail[f], pos, xN, dirT, zN);
      A.nail[f].scale.set(1, 1.4, 0.45);
    }
  }
  const dbg = !!Game.params.debug;
  for (let i = 0; i < 21; i++) { A.dbg[i].visible = dbg; if (dbg) A.dbg[i].position.copy(Pp[i]); }
}

// ===== التشغيل =====
function hidePlayer() {
  const P = Game.params;
  if (!P.removePlayer) return;
  try {
    const pm = Game.player && Game.player.mesh;
    if (pm && pm.visible !== false) pm.visible = false;
  } catch (_) {}
}

Game.onStart(function () {
  const P = Game.params;
  M.start({ preview: !!P.preview });
  if (unsubStatus) unsubStatus();
  unsubStatus = M.onStatus(function (s) { if (s.state === 'error') Game.subtitle('⚠ الكاميرا: ' + s.msg); });
  if (P.firstPerson) Game.setFirstPerson(true);
  buildAll();
  hidePlayer();
});

Game.onUpdate(function (dt) {
  const P = Game.params;
  dt = clamp(+dt || 0.016, 0.001, 0.1);
  frameN++;
  if (!rig && !buildAll()) return;
  if (frameN % 20 === 0 && sigOf(P) !== sig) buildAll();
  if (!!P.firstPerson !== Game.isFirstPerson()) Game.setFirstPerson(!!P.firstPerson);
  hidePlayer();
  if (rig && !rig.visible && typeof root !== 'undefined' && root && root.parent) rig.visible = true;
  if (frameN % 120 === 1) { try { M.preview(!!P.preview); } catch (_) {} }

  const AR = (typeof M.aspect === 'function' ? M.aspect() : 4 / 3) || 4 / 3;
  const hfov = clamp(+P.camFov || 62, 30, 120) * Math.PI / 180;
  const vfov = 2 * Math.atan(Math.tan(hfov / 2) / AR);
  const f = 0.5 / Math.tan(vfov / 2);                         // البعد البؤري بوحدات ارتفاع الصورة
  // عرض الكتفين في الصورة ← بعد الجسم عن الكاميرا
  const aR = armPts('Right'), aL = armPts('Left');
  if (aR && aL) {
    const w = wdist(aR.s, aL.s, AR);
    if (w > 0.05) swF = swF ? swF + (w - swF) * (1 - Math.exp(-2 * dt)) : w;
  }
  const sw = swF || 0.5;
  Ds = f * REAL_SHOULDER_W / Math.max(sw, 0.05);
  const ctx = { AR, f, sw, Ds, sc: +P.armScale || 1 };
  for (const key of ['Right', 'Left']) {
    try { updateSide(sides[key], dt, ctx); } catch (e) { if (!errOnce) { errOnce = true; console.warn('[hand-pro]', e); } }
  }
});
