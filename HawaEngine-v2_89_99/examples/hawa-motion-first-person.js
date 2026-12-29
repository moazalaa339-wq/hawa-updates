// منظور شخص أول — هوا موشن / هاند تراكينج (بإيدين ودراعات شخصيتك نفسها)
// الصقه في قسم البرمجة واضغط تجربة.
// C = إعادة معايرة الراس   |   P = إظهار/إخفاء معاينة الكاميرا   |   V = أول / ورا / قدام
Game.defineParams([
  { type: 'title', label: 'منظور شخص أول — هوا موشن' },
  { type: 'section', label: 'الكاميرا' },
  { key: 'fov', label: 'زاوية الرؤية (FOV)', type: 'number', value: 90, min: 60, max: 100, step: 1 },
  { key: 'push', label: 'تقديم العين لقدام (أقل = الإيدين أوضح)', type: 'number', value: 0, min: 0, max: 0.4, step: 0.01 },
  { key: 'up', label: 'رفع العين', type: 'number', value: -0.02, min: -0.1, max: 0.25, step: 0.01 },
  { key: 'lift', label: 'تقديم الإيدين في الشاشة (درجة) — زوّدها لو الإيدين مش باينة', type: 'number', value: 62, min: 0, max: 80, step: 1 },
  { type: 'section', label: 'التتبع' },
  { key: 'sides', label: 'الإيدين (both / right / left)', type: 'text', value: 'both' },
  { key: 'fingers', label: 'الصوابع', type: 'boolean', value: true },
  { key: 'wrist', label: 'المعصم', type: 'boolean', value: true },
  { key: 'head', label: 'حركة الراس', type: 'boolean', value: false },
  { key: 'speed', label: 'سرعة الاستجابة (أقل = أنعم، أعلى = أسرع)', type: 'number', value: 18, min: 6, max: 40, step: 1 },
  { key: 'swap', label: 'اعكس اليمين والشمال (لو مقلوبين)', type: 'boolean', value: false },
  { key: 'online', label: 'ابعت الحركة للاعبين أونلاين', type: 'boolean', value: true },
  { type: 'section', label: 'التشخيص' },
  { key: 'preview', label: 'معاينة الكاميرا', type: 'boolean', value: true },
  { key: 'info', label: 'اعرض حالة التتبع', type: 'boolean', value: true }
]);

const M = Game.motion;
let view = 'first', yaw0 = 0, previewOn = true, t = 0, camKey = '', swapWas = null;
const was = {};
function pressed(code) {
  const d = !!Game.key(code), hit = d && !was[code];
  was[code] = d;
  return hit;
}

Game.onStart(function () {
  M.vrReset(Game);
  previewOn = Game.params.preview !== false;
  M.start({ preview: previewOn });
  view = 'first';
  camKey = '';
  const pelvis = Game.getBone(0, 'pelvis');
  yaw0 = pelvis && pelvis.parent ? pelvis.parent.rotation.y : 0;
});

function applyView() {
  const P = Game.params;
  if (view === 'first') {
    const key = [P.fov, P.push, P.up].join('|');
    if (!Game.isFirstPerson() || key !== camKey) {
      if (Game.clearCamera) Game.clearCamera(0);
      // keepPitch: لما تغيّر الإعدادات وانت بتلعب، نظرك مايرجعش للنص
      Game.setFirstPerson(true, { fov: +P.fov, push: +P.push, up: +P.up, keepPitch: camKey !== '' });
      camKey = key;
    }
    return;
  }
  if (Game.isFirstPerson()) Game.setFirstPerson(false);
  const p = Game.player.position, d = view === 'back' ? -2.4 : 2.4;
  Game.setCamera(0, {
    x: p.x + Math.sin(yaw0) * d, y: p.y + 1.7, z: p.z + Math.cos(yaw0) * d,
    lookX: p.x, lookY: p.y + 1.25, lookZ: p.z, fov: 50, lerp: 1
  });
}

Game.onUpdate(function (dt) {
  const P = Game.params;
  if (pressed('KeyC')) M.calibrate();
  if (pressed('KeyP')) { previewOn = !previewOn; M.showPreview(previewOn); }
  if (pressed('KeyV')) view = view === 'first' ? 'back' : view === 'back' ? 'front' : 'first';
  if (swapWas !== !!P.swap) { swapWas = !!P.swap; M.setSwap(swapWas); }
  applyView();

  const got = M.vrArms(Game, dt, {
    sides: P.sides, fingers: !!P.fingers, wrist: !!P.wrist, head: !!P.head,
    mirror: view === 'front',
    lift: view === 'first' ? (+P.lift || 0) * Math.PI / 180 : 0,
    online: !!P.online, speed: +P.speed || 18
  });

  t += dt;
  if (P.info && t > 0.4) {
    t = 0;
    const s = M.status();
    if (!s.running) { Game.subtitle(s.msg || 'بنشغّل الكاميرا…'); return; }
    Game.subtitle('يمين: ' + (got && got.Right ? '✔' : '—') + '  |  شمال: ' + (got && got.Left ? '✔' : '—') +
      '  |  ' + Math.round(s.fps || 0) + ' fps');
  }
});
