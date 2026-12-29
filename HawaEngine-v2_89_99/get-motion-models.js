'use strict';
/* v2.89.96: بيحمّل أدوات التعرف على الكاميرا (إيد + جسم/راس) تلقائي قبل البيلد.
   المصدر: حزم @mediapipe/hands و @mediapipe/pose من npm (فيها الموديلات والـ WASM كاملين).
   الناتج: vendor/mediapipe/hands و vendor/mediapipe/pose — بيتحط جوه البيلد (كمبيوتر + APK).
   بيتشغّل من: prestart / predist (npm) وخطوة الريليس في GitHub Actions. آمن نشغله أكتر من مرة. */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = __dirname;
const WIN = process.platform === 'win32';
const PACKS = [
  { name: '@mediapipe/hands', version: '0.4.1675469240', dest: 'vendor/mediapipe/hands',
    must: ['hands.js', 'hand_landmark_full.tflite', 'hands_solution_simd_wasm_bin.wasm', 'hands_solution_packed_assets.data'] },
  { name: '@mediapipe/pose', version: '0.5.1675469404', dest: 'vendor/mediapipe/pose',
    must: ['pose.js', 'pose_landmark_full.tflite', 'pose_solution_simd_wasm_bin.wasm', 'pose_solution_packed_assets.data'] }
];
/* ملفات مش محتاجينها في اللعبة (وثائق + موديل تقيل جداً) */
const SKIP = new Set(['package.json', 'README.md', 'index.d.ts', 'pose_landmark_heavy.tflite']);
const VERSION_FILE = '.motion-version';

function log(m) { console.log('[motion-models] ' + m); }

function fetchPack(pack, tmp) {
  const spec = pack.name + '@' + pack.version;
  const out = execFileSync(WIN ? 'npm.cmd' : 'npm', ['pack', spec, '--pack-destination', tmp, '--json', '--silent'],
    { cwd: tmp, encoding: 'utf8', shell: WIN, stdio: ['ignore', 'pipe', 'inherit'] });
  const info = JSON.parse(out.trim());
  const file = path.join(tmp, info[0].filename);
  const extract = path.join(tmp, 'x-' + pack.dest.replace(/[\\/]/g, '_'));
  fs.mkdirSync(extract, { recursive: true });
  execFileSync('tar', ['-xzf', file, '-C', extract], { stdio: 'inherit' });
  return path.join(extract, 'package');
}

function installPack(pack) {
  const dest = path.join(ROOT, pack.dest);
  const marker = path.join(dest, VERSION_FILE);
  const complete = pack.must.every(f => fs.existsSync(path.join(dest, f)));
  if (complete && fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim() === pack.version) {
    log('موجود بالفعل: ' + pack.dest);
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hawa-motion-'));
  try {
    log('بنحمّل ' + pack.name + '@' + pack.version + ' ...');
    const src = fetchPack(pack, tmp);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      if (SKIP.has(name)) continue;
      const s = path.join(src, name);
      if (fs.statSync(s).isFile()) fs.copyFileSync(s, path.join(dest, name));
    }
    fs.writeFileSync(marker, pack.version + '\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const missing = pack.must.filter(f => !fs.existsSync(path.join(dest, f)));
  if (missing.length) throw new Error('ملفات ناقصة في ' + pack.dest + ': ' + missing.join(', '));
  log('تم: ' + pack.dest);
}

try {
  for (const p of PACKS) installPack(p);
  log('أدوات الكاميرا جاهزة ✔');
} catch (e) {
  console.error('[motion-models] ❌ ' + (e && e.message ? e.message : e));
  console.error('[motion-models] اتأكد إن npm شغال والإنترنت متاح ثم شغّل: node get-motion-models.js');
  process.exit(1);
}
