'use strict';
/* يطبّق أيقونة المحرك (favicon.ico) على HawaEngine.exe بعد بيلد --dir وقبل ما يتعبّى الـ Setup.
   بيستخدم حزمة rcedit (فيها rcedit.exe جواها — مش محتاج winCodeSign ولا تحميل من النت).
   الاستخدام: node apply-icon.js [مسار الـ exe] [مسار الـ ico] */
const fs = require('fs');
const path = require('path');
const exe = path.resolve(process.argv[2] || 'release/win-unpacked/HawaEngine.exe');
const ico = path.resolve(process.argv[3] || 'favicon.ico');
const fail = (m) => { console.error('ERROR: ' + m); process.exit(1); };
if (!fs.existsSync(exe)) fail('الـ exe مش موجود: ' + exe);
if (!fs.existsSync(ico)) fail('الأيقونة مش موجودة: ' + ico);
let mod = null;
for (const n of ['rcedit', '@electron/rcedit']) { try { mod = require(n); console.log('using', n); break; } catch (_) {} }
if (!mod) fail('حزمة rcedit مش متسطّبة (npm i --no-save rcedit@4.0.1)');
const fn = typeof mod === 'function' ? mod : (mod.rcedit || mod.default);
if (typeof fn !== 'function') fail('واجهة rcedit غير متوقعة');
const before = fs.statSync(exe).size;
Promise.resolve(fn(exe, { icon: ico, 'version-string': { ProductName: 'HawaEngine', FileDescription: 'Hawa Engine', CompanyName: 'Hawa' } }))
  .then(() => { console.log('✔ icon applied to', exe, '(' + before + ' → ' + fs.statSync(exe).size + ' bytes)'); })
  .catch((e) => fail('rcedit فشل: ' + (e && e.message || e)));
