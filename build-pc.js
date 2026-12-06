'use strict';
/* بيلد الكمبيوتر (v2.89.63) — غلاف حوالين electron-builder بيعالج أشهر أسباب فشل البيلد على ويندوز:
   1) winCodeSign: «Cannot create symbolic link» (ويندوز من غير Developer Mode / من غير أدمن) أو كاش تالف.
      ← بنمسح الكاش التالف ونعيد المحاولة، ولو لسه فاشل بنبني من غير تعديل أيقونة الـ exe (التنصيب بيشتغل عادي).
   2) ملفات مقفولة (EBUSY/EPERM) لأن HawaEngine شغال أو مجلد release مفتوح ← بنقفل البرنامج وننضّف release\win-unpacked.
   3) أيقونة ناقصة في build\icon.ico.
   كل مخرجات البيلد بتتسجل في build-error.log عشان تبعتها لو لسه فيه مشكلة. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = __dirname;
const LOG = path.join(ROOT, 'build-error.log');
const extra = process.argv.slice(2);
fs.writeFileSync(LOG, 'Hawa Engine PC build — ' + new Date().toISOString() + '\nnode ' + process.version + ' · ' + process.platform + '\n\n');
const log = (s) => { try { fs.appendFileSync(LOG, s); } catch (_) {} };
const say = (s) => { console.log(s); log(s + '\n'); };

function cliCommand() {
  if (process.env.HAWA_BUILDER_CLI) return { cmd: process.execPath, args: [process.env.HAWA_BUILDER_CLI] };
  try {
    const pkg = require.resolve('electron-builder/package.json', { paths: [ROOT] });
    const cli = path.join(path.dirname(pkg), 'cli.js');
    if (fs.existsSync(cli)) return { cmd: process.execPath, args: [cli] };
  } catch (_) {}
  return { cmd: process.platform === 'win32' ? 'npx.cmd' : 'npx', args: ['electron-builder'] };
}

function prepareIcon() {
  try {
    const ico = path.join(ROOT, 'favicon.ico');
    if (!fs.existsSync(ico)) return;
    fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
    fs.copyFileSync(ico, path.join(ROOT, 'build', 'icon.ico'));
  } catch (e) { log('icon: ' + e.message + '\n'); }
}

function cleanOutput() {
  if (process.platform === 'win32') {
    // لو البرنامج شغال هيقفل ملفاته ويفشّل البيلد
    try { spawnSync('taskkill', ['/F', '/IM', 'HawaEngine.exe'], { stdio: 'ignore' }); } catch (_) {}
  }
  const unpacked = path.join(ROOT, 'release', 'win-unpacked');
  try { fs.rmSync(unpacked, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
  catch (e) { say('[تحذير] مش قادر أمسح release\\win-unpacked — اقفل أي نافذة/مستكشف ملفات فاتح عليه: ' + e.message); }
}

function clearSignCache() {
  const bases = [];
  if (process.env.ELECTRON_BUILDER_CACHE) bases.push(process.env.ELECTRON_BUILDER_CACHE);
  if (process.env.LOCALAPPDATA) bases.push(path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache'));
  bases.push(path.join(os.homedir(), 'AppData', 'Local', 'electron-builder', 'Cache'));
  bases.push(path.join(os.homedir(), '.cache', 'electron-builder'));
  for (const b of bases) {
    for (const n of ['winCodeSign', 'nsis', 'nsis-resources']) {
      const d = path.join(b, n);
      try { if (fs.existsSync(d)) { fs.rmSync(d, { recursive: true, force: true }); say('[كاش] اتمسح: ' + d); } } catch (_) {}
    }
  }
}

function run(args, label) {
  say('\n=== ' + label + ' ===');
  const c = cliCommand();
  const env = Object.assign({}, process.env, { CSC_IDENTITY_AUTO_DISCOVERY: 'false', CI: process.env.CI || '1' });
  const r = spawnSync(c.cmd, c.args.concat(['--win', '--publish', 'never'], args, extra), {
    cwd: ROOT, env, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, shell: /\.cmd$/i.test(c.cmd)
  });
  const out = (r.stdout || '') + (r.stderr || '');
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  log(out + '\nexit=' + r.status + (r.error ? ' error=' + r.error.message : '') + '\n');
  return { ok: r.status === 0 && !r.error, out: out + (r.error ? String(r.error.message) : '') };
}

prepareIcon();
cleanOutput();

let res = run(['-c.win.signAndEditExecutable=false'], 'المحاولة 1: بيلد (من غير winCodeSign)');
if (!res.ok) {
  const o = res.out;
  const signIssue = /symbolic link|winCodeSign|rcedit|Cannot extract|7za|ERR_ELECTRON_BUILDER_CANNOT_EXECUTE|EEXIST|Access is denied/i.test(o);
  const lockIssue = /EBUSY|EPERM|resource busy|being used by another process/i.test(o);
  if (lockIssue) { say('\n[قفل ملفات] بقفل البرنامج وبنضّف release وبعيد المحاولة…'); cleanOutput(); }
  if (signIssue) { say('\n[winCodeSign] ويندوز مش قادر يفك أدوات التوقيع (محتاج Developer Mode أو تشغيل كأدمن) — بمسح الكاش وبعيد…'); clearSignCache(); }
  if (signIssue || lockIssue) res = run([], 'المحاولة 2: بعد التنضيف');
  if (!res.ok && (signIssue || /rcedit|winCodeSign/i.test(res.out))) {
    say('\n[بديل] بنبني من غير تعديل أيقونة الـ exe بـ rcedit (التنصيب نفسه بيشتغل عادي).');
    cleanOutput();
    res = run(['-c.win.signAndEditExecutable=false'], 'المحاولة 3: من غير signAndEditExecutable');
  }
}
if (res.ok) { say('\n✔ البيلد نجح — الـ Setup في فولدر release'); process.exit(0); }
say('\n✖ البيلد فشل. السطور الأخيرة من الخطأ:');
say(res.out.split(/\r?\n/).filter(Boolean).slice(-25).join('\n'));
say('\nالتفاصيل كاملة في: ' + LOG);
process.exit(1);
