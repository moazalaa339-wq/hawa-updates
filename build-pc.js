'use strict';
/* بيلد الكمبيوتر — أيقونة المحرك على الـ exe من غير Developer Mode
   1) يبني بـ electron-builder (signAndEditExecutable=false) — ما يعتمدش على winCodeSign
   2) بعد النجاح يحقن favicon.ico في HawaEngine.exe بأداة resedit (JS نقي)
   3) ينضّف الملفات المقفولة لو البرنامج شغال
   كل المخرجات في build-error.log */
const fs = require('fs');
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
    if (!fs.existsSync(ico)) {
      say('[أيقونة] favicon.ico مش موجود');
      return null;
    }
    fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
    const dest = path.join(ROOT, 'build', 'icon.ico');
    fs.copyFileSync(ico, dest);
    say('[أيقونة] تم تجهيز build/icon.ico (' + fs.statSync(dest).size + ' بايت)');
    return dest;
  } catch (e) {
    say('[أيقونة] فشل التجهيز: ' + e.message);
    return null;
  }
}

function cleanOutput() {
  if (process.platform === 'win32') {
    try { spawnSync('taskkill', ['/F', '/IM', 'HawaEngine.exe'], { stdio: 'ignore' }); } catch (_) {}
  }
  const unpacked = path.join(ROOT, 'release', 'win-unpacked');
  try {
    fs.rmSync(unpacked, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch (e) {
    say('[تحذير] مش قادر أمسح release\\win-unpacked — اقفل أي نافذة فاتحة عليه: ' + e.message);
  }
}

function run(args, label) {
  say('\n=== ' + label + ' ===');
  const c = cliCommand();
  const env = Object.assign({}, process.env, {
    CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    CI: process.env.CI || '1'
  });
  const r = spawnSync(c.cmd, c.args.concat(['--win', '--publish', 'never'], args, extra), {
    cwd: ROOT,
    env,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    shell: /\.cmd$/i.test(c.cmd)
  });
  const out = (r.stdout || '') + (r.stderr || '');
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
  log(out + '\nexit=' + r.status + (r.error ? ' error=' + r.error.message : '') + '\n');
  return { ok: r.status === 0 && !r.error, out: out + (r.error ? String(r.error.message) : '') };
}

/** حقن الأيقونة في الـ exe بـ resedit (من غير winCodeSign / Developer Mode) */
function injectIcon(exePath, icoPath) {
  if (!exePath || !icoPath || !fs.existsSync(exePath) || !fs.existsSync(icoPath)) {
    say('[أيقونة] مش هحقن — مسار ناقص');
    return false;
  }
  try {
    const ResEdit = require('resedit');
    const PELibrary = require('pe-library');

    const exeData = fs.readFileSync(exePath);
    const exe = PELibrary.NtExecutable.from(exeData, { ignoreCert: true });
    const res = PELibrary.NtExecutableResource.from(exe);

    const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
    const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
    const iconGroupID = groups.length ? groups[0].id : 1;
    const lang = groups.length ? groups[0].lang : 1033;

    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
      res.entries,
      iconGroupID,
      lang,
      iconFile.icons.map((item) => item.data)
    );

    res.outputResource(exe);
    const newData = exe.generate();
    fs.writeFileSync(exePath, Buffer.from(newData));
    say('[أيقونة] ✔ اتحقنت في: ' + path.relative(ROOT, exePath));
    return true;
  } catch (e) {
    say('[أيقونة] ✖ فشل الحقن: ' + e.message);
    log('injectIcon error: ' + (e.stack || e) + '\n');
    // لو resedit مش متثبت
    if (/Cannot find module/.test(String(e.message))) {
      say('  → شغّل: npm install  (عشان يتثبت resedit و pe-library)');
    }
    return false;
  }
}

function findExe() {
  const candidates = [
    path.join(ROOT, 'release', 'win-unpacked', 'HawaEngine.exe'),
    path.join(ROOT, 'release', 'win-unpacked', 'hawa-engine.exe')
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  try {
    const release = path.join(ROOT, 'release');
    if (!fs.existsSync(release)) return null;
    for (const name of fs.readdirSync(release)) {
      const dir = path.join(release, name);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir)) {
        if (/hawa.*\.exe$/i.test(f) && !/setup|installer|uninstall/i.test(f)) {
          return path.join(dir, f);
        }
      }
    }
  } catch (_) {}
  return null;
}

const iconPath = prepareIcon();
cleanOutput();

// بيلد عادي — ما فيش winCodeSign ولا Developer Mode
let res = run(['-c.win.signAndEditExecutable=false'], 'بيلد (من غير winCodeSign)');

if (!res.ok) {
  const lockIssue = /EBUSY|EPERM|resource busy|being used by another process/i.test(res.out);
  if (lockIssue) {
    say('\n[قفل ملفات] بقفل البرنامج وبنضّف وبعيد…');
    cleanOutput();
    res = run(['-c.win.signAndEditExecutable=false'], 'إعادة بعد تنضيف القفل');
  }
}

if (!res.ok) {
  say('\n✖ البيلد فشل. السطور الأخيرة:');
  say(res.out.split(/\r?\n/).filter(Boolean).slice(-25).join('\n'));
  say('\nالتفاصيل في: ' + LOG);
  process.exit(1);
}

// حقن الأيقونة بعد نجاح البيلد
say('\n=== حقن أيقونة المحرك في الـ exe ===');
const exe = findExe();
if (exe && iconPath) {
  injectIcon(exe, iconPath);
} else {
  say('[أيقونة] ما لقتش الـ exe أو ملف الأيقونة — تخطيت الحقن');
  if (!exe) say('  ابحث يدوياً في release\\win-unpacked\\');
}

say('\n✔ البيلد نجح — الـ Setup في فولدر release');
process.exit(0);
