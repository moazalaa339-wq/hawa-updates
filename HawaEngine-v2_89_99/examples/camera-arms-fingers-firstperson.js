// اختبار دراع VR (v2.89.115) — الصقه في قسم البرمجة واضغط تجربة
// V = تغيير المنظر (قدام / منظور أول / ورا) — C = إعادة معايرة الراس
Game.defineParams([
  { type: 'title', label: 'اختبار دراع VR بالكاميرا' },
  { key: 'view', label: 'المنظر (front = قدام زي المرايا / first / back)', type: 'text', value: 'first' },
  { key: 'sides', label: 'الإيدين (both / right / left)', type: 'text', value: 'both' },
  { key: 'fingers', label: 'الصوابع', type: 'boolean', value: true },
  { key: 'wrist', label: 'المعصم', type: 'boolean', value: true },
  { key: 'head', label: 'الراس كمان', type: 'boolean', value: true },
  { key: 'speed', label: 'سرعة الاستجابة (أقل = أنعم، أعلى = أسرع)', type: 'number', value: 18, min: 6, max: 40, step: 1 },
  { key: 'online', label: 'ابعت الحركة أونلاين', type: 'boolean', value: true },
  { key: 'info', label: 'اعرض معلومات التتبع', type: 'boolean', value: true }
]);

let view = 'first', yaw0 = 0, vWas = false, cWas = false, t = 0;

Game.onStart(function () {
  Game.motion.vrReset(Game);
  Game.motion.start({ preview: true });
  view = String(Game.params.view || 'first').toLowerCase();
  const pelvis = Game.getBone(0, 'pelvis');
  yaw0 = pelvis && pelvis.parent ? pelvis.parent.rotation.y : 0;
});

function applyView() {
  if (view === 'first') {
    if (Game.clearCamera) Game.clearCamera(0);
    if (!Game.isFirstPerson()) Game.setFirstPerson(true);
    return;
  }
  if (Game.isFirstPerson()) Game.setFirstPerson(false);
  const p = Game.player.position;
  const d = view === 'back' ? -2.4 : 2.4;
  Game.setCamera(0, {
    x: p.x + Math.sin(yaw0) * d, y: p.y + 1.7, z: p.z + Math.cos(yaw0) * d,
    lookX: p.x, lookY: p.y + 1.25, lookZ: p.z, fov: 50, lerp: 1
  });
}

Game.onUpdate(function (dt) {
  const P = Game.params;
  const v = Game.key('KeyV');
  if (v && !vWas) view = view === 'front' ? 'first' : view === 'first' ? 'back' : 'front';
  vWas = v;
  const c = Game.key('KeyC');
  if (c && !cWas) Game.motion.calibrate();
  cWas = c;
  applyView();

  const got = Game.motion.vrArms(Game, dt, {
    sides: P.sides, fingers: !!P.fingers, wrist: !!P.wrist, head: !!P.head,
    mirror: view === 'front',          // من قدام: زي المرايا
    online: !!P.online, speed: +P.speed || 18
  });

  t += dt;
  if (P.info && t > 0.4) {
    t = 0;
    const s = Game.motion.status();
    const line = function (side, label) {
      if (!got || !got[side]) return label + ': —';
      const q = Game.motion.vrPose(side);
      return label + ': ✔ ' + (Game.motion.gesture(side) || '') + (q && q.ik ? ' (الكوع مش باين)' : '');
    };
    Game.subtitle(line('Right', 'يمين') + '  |  ' + line('Left', 'شمال') + '  |  ' + Math.round(s.fps || 0) + ' fps');
  }
});
