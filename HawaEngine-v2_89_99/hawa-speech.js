/* Hawa Speech — التعرّف على الكلام (Game.speech)
   بيشتغل طول ما زر المايك مفتوح وفيه سكربت مستني كلام.
   محرّكين: web = تعرّف المتصفح (محتاج نت)، local = Whisper جوه الجهاز (من ملفات البيلد في vendor/speech، من غير نت).
   v2.89.174: الأمر الصوتي بيتنفذ عند كل اللاعبين أونلاين في نفس اللحظة (opts.sync)، والموديل بيتحمّل من البيلد وبيسخّن قبل أول كلام. */
(function () {
  'use strict';
  const H = {}; window.HawaSpeech = H;
  const BASE = 'vendor/speech/';
  /* الصفحة بتتفتح على /games/offline و/playing… فالمسار النسبي كان بيروح /games/vendor (صفحة غلط). لازم من جذر السيرفر */
  const abs = p => /^https?:$/.test(location.protocol) ? location.origin + '/' + p : new URL(p, document.baseURI).href;
  const log = (...a) => { try { console.log('[speech]', ...a); } catch (_) {} };
  const CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6';
  let pkg = null, pkgTried = false;   // vendor/speech/speech.json: {model, lib} — موجود لو البيلد جهّز الملفات
  async function loadPkg() {
    if (pkgTried) return pkg; pkgTried = true;
    try {
      const r = await fetch(abs(BASE + 'speech.json'), { cache: 'no-store' });
      const j = r.ok ? await r.json() : null;
      if (j && j.model) pkg = j;
    } catch (_) {}
    log(pkg ? 'ملفات التعرف المحلية موجودة: ' + pkg.model : 'ملفات vendor/speech مش موجودة — هجرّب من النت');
    return pkg;
  }
  const DEF_MODEL = 'onnx-community/moonshine-tiny-ar-ONNX';
  const EN_MODEL = 'onnx-community/moonshine-tiny-ONNX';
  const isMoon = () => /moonshine/i.test(pkg ? pkg.model : DEF_MODEL);
  /* تجهيز الصوت: يعلّي الصوت الواطي ويزود ربع ثانية سكوت قبل وبعد (الكلمات القصيرة بتتقطع من غيرها) */
  function prepare(a) {
    let peak = 0; for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]));
    const gain = peak > 0.01 ? Math.min(8, 0.9 / peak) : 1;
    const out = new Float32Array(a.length + 8000);
    for (let i = 0; i < a.length; i++) out[4000 + i] = a[i] * gain;
    return out;
  }
  const LANGS = { ar: 'arabic', en: 'english', fr: 'french', de: 'german', es: 'spanish', it: 'italian', tr: 'turkish', ru: 'russian', zh: 'chinese', ja: 'japanese', ko: 'korean', hi: 'hindi', pt: 'portuguese', fa: 'persian', ur: 'urdu', he: 'hebrew', nl: 'dutch', pl: 'polish', id: 'indonesian', sw: 'swahili' };
  const textFns = new Set(), cmds = new Set(), stateFns = new Set();
  let cfg = { lang: null, engine: 'auto', debug: false };
  let active = null, state = 'idle', error = '', last = '', webBroken = false, lastLoadTry = 0;

  const mic = () => (typeof window.HawaVoice === 'object' ? window.HawaVoice : null);
  const tell = t => { const m = mic(); if (m && m.say) try { m.say(t); } catch (_) {} };
  function setState(s, e) {
    state = s; error = e || '';
    stateFns.forEach(f => { try { f(H.status()); } catch (x) { console.warn('speech state', x); } });
  }

  /* ===== مطابقة الكلام (عربي/إنجليزي/أي لغة) ===== */
  H.normalize = s => String(s || '').toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  /* بصمة صوتية: الحروف المتقاربة في النطق (ث/س/ص، ذ/ز/ظ، ض/د، ط/ت، ق/ك، ه/ح) بقت حرف واحد — Whisper الصغير بيلخبطهم */
  const fold = s => s.replace(/[ثص]/g, 'س').replace(/[ذظ]/g, 'ز').replace(/ض/g, 'د').replace(/ط/g, 'ت').replace(/[قغ]/g, 'ك').replace(/ح/g, 'ه').replace(/[وي]$/g, '');
  /* الحروف الساكنة بس (من غير ا و ي ى والحروف اللينة الإنجليزي) + تقارب النطق */
  const skeleton = s => fold(String(s).replace(/ /g, '')).replace(/[اويى]/g, '').replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1');
  function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[b.length];
  }
  /* الجملة موجودة جوه الكلام؟ على حدود الكلمات، مع سماحية غلطة صغيرة في الجمل الطويلة */
  H.match = (text, phrase) => {
    const t = H.normalize(text), p = H.normalize(phrase);
    if (!t || !p) return false;
    if ((' ' + t + ' ').includes(' ' + p + ' ')) return true;
    const rawWords = t.split(' '), words = rawWords.map(fold), n = p.split(' ').length, flat = fold(p).replace(/ /g, '');
    const allow = flat.length >= 5 ? Math.floor(flat.length * 0.25) : (flat.length === 4 ? 1 : 0);
    const pk = skeleton(p);
    /* هيكل الحروف الساكنة: «يلوبين» = «يلا بينا» (الحروف اللينة بتتغيّر كتير مع النطق السريع واللهجة) */
    const skAllow = pk.length >= 6 ? 1 : 0;
    for (let size = Math.max(1, n - 1); size <= n + 1; size++)
      for (let i = 0; i + size <= words.length; i++) {
        if (distance(words.slice(i, i + size).join(''), flat) <= allow) return true;
        if (pk.length >= 3) {
          const win = rawWords.slice(i, i + size).join('');
          if (win.length >= flat.length * 0.7 && distance(skeleton(win), pk) <= skAllow && distance(fold(win), flat) <= Math.ceil(flat.length * 0.5)) return true;
        }
      }
    return false;
  };

  /* ===== المزامنة أونلاين: اللي اتكلم بينفّذ فوراً وبيبعت رسالة صغيرة والباقي بينفّذ نفس الأمر ===== */
  const SID = Math.random().toString(36).slice(2, 10);
  const seen = new Map();   // مفتاح الأمر -> آخر وقت اتنفذ (منع التكرار)
  const online = () => { try { return !!(window.NetMP && window.NetMP.on); } catch (_) { return false; } };
  const send = m => { try { const E = window.HawaEngine; if (E && E.netSend) E.netSend(m); } catch (_) {} };
  function fire(c, text, phrase, info) {
    const key = H.normalize(phrase), now = Date.now();
    if (now - (seen.get(key) || 0) < 1200) return false;   // نفس الجملة (مؤقت + نهائي) ما تتنفذش مرتين
    seen.set(key, now);
    try { c.fn(text, phrase, info); } catch (x) { console.warn('speech command', x); }
    return true;
  }
  /* بينده الأوامر المطابقة. done: أوامر اتنفذت في نفس الجملة (عشان ما تتكررش) */
  function runCommands(text, done, early) {
    let hit = false;
    cmds.forEach(c => {
      if (done.has(c)) return;
      const phrase = c.phrases.find(p => early ? H.normalize(text).includes(H.normalize(p)) : H.match(text, p));
      if (!phrase) return;
      if (fire(c, text, phrase, { local: true, from: 'me', engine: active ? active.engine : null })) {
        done.add(c); hit = true;
        if (c.sync && online()) send({ t: 'speech', sid: SID, p: H.normalize(phrase), x: String(text).slice(0, 80) });
      } else done.add(c);
    });
    return hit;
  }
  /* رسالة جاية من لاعب تاني: ننفّذ الأوامر المتزامنة اللي عندنا بنفس العبارة */
  H.onRemote = msg => {
    if (!msg || msg.sid === SID || !msg.p) return;
    cmds.forEach(c => {
      if (!c.sync) return;
      const phrase = c.phrases.find(p => H.normalize(p) === msg.p);
      if (phrase) fire(c, msg.x || phrase, phrase, { local: false, from: msg.sid, engine: 'net' });
    });
  };
  function deliver(text, info, done) {
    last = text;
    if (info.final) { log('سمعت (' + (info.engine || '') + '):', text); if (cfg.debug) tell('🎧 سمعت: ' + text); }
    textFns.forEach(f => { try { f(text, info); } catch (x) { console.warn('speech text', x); } });
    /* محرّك المتصفح: بنلحق الأمر من الكلام المؤقت (قبل ما اللاعب يخلّص الجملة) لو العبارة كاملة موجودة */
    if (info.final || info.engine === 'web') runCommands(text, done || new Set(), !info.final);
  }

  /* ===== محرّك المتصفح ===== */
  const WebSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  const webUsable = () => !!WebSR() && !webBroken && !/Electron/i.test(navigator.userAgent) && navigator.onLine !== false;
  function startWeb() {
    const R = WebSR(), r = new R();
    let stopped = false;
    r.lang = !cfg.lang || cfg.lang === 'ar' ? 'ar-EG' : (cfg.lang === 'en' ? 'en-US' : cfg.lang);
    r.continuous = true; r.interimResults = true;
    r.onresult = ev => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i], text = String(res[0].transcript || '').trim();
        if (text) deliver(text, { final: !!res.isFinal, lang: r.lang, engine: 'web' });
      }
    };
    r.onerror = ev => {
      if (['network', 'service-not-allowed', 'language-not-supported', 'audio-capture'].includes(ev.error)) {
        webBroken = true; stopped = true; stopEngine(); refresh();
      }
    };
    r.onend = () => { if (!stopped) setTimeout(() => { if (!stopped) try { r.start(); } catch (_) {} }, 250); };
    r.start();
    setState('listening');
    return { engine: 'web', stop() { stopped = true; try { r.abort(); } catch (_) {} } };
  }

  /* ===== محرّك Whisper المحلي (في Worker عشان اللعبة ما تهنّجش) ===== */
  let worker = null, ready = false, seq = 0, loading = null;
  const jobs = new Map();
  function workerSource(local, model, en) {
    const moon = /moonshine/i.test(model);
    const lib = local ? abs(BASE + 'lib/transformers.min.js') : CDN + '/dist/transformers.min.js';
    return `
      let asr = null;
      const load = async (model) => {
        const { pipeline, env } = await import('${lib}');
        ${local ? `env.allowRemoteModels = false; env.allowLocalModels = true;
        env.localModelPath = '${abs(BASE + 'models/')}';
        env.backends.onnx.wasm.wasmPaths = '${abs(BASE + 'lib/')}';` : `env.allowLocalModels = false;`}
        try { if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.min(4, self.navigator.hardwareConcurrency || 2); else env.backends.onnx.wasm.numThreads = 1; } catch (e) {}
        const p = await pipeline('automatic-speech-recognition', model, { dtype: 'q8', device: 'wasm' });
        ${moon ? '// خطأ في المكتبة مع Moonshine: المعالج من غير tokenizer — بنركّبه من الـ pipeline\n        p.processor.components.tokenizer = p.tokenizer;' : ''}
        try { await p(new Float32Array(16000), ${moon ? '{ max_new_tokens: 4 }' : "{ language: 'arabic', task: 'transcribe', max_new_tokens: 4 }"}); } catch (e) {}   // تسخين
        return p;
      };
      onmessage = async e => {
        const m = e.data;
        try {
          if (!asr) asr = Promise.all([load('${model}'), ${en ? `load('${en}')` : 'null'}]).then(ps => { postMessage({ ready: true }); return ps; });
          const [main, eng] = await asr;
          const useEn = !!eng && m.language === 'english';
          const p = useEn ? eng : main;
          if (!m.audio) return;
          const out = await p(m.audio, ${moon ? '{ max_new_tokens: Math.min(130, Math.ceil(m.audio.length / 16000 * (useEn ? 6.5 : 13)) + 2) }' : "{ language: m.language, task: 'transcribe', max_new_tokens: 28, num_beams: 1, do_sample: false }"});
          postMessage({ id: m.id, text: out.text });
        } catch (x) { asr = null; postMessage({ id: m.id, error: String(x && x.message || x) }); }
      };`;
  }
  async function getWorker() {
    if (worker) return worker;
    if (loading) return loading;
    loading = (async () => {
      const info = await loadPkg();
      const src = workerSource(!!info, info ? info.model : DEF_MODEL, info ? info.en : EN_MODEL);
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), { type: 'module' });
      worker.onmessage = e => {
        const m = e.data;
        if (m.ready) { ready = true; log('الموديل جاهز'); if (active && active.engine === 'local') { setState('listening'); tell('🎙 التعرّف على الكلام جاهز — اتكلم'); } return; }
        const job = jobs.get(m.id); jobs.delete(m.id);
        if (m.error) failLocal(m.error);
        if (job) job(m.error ? '' : String(m.text || '').trim());
      };
      worker.onerror = e => failLocal(e.message || 'worker');
      return worker;
    })();
    try { return await loading; } finally { loading = null; }
  }
  /* بنسخّن الموديل أول ما سكربت يسجّل أمر صوتي (من غير ما ننتظر اللاعب يفتح المايك) */
  H.preload = () => { if (!worker && !loading && Date.now() - lastLoadTry > 15000 && !webUsable()) getWorker().then(w => w.postMessage({ id: 0 })).catch(() => {}); };
  function failLocal(msg) {
    console.warn('[speech] فشل المحرك المحلي:', msg);
    jobs.forEach(j => j('')); jobs.clear();
    if (worker) worker.terminate();
    worker = null; ready = false; lastLoadTry = Date.now();
    stopEngine();
    setState('error', 'تعذّر تحميل التعرّف على الكلام: ' + msg + (pkg ? '' : ' (ملفات vendor/speech ناقصة — شغّل: node get-speech-models.js)'));
    tell(pkg ? '⚠ فشل تحميل التعرّف على الكلام: ' + String(msg).slice(0, 90) : '⚠ ملفات التعرّف مش موجودة — شغّل: node get-speech-models.js');
  }
  const transcribe = (audio, language) => new Promise(res => {
    const id = ++seq; jobs.set(id, res);
    getWorker().then(w => w.postMessage({ id, audio, language }), () => res(''));
  });
  /* جملة كاملة: عربي الأول، ولو مفيش أمر اتطابق بيعيد بالإنجليزي. أو اللغة اللي السكربت طلبها */
  async function handle(audio) {
    /* بنشغّل لغة واحدة بس لو كل الأوامر بنفس الحروف (أسرع بمرتين) */
    let hasAr = false, hasEn = false;
    cmds.forEach(c => c.phrases.forEach(p => { if (/[\u0600-\u06ff]/.test(p)) hasAr = true; if (/[a-z]/i.test(p)) hasEn = true; }));
    const langs = cfg.lang ? [cfg.lang.slice(0, 2)] : (hasAr && hasEn ? ['ar', 'en'] : hasEn ? ['en'] : ['ar']);
    const done = new Set();
    /* Moonshine: موديل للعربي وموديل للإنجليزي. من غير الإنجليزي (بيلد قديم) تشغيلة عربي واحدة */
    const hasEnModel = !pkg || !!pkg.en;
    for (const l of (!isMoon() ? langs : hasEnModel ? [...new Set(langs.map(x => x === 'en' ? 'en' : 'ar'))] : ['ar'])) {
      const text = await transcribe(audio, LANGS[l] || l);
      if (!active) return;
      if (!text) continue;
      deliver(text, { final: true, lang: l, engine: 'local' }, done);
      if (done.size) break;
    }
  }
  function startLocal(stream) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC({ sampleRate: 16000 });
    let stopped = false, busy = false, waiting = null, noise = 0.004, chunks = [], pre = [], voiced = 0, quiet = 0, total = 0, node = null, src = null;
    const tap = `registerProcessor('hawa-speech-tap', class extends AudioWorkletProcessor {
      constructor() { super(); this.b = new Float32Array(1600); this.n = 0; }
      process(i) { const c = i[0] && i[0][0]; if (c) for (let k = 0; k < c.length; k++) { this.b[this.n++] = c[k]; if (this.n === 1600) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; }
    });`;
    function flush() {
      const parts = chunks, len = total, spoken = voiced;
      chunks = []; total = 0; voiced = 0; quiet = 0;
      if (spoken < 2) return;
      const audio = new Float32Array(len); let at = 0;
      parts.forEach(p => { audio.set(p, at); at += p.length; });
      run(prepare(audio));
    }
    /* لو الموديل لسه شغال على جملة: آخر جملة تستنى دورها بدل ما تترمي */
    function run(audio) {
      if (busy) { waiting = audio; return; }
      busy = true;
      handle(audio).finally(() => { busy = false; const next = waiting; waiting = null; if (next && !stopped) run(next); });
    }
    /* كل قطعة 0.1 ثانية: بنجمّع من أول ما الصوت يعلى لحد سكوت 0.5 ثانية (أقصى 10 ثواني) */
    function onChunk(b) {
      let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i];
      /* الحد بيتظبط على دوشة المكان: مايك واطي يتسمع، ومكان دوشة ما يشغلش التعرف على الفاضي */
      const rms = Math.sqrt(s / b.length), loud = rms > Math.min(0.05, Math.max(0.006, noise * 3));
      if (!chunks.length && !loud) noise = noise * 0.9 + rms * 0.1;
      if (!chunks.length) {
        pre.push(b); if (pre.length > 3) pre.shift();
        if (loud) { chunks = pre.slice(); total = chunks.length * b.length; pre = []; voiced = 1; }
        return;
      }
      chunks.push(b); total += b.length;
      if (loud) { voiced++; quiet = 0; } else quiet++;
      if (quiet >= 5 || total >= 160000) flush();
    }
    const url = URL.createObjectURL(new Blob([tap], { type: 'text/javascript' }));
    ac.audioWorklet.addModule(url).then(() => {
      if (stopped) return;
      src = ac.createMediaStreamSource(stream);
      node = new AudioWorkletNode(ac, 'hawa-speech-tap');
      node.port.onmessage = e => onChunk(e.data);
      src.connect(node); node.connect(ac.destination);
    }).catch(x => setState('error', String(x && x.message || x)));
    setState(ready ? 'listening' : 'loading');
    if (!ready) { tell('⏳ جاري تجهيز التعرّف على الكلام…'); getWorker().then(w => w.postMessage({ id: 0 }), () => {}); }
    try { if (ac.state === 'suspended') ac.resume(); } catch (_) {}
    return {
      engine: 'local', stream,
      stop() {
        stopped = true;
        try { if (node) { node.port.onmessage = null; node.disconnect(); } if (src) src.disconnect(); ac.close(); } catch (_) {}
      }
    };
  }

  /* ===== التشغيل: المايك مفتوح + فيه حد مستني كلام ===== */
  function stopEngine() { if (active) { const a = active; active = null; a.stop(); } }
  function refresh() {
    const m = mic(), stream = m && m.isOn() ? m.stream() : null;
    if (!stream || !(textFns.size || cmds.size)) {
      if (active) { stopEngine(); setState('idle'); }
      return;
    }
    const engine = cfg.engine === 'local' || !webUsable() ? 'local' : 'web';
    if (active && active.engine === engine && (engine === 'web' || active.stream === stream)) return;
    if (engine === 'local' && Date.now() - lastLoadTry < 15000) return;
    stopEngine();
    log('بدء محرك التعرف:', engine);
    try { active = engine === 'web' ? startWeb() : startLocal(stream); }
    catch (x) { if (engine === 'web') webBroken = true; setState('error', String(x && x.message || x)); }
  }
  setInterval(refresh, 500);

  /* ===== الواجهة اللي السكربت بيستخدمها ===== */
  H.configure = o => {
    if (!o) return;
    if (o.lang !== undefined) cfg.lang = !o.lang || o.lang === 'auto' ? null : String(o.lang);
    if (o.debug !== undefined) cfg.debug = !!o.debug;
    if (o.engine) cfg.engine = o.engine === 'local' || o.engine === 'web' ? o.engine : 'auto';
    stopEngine(); refresh();
  };
  H.onText = fn => { textFns.add(fn); H.preload(); refresh(); return () => { textFns.delete(fn); }; };
  /* opts.sync (الافتراضي true): أونلاين الأمر بيتنفذ عند كل اللاعبين. fn(text, phrase, {local, from}) */
  H.command = (phrases, fn, opts) => {
    const c = { phrases: [].concat(phrases).filter(Boolean), fn, sync: !(opts && opts.sync === false) };
    cmds.add(c); H.preload(); refresh();
    return () => { cmds.delete(c); };
  };
  H.onState = fn => { stateFns.add(fn); return () => { stateFns.delete(fn); }; };
  H.listen = o => { H.configure(o); const m = mic(); return m ? Promise.resolve(m.isOn() || m.start()) : Promise.resolve(false); };
  H.stop = () => { textFns.clear(); cmds.clear(); seen.clear(); stopEngine(); setState('idle'); };
  H.status = () => ({ state, listening: state === 'listening', engine: active ? active.engine : null, lang: cfg.lang || 'ar+en', last, error });
  /* في معاينة البناء الكود بيتنفذ برضه: ما نسجّلش أوامر هناك */
  const noop = () => () => {};
  H.idle = { command: noop, onText: noop, onState: noop, configure() {}, listen: () => Promise.resolve(false), stop() {}, preload() {}, onRemote() {}, match: H.match, normalize: H.normalize, status: () => H.status() };
  /* عند الخروج من اللعب/الاختبار */
  H.reset = () => { H.stop(); stateFns.clear(); cfg = { lang: null, engine: 'auto', debug: false }; last = ''; };
})();
