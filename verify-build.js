'use strict';
/* فحص قبل البيلد: بيتأكد إن كل صفحة وسكربت المحرك موجودين فعلاً قبل ما electron-builder يشتغل.
   لو ناقص حاجة بيوقف البيلد ويقول اسم الملف — بدل ما يطلع Setup شغال في الشكل بس صفحاته مكسورة.
   بيتشغّل تلقائي قبل `npm run dist` (predist في package.json). */
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;

/* ملفات لازم تكون موجودة عشان المحرك يشتغل كامل (شاشة اختيار الوضع، البناء، التشغيل، المتجر، VBC) */
const REQUIRED = [
  'main.js', 'hawa-server.js', 'preload.js', 'preload-exit.js', 'exit-confirm.html',
  'index.html', 'mode-select.html', 'splash.html', 'my-games.html', 'hawa-lib-add.js', 'projects.html', 'store.html',
  'build.html', 'hawa-online-test.js', 'hawa-online-test-frame.js', 'play.html', 'game.html', 'play-mode.html',
  'engine.js', 'play-runtime.js', 'style.css', 'three.min.js', 'peerjs.min.js', 'jszip.min.js', 'hawa-doc-readers.js', 'hawa-doc-viewer.js', 'hawa-pdf.min.js', 'hawa-pdf.worker.min.js', 'hawa-mammoth.min.js',
  'hawa-dir.js', 'hawa-advanced.js', 'hawa-fx.js', 'hawa-theme.css', 'hawa-vr-bridge.js', 'hawa-vr-editor.js',
  'vr-controller.html', 'vr-shapes.js', 'version.js', 'hawa-motion.js', 'get-motion-models.js', 'hawa-speech.js', 'get-speech-models.js',
  'favicon.ico', 'favicon.png', 'logo.png'
];

const problems = [];
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

for (const f of REQUIRED) if (!exists(f)) problems.push('ملف ناقص: ' + f);

/* كل صفحة HTML في الجذر: أي src/href محلي بيشاور على ملف مش موجود = مشكلة */
const SKIP_REF = /^(https?:|\/\/|data:|blob:|mailto:|#|javascript:)/i;
for (const name of fs.readdirSync(ROOT)) {
  if (!name.endsWith('.html')) continue;
  const html = fs.readFileSync(path.join(ROOT, name), 'utf8');
  const re = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    let ref = m[1].trim();
    if (!ref || SKIP_REF.test(ref)) continue;
    ref = ref.split('?')[0].split('#')[0];
    if (!ref || /[${}+]/.test(ref)) continue;          // قوالب JS داخل السكربت، مش ملفات
    if (ref.startsWith('/')) ref = ref.slice(1);
    if (!/\.(html|js|css|png|jpg|ico|json|mjs|woff2?)$/i.test(ref)) continue;
    if (!exists(ref)) problems.push(name + ' بيطلب ملف مش موجود: ' + ref);
  }
}

/* main.js بيعمل require لملفات محلية: كلها لازم تكون موجودة.
   updater اختياري (main.js بيلفّه في try/catch) — لو مش موجود بنطبع تحذير بس. */
const OPTIONAL_REQUIRE = new Set(['updater']);
const warnings = [];
for (const entry of ['main.js', 'hawa-server.js']) {
  const src = fs.readFileSync(path.join(ROOT, entry), 'utf8');
  const re = /require\(\s*['"]\.\/([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(src))) {
    const name = m[1].replace(/\.js$/, '');
    const base = name + '.js';
    if (!exists(base)) {
      if (OPTIONAL_REQUIRE.has(name)) warnings.push(entry + ' بيحاول يحمّل ' + base + ' (اختياري) — تحديث الكمبيوتر التلقائي مش متفعّل');
      else problems.push(entry + ' بيعمل require لملف مش موجود: ' + base);
    }
  }
}

if (problems.length) {
  console.error('\n[verify-build] ❌ البيلد اتوقف — فيه ملفات ناقصة:');
  for (const p of [...new Set(problems)]) console.error('   - ' + p);
  console.error('\nاصلح الملفات دي وبعدين شغّل البيلد تاني.');
  process.exit(1);
}
for (const w of warnings) console.warn('[verify-build] ⚠ ' + w);
/* v2.89.96: أدوات الكاميرا (إيد + جسم) لازم تكون جوه البيلد — لو ناقصة بنوقف البيلد */
const MOTION_REQUIRED = [
  'vendor/mediapipe/hands/hands.js', 'vendor/mediapipe/hands/hand_landmark_full.tflite',
  'vendor/mediapipe/hands/hands_solution_simd_wasm_bin.wasm', 'vendor/mediapipe/hands/hands_solution_packed_assets.data',
  'vendor/mediapipe/pose/pose.js', 'vendor/mediapipe/pose/pose_landmark_full.tflite',
  'vendor/mediapipe/pose/pose_solution_simd_wasm_bin.wasm', 'vendor/mediapipe/pose/pose_solution_packed_assets.data',
  'motion-solver-hands.html', 'motion-solver-pose.html'
];
const motionMissing = MOTION_REQUIRED.filter(f => !exists(f));
if (motionMissing.length) {
  console.error('\n[verify-build] ❌ أدوات الكاميرا (إيد/جسم) مش موجودة — شغّل: node get-motion-models.js');
  for (const f of motionMissing) console.error('   - ' + f);
  process.exit(1);
}
/* v2.89.174: ملفات التعرف على الكلام (Whisper + المكتبة) لازم تكون جوه البيلد عشان الأوامر الصوتية تشتغل أوفلاين */
const SPEECH_REQUIRED = ['vendor/speech/speech.json', 'vendor/speech/lib/transformers.min.js',
  'vendor/speech/lib/ort-wasm-simd-threaded.jsep.mjs', 'vendor/speech/lib/ort-wasm-simd-threaded.jsep.wasm'];
const speechMissing = SPEECH_REQUIRED.filter(f => !exists(f));
if (speechMissing.length) {
  console.error('\n[verify-build] ❌ ملفات التعرف على الكلام مش موجودة — شغّل: node get-speech-models.js');
  for (const f of speechMissing) console.error('   - ' + f);
  process.exit(1);
}
console.log('[verify-build] ✔ كل ملفات المحرك موجودة (' + REQUIRED.length + ' ملف أساسي + أدوات الكاميرا)');
