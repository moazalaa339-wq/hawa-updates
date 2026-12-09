'use strict';
/* بيلد الكمبيوتر (v2.89.64) — غلاف حوالين electron-builder:
   1) winCodeSign / symbolic link على ويندوز بدون Developer Mode
   2) ملفات مقفولة (HawaEngine.exe شغال)
   3) أيقونة الـ exe: بعد البيلد بنطبّق favicon.ico على HawaEngine.exe بـ rcedit
      (لأن signAndEditExecutable=false بيخلّي الـ exe بالأيقونة الافتراضية)
   كل المخرجات في build-error.log */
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
    if (!fs.existsSync(ico)) { say('[أيقونة] favicon.ico مش موجود'); return; }
    fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
    fs.copyFileSync(ico, path.join(ROOT, 'build', 'icon.ico'));
    // electron-builder بيدوّر كمان على build/icon.ico و favicon.ico
    say('[أيقونة] اتنسخت لـ build/icon.ico');
  } catch (e) { log('icon: ' + e.message + '\n'); }
}

function cleanOutput() {
  if (process.platform === 'win32') {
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

function findRcedit() {
  const names = process.platform === 'win32'
    ? ['rcedit-x64.exe', 'rcedit.exe', 'rcedit-x86.exe']
    : ['rcedit-x64.exe', 'rcedit.exe'];
  const bases = [];
  if (process.env.ELECTRON_BUILDER_CACHE) bases.push(process.env.ELECTRON_BUILDER_CACHE);
  if (process.env.LOCALAPPDATA) bases.push(path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache'));
  bases.push(path.join(os.homedir(), 'AppData', 'Local', 'electron-builder', 'Cache'));
  bases.push(path.join(os.homedir(), '.cache', 'electron-builder'));
  // electron-builder بيحط rcedit جوه winCodeSign
  for (const b of bases) {
    const win = path.join(b, 'winCodeSign');
    if (!fs.existsSync(win)) continue;
    try {
      const walk = (dir, depth) => {
        if (depth > 4) return null;
        let entries;
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return null; }
        for (const e of entries) {
          const full = path.join(dir, e.name);
          if (e.isFile() && names.includes(e.name)) return full;
          if (e.isDirectory()) {
            const f = walk(full, depth + 1);
            if (f) return f;
          }
        }
        return null;
      };
      const found = walk(win, 0);
      if (found) return found;
    } catch (_) {}
  }
  // PATH
  for (const n of names) {
    try {
      const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [n], { encoding: 'utf8' });
      if (r.status === 0 && r.stdout) {
        const line = r.stdout.split(/\r?\n/).filter(Boolean)[0];
        if (line && fs.existsSync(line.trim())) return line.trim();
      }
    } catch (_) {}
  }
  return null;
}

/** يطبّق favicon.ico على HawaEngine.exe بعد البيلد (لأن signAndEditExecutable=false بيسيب أيقونة إلكترون الافتراضية) */
function applyExeIcon() {
  const exe = path.join(ROOT, 'release', 'win-unpacked', 'HawaEngine.exe');
  const ico = path.join(ROOT, 'favicon.ico');
  const icoBuild = path.join(ROOT, 'build', 'icon.ico');
  const iconPath = fs.existsSync(ico) ? ico : (fs.existsSync(icoBuild) ? icoBuild : null);
  if (!fs.existsSync(exe)) {
    say('[أيقونة exe] مفيش HawaEngine.exe في release/win-unpacked');
    return false;
  }
  if (!iconPath) {
    say('[أيقونة exe] مفيش favicon.ico');
    return false;
  }

  // 1) جرب @electron/rcedit أو rcedit من npm (شغال على ويندوز)
  const tryNodeRcedit = () => {
    try {
      let rcedit;
      try { rcedit = require('@electron/rcedit'); } catch (_) {
        try { rcedit = require('rcedit'); } catch (_) { return false; }
      }
      const fn = rcedit.rcedit || rcedit;
      if (typeof fn !== 'function') return false;
      // sync API في بعض الإصدارات، async في غيرها
      const result = fn(exe, { icon: iconPath });
      if (result && typeof result.then === 'function') {
        // مش هنستخدم async هنا — نسقط للـ binary
        return false;
      }
      say('[أيقونة exe] اتطبقت عبر @electron/rcedit');
      return true;
    } catch (e) {
      log('node-rcedit: ' + e.message + '\n');
      return false;
    }
  };

  if (process.platform === 'win32' && tryNodeRcedit()) return true;

  // 2) binary rcedit من كاش electron-builder
  const bin = findRcedit();
  if (bin) {
    say('[أيقونة exe] rcedit: ' + bin);
    const args = [exe, '--set-icon', iconPath];
    let r;
    if (process.platform === 'win32') {
      r = spawnSync(bin, args, { encoding: 'utf8' });
    } else {
      // على لينكس (GitHub Actions) نشغّل rcedit عبر wine إن وُجد
      const wine = spawnSync('which', ['wine'], { encoding: 'utf8' });
      if (wine.status === 0) {
        r = spawnSync('wine', [bin].concat(args), { encoding: 'utf8' });
      } else {
        r = spawnSync(bin, args, { encoding: 'utf8' });
      }
    }
    const out = ((r.stdout || '') + (r.stderr || '')).trim();
    if (out) log('rcedit-out: ' + out + '\n');
    if (r.status === 0) {
      say('[أيقونة exe] ✔ اتطبقت على HawaEngine.exe');
      return true;
    }
    say('[أيقونة exe] rcedit فشل (status=' + r.status + ') — ' + (out || r.error && r.error.message || ''));
  } else {
    say('[أيقونة exe] rcedit مش موجود في الكاش — هنجرب npx @electron/rcedit');
  }

  // 3) npx @electron/rcedit (يحمّل الأداة لو مش موجودة)
  if (process.platform === 'win32') {
    const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    const r = spawnSync(npx, ['--yes', '@electron/rcedit', exe, '--set-icon', iconPath], {
      encoding: 'utf8', shell: true, cwd: ROOT, timeout: 120000
    });
    const out = ((r.stdout || '') + (r.stderr || '')).trim();
    if (out) log('npx-rcedit: ' + out + '\n');
    if (r.status === 0) {
      say('[أيقونة exe] ✔ اتطبقت عبر npx @electron/rcedit');
      return true;
    }
    say('[أيقونة exe] npx rcedit فشل — الـ Setup هيفضل بالأيقونة، والـ exe ممكن يفضل بأيقونة إلكترون الافتراضية');
  } else {
    // CI لينكس: electron-builder مع signAndEditExecutable=true المفروض يكون طبّق الأيقونة
    say('[أيقونة exe] على منصة غير ويندوز — نعتمد على electron-builder (لو signAndEditExecutable شغال)');
  }
  return false;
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

// على CI (لينكس/ماك) جرّب أولاً مع تعديل الـ exe عشان الأيقونة تتكتب
// على ويندوز المحلي: signAndEditExecutable=false عشان مايفشلش بسبب symbolic link
const isCI = !!(process.env.CI || process.env.GITHUB_ACTIONS);
const preferEdit = isCI || process.platform !== 'win32';

let res;
if (preferEdit) {
  res = run([], 'المحاولة 1: بيلد كامل (مع تعديل أيقونة الـ exe)');
  if (!res.ok) {
    const o = res.out;
    const signIssue = /symbolic link|winCodeSign|rcedit|Cannot extract|7za|ERR_ELECTRON_BUILDER_CANNOT_EXECUTE|EEXIST|Access is denied/i.test(o);
    if (signIssue) {
      say('\n[winCodeSign] مشكلة أدوات التوقيع — بمسح الكاش وببني من غير signAndEditExecutable…');
      clearSignCache();
      cleanOutput();
      res = run(['-c.win.signAndEditExecutable=false'], 'المحاولة 2: من غير signAndEditExecutable');
    }
  }
} else {
  res = run(['-c.win.signAndEditExecutable=false'], 'المحاولة 1: بيلد (من غير winCodeSign)');
  if (!res.ok) {
    const o = res.out;
    const signIssue = /symbolic link|winCodeSign|rcedit|Cannot extract|7za|ERR_ELECTRON_BUILDER_CANNOT_EXECUTE|EEXIST|Access is denied/i.test(o);
    const lockIssue = /EBUSY|EPERM|resource busy|being used by another process/i.test(o);
    if (lockIssue) { say('\n[قفل ملفات] بقفل البرنامج وبنضّف release وبعيد المحاولة…'); cleanOutput(); }
    if (signIssue) { say('\n[winCodeSign] بمسح الكاش وبعيد…'); clearSignCache(); }
    if (signIssue || lockIssue) res = run(['-c.win.signAndEditExecutable=false'], 'المحاولة 2: بعد التنضيف');
  }
}

if (res.ok) {
  // بعد نجاح البيلد: تأكد إن أيقونة المحرك متطبّقة على الـ exe
  say('\n=== تطبيق أيقونة المحرك على HawaEngine.exe ===');
  applyExeIcon();
  say('\n✔ البيلد نجح — الـ Setup في فولدر release');
  process.exit(0);
}
say('\n✖ البيلد فشل. السطور الأخيرة من الخطأ:');
say(res.out.split(/\r?\n/).filter(Boolean).slice(-25).join('\n'));
say('\nالتفاصيل كاملة في: ' + LOG);
process.exit(1);
