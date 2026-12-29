// دوران عدة كائنات حول اللاعب — حدد الكائنات من البارامتر «الكائنات الدوّارة»
Game.defineParams([
  { type: 'title', label: 'كائنات تدور حول اللاعب' },
  { key: 'targets', label: 'الكائنات الدوّارة', type: 'objects', value: '' },
  { type: 'section', label: 'الدوران' },
  { key: 'radius', label: 'نصف القطر (م)', type: 'number', value: 4, min: 0.5, max: 50, step: 0.5 },
  { key: 'speed', label: 'السرعة (درجة/ث) — سالب = عكس الاتجاه', type: 'number', value: 60, min: -720, max: 720, step: 5 },
  { key: 'height', label: 'الارتفاع فوق قدم اللاعب (م)', type: 'number', value: 1.2, min: -5, max: 30, step: 0.1 },
  { key: 'bob', label: 'اهتزاز رأسي (م)', type: 'number', value: 0.2, min: 0, max: 5, step: 0.05 },
  { key: 'bobSpeed', label: 'سرعة الاهتزاز', type: 'number', value: 2, min: 0, max: 10, step: 0.1 },
  { key: 'spin', label: 'لف الكائن حول نفسه (درجة/ث)', type: 'number', value: 0, min: -720, max: 720, step: 10 },
  { key: 'faceTravel', label: 'الكائن يواجه اتجاه الحركة', type: 'boolean', value: false },
  { key: 'smooth', label: 'نعومة الانتقال (0 = فوري)', type: 'number', value: 0, min: 0, max: 20, step: 0.5 }
]);

let t = 0, lastKey = null, list = [];

Game.onUpdate(function (dt) {
  const P = Game.params;
  t += dt;

  // نعيد جلب الكائنات بس لما التحديد يتغير (ولو لسه فاضية نجرب تاني)
  const key = String(P.targets || '');
  if (key !== lastKey || (!list.length && key)) {
    lastKey = key;
    list = (Game.findAll(key) || []).filter(function (e) { return e && e.position; });
  }
  const n = list.length;
  if (!n) return;

  const pp = Game.player.position;          // عند قدم اللاعب
  const r = +P.radius || 0;
  const base = t * (+P.speed || 0) * Math.PI / 180;
  const k = (+P.smooth > 0) ? 1 - Math.exp(-P.smooth * dt) : 1;

  for (let i = 0; i < n; i++) {
    const e = list[i];
    const ang = base + (i * Math.PI * 2) / n;   // توزيع متساوي حوالين اللاعب
    const x = pp.x + Math.cos(ang) * r;
    const z = pp.z + Math.sin(ang) * r;
    const y = pp.y + (+P.height || 0) + Math.sin(t * (+P.bobSpeed || 0) + i) * (+P.bob || 0);
    const pos = e.mesh ? e.mesh.position : e.position;
    if (k >= 1) pos.set(x, y, z);
    else pos.set(pos.x + (x - pos.x) * k, pos.y + (y - pos.y) * k, pos.z + (z - pos.z) * k);

    const rot = e.mesh ? e.mesh.rotation : e.rotation;
    if (rot) {
      if (P.faceTravel) rot.y = (+P.speed < 0) ? Math.PI - ang : -ang;
      else if (+P.spin) rot.y += (+P.spin) * Math.PI / 180 * dt;
    }
  }
});
