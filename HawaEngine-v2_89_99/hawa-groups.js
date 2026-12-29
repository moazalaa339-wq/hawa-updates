/* Hawa Groups — الكائن «المجموعة»: أجزاء منطقية بمحاورها، متصلة (لزق موتزاريلا) أو منفصلة */
(function () {
  'use strict';
  const H = {}; window.HawaGroups = H;
  const V = () => new THREE.Vector3();
  const xfOf = (o, k) => (o && o.grpXf && o.grpXf[k]) || { p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] };

  H.api = function (o, root) {
    const parts = {};
    let connected = false;
    return {
      group(cfg) { connected = !!(cfg && cfg.connected); },
      /* بيرجّع Group محوره عند pivot — حرّكه في الأنيميشن براحتك */
      part(key, c) {
        c = c || {};
        const parent = (c.parent && parts[c.parent]) || root;
        const holder = new THREE.Group(), inner = new THREE.Group();
        holder.name = c.label || key; inner.name = holder.name + ' · محور';
        root.updateMatrixWorld(true);
        const base = V().fromArray(c.pivot || [0, 0, 0]);
        root.localToWorld(base); parent.worldToLocal(base);
        holder.position.copy(base); parent.add(holder); holder.add(inner);
        holder.updateMatrixWorld(true);
        (c.meshes || []).forEach(m => { if (m) inner.attach(m); });
        holder.userData.hg = { key, label: holder.name, axis: c.axis || 'y', base: base.toArray(), connected };
        parts[key] = inner;
        H.apply(holder, o);
        return inner;
      }
    };
  };

  H.apply = function (holder, o) {
    const d = holder.userData.hg, x = xfOf(o, d.key);
    holder.position.fromArray(d.base).add(V().fromArray(x.p));
    holder.rotation.set(x.r[0], x.r[1], x.r[2]);
    holder.scale.fromArray(x.s);
    holder.visible = !x.h;
    if (d.connected) strand(holder, x.h ? [0, 0, 0] : x.p);
  };

  H.holders = root => { const a = []; if (root) root.traverse(n => { if (n.userData.hg) a.push(n); }); return a; };
  H.isGroupCode = code => /Game\.group\s*\(/.test(code || '');
  /* زر «الكل» (نفس زر المجموعات): مفعّل افتراضياً = الكائن كله، مقفول = كل جزء لوحده */
  H.allOn = o => !o || o.grpAll !== false;
  H.btn = (attr, id, on) => `<button type="button" ${attr}="${id}" title="تحديد المجموعة كلها" aria-pressed="${on}" style="margin-inline-start:auto;flex:none;border:1px solid ${on ? '#2de2c4' : '#555'};background:${on ? '#2de2c433' : 'transparent'};color:${on ? '#2de2c4' : '#999'};border-radius:6px;font-size:11px;padding:1px 7px;cursor:pointer">${on ? '☑ الكل' : '☐ الكل'}</button>`;
  /* الأجزاء بترتيب الشجرة مع عمق كل جزء */
  H.tree = root => {
    const all = H.parts(root), out = [];
    const walk = (parent, depth) => all.filter(p => p.parent === parent).forEach(p => { out.push({ key: p.key, name: p.name, depth }); walk(p.key, depth + 1); });
    walk(null, 0);
    return out;
  };
  /* وصف المجموعة للتلقائي (كل الأقسام + هوا فيديو) */
  H.parts = root => {
    const hs = H.holders(root);
    return hs.map(h => {
      let p = h.parent; while (p && !p.userData.hg) p = p.parent;
      const r = v => +v.toFixed(2);
      return { key: h.userData.hg.key, name: h.userData.hg.label, parent: p ? p.userData.hg.key : null, axis: h.userData.hg.axis,
        pivot: h.userData.hg.base.map(r), moved: h.position.toArray().map((v, i) => r(v - h.userData.hg.base[i])),
        rot: [h.rotation.x, h.rotation.y, h.rotation.z].map(r), scl: h.scale.toArray().map(r) };
    });
  };
  H.describe = (root, code) => {
    const parts = H.parts(root);
    if (!parts.length && !H.isGroupCode(code)) return '';
    const connected = parts.length ? H.holders(root)[0].userData.hg.connected : /connected\s*:\s*true/.test(code);
    return ' [كائن مجموعة ' + (connected ? 'متصلة' : 'منفصلة') + (parts.length ? ' · أجزاء=' + JSON.stringify(parts) : '') + ']';
  };
  /* بعد تحريك الأجزاء من برّه (هوا فيديو): حدّث اللزق */
  H.restretch = root => H.holders(root).forEach(h => {
    const d = h.userData.hg; if (!d.connected) return;
    const off = h.position.toArray().map((v, i) => v - d.base[i]), sig = off.map(v => v.toFixed(2)).join();
    if (h.hgSig !== sig) { h.hgSig = sig; strand(h, off); }
  });

  /* اللزق: خيوط من مكان التركيب للجزء، بتترفّع من النص وتتدلّى كل ما تشد */
  function strand(holder, off) {
    const d = holder.userData.hg, parent = holder.parent;
    let g = parent && parent.children.find(c => c.userData.hgStrand === d.key);
    if (g) { g.children.forEach(m => m.geometry.dispose()); g.clear(); }
    const len = Math.hypot(off[0], off[1], off[2]);
    if (!parent || len < 0.02) return;
    let src = null, size = 0.3;
    holder.traverse(m => {
      if (!m.isMesh || !m.geometry) return;
      if (!src) src = m;
      m.geometry.computeBoundingSphere();
      size = Math.max(size === 0.3 ? 0 : size, m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z));
    });
    if (!g) {
      g = new THREE.Group(); g.userData.hgStrand = d.key;
      g.name = 'لزق ' + d.label; parent.add(g);
    }
    const srcMat = src && (src.hgOrig || src.material);
    const material = src ? (Array.isArray(srcMat) ? srcMat[0] : srcMat) : new THREE.MeshStandardMaterial({ color: '#ffcc55' });
    const a = V().fromArray(d.base), b = holder.position.clone();
    const R = Math.min(size * 0.4, 0.35);
    [[0, 0, 0, 1], [1, .4, 0, .4], [-.8, -.3, .6, .3]].forEach((s, i) => {
      const jit = V().set(s[0], s[1], s[2]).multiplyScalar(R * 0.9);
      const mid = a.clone().add(b).multiplyScalar(0.5).add(jit);
      mid.y -= Math.min(len * (0.1 + i * 0.07), 1.2);
      const curve = new THREE.QuadraticBezierCurve3(a.clone().add(jit), mid, b.clone().add(jit));
      const N = 24, M = 8, geo = new THREE.TubeGeometry(curve, N, 1, M, false);
      const pos = geo.attributes.position, thin = 1 / (1 + len * 1.6);
      for (let k = 0; k <= N; k++) {
        const t = k / N, c = curve.getPointAt(t);
        const rad = R * s[3] * (1 - (1 - thin) * Math.pow(Math.sin(Math.PI * t), 0.6));
        for (let j = 0; j <= M; j++) {
          const n = k * (M + 1) + j;
          const v = V().fromBufferAttribute(pos, n).sub(c).multiplyScalar(rad).add(c);
          pos.setXYZ(n, v.x, v.y, v.z);
        }
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, material);
      m.userData.noPick = true; m.userData.noCollide = true; m.castShadow = true;
      g.add(m);
    });
  }

  /* اختيار الأجزاء وتحريكها بيتم بالتحديد والمحاور العادية في المحرك (engine.js) */
  H.keyAt = (root, ray) => {
    const hit = ray.intersectObject(root, true).find(x => { if (x.object.userData.noPick) return false; for (let p = x.object; p && p !== root; p = p.parent) if (!p.visible) return false; return true; });
    let h = hit && hit.object; while (h && h !== root && !h.userData.hg) h = h.parent;
    return h && h.userData.hg ? h.userData.hg.key : null;
  };
  /* بعد التراجع/التحميل: طبّق تعديلات الأجزاء المحفوظة على الشكل الموجود */
  H.sync = (o, root) => {
    if (!o.grpXf && !root.hgXfSig) return;
    const sig = JSON.stringify(o.grpXf || {});
    if (root.hgXfSig === sig) return;
    root.hgXfSig = sig;
    H.holders(root).forEach(h => H.apply(h, o));
  };

  /* ===== توجيه التلقائي ===== */
  H.guide = connected => `

=== توجيهات أساسية: الكائن على هيئة مجموعة (${connected ? 'متصلة' : 'منفصلة'}) — إلزامية ===
اعمل كائن برمجي عادي بكل قواعد الدليل أعلاه، لكن مقسّم لأجزاء منطقية حقيقية (عربية: كل كاوتش لوحده، مرايات، زجاج، أبواب، مقاعد، دركسيون… / شخص: رأس، جذع، عضد، ساعد، كف، فخذ، ساق، قدم).
1) أول سطر بعد البارامترات: Game.group({connected:${connected}});
2) ابنِ شكل كل جزء (كل المش بتاعته) في مكانه الطبيعي، وبعدها سجّله:
   const arm = Game.part('arm_r', {label:'عضد يمين', pivot:[0.4,1.4,0], axis:'x', meshes:[m1,m2]});
   const fore = Game.part('fore_r', {label:'ساعد يمين', parent:'arm_r', pivot:[0.4,1.05,0], axis:'x', meshes:[m3]});
   - key إنجليزي فريد وثابت، label عربي واضح.
   - pivot بإحداثيات الكائن المحلية وعند مفصل الدوران الحقيقي: الكاوتش في مركزه، الباب عند المفصلة، الدراع عند الكتف.
   - axis هو محور الدوران الطبيعي: 'x' أو 'y' أو 'z'.
   - parent هو مفتاح الجزء الأب، والأب لازم يتسجّل قبل ابنه.
3) الأنيميشن يحرّك الـ Group اللي Game.part بيرجّعه (مثال: wheel.rotation.x += dt*5)، مش المش مباشرة.
4) كل مش تابع لجزء واحد بس، ومفيش مش سايب برّه الأجزاء.
${connected ? '5) متصلة: الأجزاء ملزوقة؛ المحرك بيعمل المطّ (زي الموتزاريلا) لوحده لما الجزء يتشد. متعملش مطّ في كودك.' : '5) منفصلة: كل جزء قطعة مستقلة حرة؛ اقفل كل قطعة من ناحية الوصلة بوش كامل عشان متبانش مفتوحة لما تتفك.'}
`;
})();
