'use strict';
/* الافتراضي دلوقتي Moonshine Tiny Arabic. ترخيصه Moonshine AI Community License (الاستخدام التجاري
   محتاج تسجيل، ومتاح لأقل من مليون دولار إيراد سنوي). للرجوع لـ Whisper: --base */
/* v2.89.174: بيجهّز ملفات التعرف على الكلام (Whisper) جوه البيلد عشان تشتغل أوفلاين من أول مرة.
   - المكتبة + الـ WASM: من حزمة npm  @huggingface/transformers  (النسخة مثبتة)  -> vendor/speech/lib
   - الموديل: Xenova/whisper-base (مضغوط q8، حوالي 80MB) -> vendor/speech/models/Xenova/whisper-base
     (base الافتراضي). الأدق: node get-speech-models.js --small (~250MB) · الأصغر: --tiny (~40MB)
   بيتشغّل من prestart / predist / الريليس / بناء الـ APK. آمن نشغله أكتر من مرة (بيتخطى الموجود). */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');

const ROOT = __dirname;
const WIN = process.platform === 'win32';
const LIB_PKG = { name: '@huggingface/transformers', version: '3.7.6' };
const LIB_FILES = ['transformers.min.js', 'ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'];
/* اختيار الموديل:  --tiny (~40MB) · --base (~80MB، الافتراضي) · --small (~250MB، الأدق) · --model=<repo> (أي Whisper ONNX مضغوط q8 على HuggingFace)
   أو بمتغير HAWA_SPEECH_MODEL. الأكبر = أدق في اللهجة والنطق بس أبطأ وأتقل في البيلد. */
const argModel = (process.argv.find(a => a.startsWith('--model=')) || '').slice(8) || process.env.HAWA_SPEECH_MODEL || '';
let MODEL = argModel ? argModel
  : process.argv.includes('--small') ? 'Xenova/whisper-small'
  : process.argv.includes('--tiny') ? 'Xenova/whisper-tiny'
  : process.argv.includes('--base') ? 'Xenova/whisper-base'
  : 'onnx-community/moonshine-tiny-ar-ONNX';   // الافتراضي: عربي متخصص (~30MB)
const HOSTS = ['https://huggingface.co', 'https://hf-mirror.com'];
const ONNX = ['onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx'];
const OUT = path.join(ROOT, 'vendor', 'speech');
const LIB_DIR = path.join(OUT, 'lib');
let MODEL_DIR = path.join(OUT, 'models', ...MODEL.split('/'));
const log = m => console.log('[speech-models] ' + m);

function get(url, redirects = 6) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'hawa-engine' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume(); return resolve(get(new URL(res.headers.location, url).href, redirects - 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode + ' ' + url)); }
      resolve(res);
    }).on('error', reject);
  });
}
async function download(rel, dest) {
  let lastErr;
  for (const host of HOSTS) {
    try {
      const res = await get(host + '/' + MODEL + '/resolve/main/' + rel);
      const total = +res.headers['content-length'] || 0, tmp = dest + '.part';
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      await new Promise((ok, bad) => {
        const ws = fs.createWriteStream(tmp); let got = 0, shown = 0;
        res.on('data', c => { got += c.length; if (total > 8e6 && got - shown > 8e6) { shown = got; log('  ' + rel + ' ' + Math.round(got / 1e6) + '/' + Math.round(total / 1e6) + 'MB'); } });
        res.on('error', bad); ws.on('error', bad); ws.on('finish', ok); res.pipe(ws);
      });
      if (total && fs.statSync(tmp).size !== total) throw new Error('حجم الملف غلط: ' + rel);
      fs.renameSync(tmp, dest);
      return;
    } catch (e) { lastErr = e; log('فشل من ' + host + ': ' + e.message); }
  }
  throw lastErr;
}
async function listSmallFiles() {
  let lastErr;
  for (const host of HOSTS) {
    try {
      const res = await get(host + '/api/models/' + MODEL);
      let body = ''; for await (const c of res) body += c;
      return JSON.parse(body).siblings.map(s => s.rfilename)
        .filter(f => !f.includes('/') && /\.(json|txt)$/i.test(f) && f !== '.gitattributes');
    } catch (e) { lastErr = e; }
  }
  /* لو قايمة الملفات مش متاحة: الأساسيات */
  log('قايمة الملفات مش متاحة (' + (lastErr && lastErr.message) + ') — هنحمّل الملفات الأساسية');
  return ['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json'];
}

function installLib() {
  const marker = path.join(LIB_DIR, '.version');
  if (LIB_FILES.every(f => fs.existsSync(path.join(LIB_DIR, f))) && fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim() === LIB_PKG.version) {
    log('المكتبة موجودة بالفعل'); return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hawa-speech-'));
  try {
    log('بنحمّل ' + LIB_PKG.name + '@' + LIB_PKG.version + ' ...');
    const out = execFileSync(WIN ? 'npm.cmd' : 'npm', ['pack', LIB_PKG.name + '@' + LIB_PKG.version, '--pack-destination', tmp, '--json', '--silent'],
      { cwd: tmp, encoding: 'utf8', shell: WIN, stdio: ['ignore', 'pipe', 'inherit'] });
    const file = path.join(tmp, JSON.parse(out.trim())[0].filename);
    execFileSync('tar', ['-xzf', file, '-C', tmp], { stdio: 'inherit' });
    fs.rmSync(LIB_DIR, { recursive: true, force: true });
    fs.mkdirSync(LIB_DIR, { recursive: true });
    for (const f of LIB_FILES) fs.copyFileSync(path.join(tmp, 'package', 'dist', f), path.join(LIB_DIR, f));
    fs.writeFileSync(marker, LIB_PKG.version + '\n');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function installModel() {
  const done = path.join(MODEL_DIR, '.complete');
  if (fs.existsSync(done) && ONNX.every(f => fs.existsSync(path.join(MODEL_DIR, f)))) { log('الموديل موجود بالفعل: ' + MODEL); return; }
  log('بنحمّل الموديل ' + MODEL + ' (مرة واحدة بس) ...');
  const small = await listSmallFiles();
  for (const rel of [...small, ...ONNX]) {
    const dest = path.join(MODEL_DIR, ...rel.split('/'));
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) continue;
    await download(rel, dest);
  }
  fs.writeFileSync(done, new Date().toISOString() + '\n');
}

(async () => {
  try {
    installLib();
    await installModel();
    /* مع Moonshine العربي بننزّل كمان موديل الإنجليزي (ترخيصه MIT) */
    const main = MODEL, en = /moonshine-tiny-ar/i.test(main) ? 'onnx-community/moonshine-tiny-ONNX' : '';
    if (en) { MODEL = en; MODEL_DIR = path.join(OUT, 'models', ...en.split('/')); await installModel(); MODEL = main; }
    const keep = [main, en];
    /* نشيل أي موديل تاني قديم (مثلاً tiny) عشان البيلد ما يتقلش */
    const mroot = path.join(OUT, 'models');
    if (fs.existsSync(mroot)) for (const o of fs.readdirSync(mroot)) {
      const op = path.join(mroot, o);
      for (const d of fs.readdirSync(op)) if (!keep.includes(o + '/' + d)) { fs.rmSync(path.join(op, d), { recursive: true, force: true }); log('اتشال موديل قديم: ' + o + '/' + d); }
    }
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'speech.json'), JSON.stringify({ model: MODEL, en: en || undefined, lib: LIB_PKG.version }) + '\n');
    log('ملفات التعرف على الكلام جاهزة ✔');
  } catch (e) {
    console.error('[speech-models] ❌ ' + (e && e.message ? e.message : e));
    console.error('[speech-models] اتأكد إن الإنترنت متاح (huggingface.co) ثم شغّل: node get-speech-models.js');
    process.exit(1);
  }
})();
