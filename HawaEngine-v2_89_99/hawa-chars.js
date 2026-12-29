/* صانع الشخصيات — Hawa Character Studio (v2.89.72)
 * بيعرض شخصية المحرك الأصلية نفسها (makeManRig من engine.js) + تعديلات (ألوان / شعر / إكسسوارات).
 * ملف البرمجة اللي بيتولّد فيه شخصية المحرك بالتفصيل + التعديلات، فأي AI يقرأه يفهم كل حاجة. */
(function () {
  'use strict';
  const HC = (window.HawaChars = {});
  const T = window.THREE;
  if (!T) { console.warn('[HawaChars] THREE missing'); return; }

  /* ===== مكتبة الإكسسوارات: نفس الكود بيشتغل في الاستوديو وفي ملف البرمجة (بيتحقن كنص) ===== */
  function HC_ACC(T, J, spec) {
    const out = [];
    const sp = String(spec).split(':'), kind = sp[0], CC = sp[1] ? parseInt(sp[1].replace('#', ''), 16) : null;
    const pick = d => (CC != null && !isNaN(CC)) ? CC : d;
    const M = (c, r, m, em) => new T.MeshStandardMaterial({ color: c, roughness: r == null ? 0.7 : r, metalness: m || 0, flatShading: true, emissive: em || 0x000000, emissiveIntensity: em ? 0.7 : 0 });
    const put = (joint, geo, mat, x, y, z, rx, ry, rz) => {
      const par = J(joint); if (!par) return null;
      const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.userData.hawaAcc = kind; par.add(m); out.push(m); return m;
    };
    const grp = (joint, x, y, z) => { const par = J(joint); if (!par) return null; const g = new T.Group(); g.position.set(x, y, z); g.userData.hawaAcc = kind; par.add(g); out.push(g); return g; };
    const add = (g, geo, mat, x, y, z, rx, ry, rz) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; };
    const PI = Math.PI, B = (w, h, d) => new T.BoxGeometry(w, h, d), Cy = (a, b, h, s, o) => new T.CylinderGeometry(a, b, h, s || 14, 1, !!o), Sp = r => new T.SphereGeometry(r, 10, 8), Co = (r, h, s) => new T.ConeGeometry(r, h, s || 6);
    const dome = (r, y, mat, sy) => { const m = put('head', new T.SphereGeometry(r, 14, 8, 0, PI * 2, 0, PI / 2), mat, 0, y, 0); if (m) m.scale.set(1, sy || 0.9, 1); return m; };
    if (kind === 'crown') {
      const gold = M(pick(0xf5c542), 0.3, 0.7, 0x6b4a00);
      put('head', Cy(0.17, 0.18, 0.07, 12), gold, 0, 0.38, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; put('head', Co(0.03, 0.1, 5), gold, Math.cos(a) * 0.16, 0.465, Math.sin(a) * 0.16); }
      put('head', Sp(0.028), M(0xdc2626, 0.2, 0.2, 0x7f1010), 0, 0.385, 0.178);
    } else if (kind === 'cap') {
      const c = M(pick(0x1d4ed8), 0.8); dome(0.21, 0.27, c); put('head', B(0.3, 0.016, 0.17), c, 0, 0.275, 0.2);
    } else if (kind === 'tophat') {
      const k = M(pick(0x16161d), 0.6);
      put('head', Cy(0.27, 0.27, 0.02, 18), k, 0, 0.34, 0); put('head', Cy(0.15, 0.15, 0.24, 18), k, 0, 0.46, 0); put('head', Cy(0.153, 0.153, 0.04, 18), M(0xb91c1c, 0.6), 0, 0.37, 0);
    } else if (kind === 'beanie') {
      const c = M(pick(0xdc2626), 0.95); dome(0.215, 0.25, c, 1.1); put('head', Cy(0.218, 0.218, 0.05, 16), M(0x111827, 0.95), 0, 0.245, 0); put('head', Sp(0.05), c, 0, 0.5, 0);
    } else if (kind === 'headphones') {
      const k = M(0x1f1f28, 0.5, 0.3), cup = M(pick(0x6366f1), 0.4, 0.2, 0x2a2c80);
      put('head', new T.TorusGeometry(0.2, 0.014, 6, 18, PI), k, 0, 0.15, 0);
      put('head', Cy(0.065, 0.065, 0.045, 12), cup, -0.205, 0.15, 0, 0, 0, PI / 2); put('head', Cy(0.065, 0.065, 0.045, 12), cup, 0.205, 0.15, 0, 0, 0, PI / 2);
    } else if (kind === 'earmuffs') {
      const f = M(pick(0xf9a8d4), 1);
      put('head', new T.TorusGeometry(0.2, 0.012, 6, 18, PI), M(0x6b7280, 0.5, 0.4), 0, 0.15, 0);
      put('head', Sp(0.07), f, -0.205, 0.15, 0); put('head', Sp(0.07), f, 0.205, 0.15, 0);
    } else if (kind === 'turban') {
      const w = M(pick(0xf5f5f4), 0.95);
      const a = put('head', Sp(0.25), w, 0, 0.3, 0); if (a) a.scale.set(1, 0.62, 1);
      const b = put('head', Sp(0.22), M(0xe7e5e4, 0.95), 0.02, 0.38, 0.01); if (b) b.scale.set(1, 0.6, 1);
      put('head', Sp(0.035), M(0xdc2626, 0.3, 0.3, 0x7f1010), 0, 0.33, 0.215);
    } else if (kind === 'shemagh') {
      const w = M(pick(0xf5f5f4), 0.95); dome(0.215, 0.27, w, 1);
      put('head', new T.TorusGeometry(0.205, 0.016, 6, 18), M(0x111111, 0.7), 0, 0.3, 0, PI / 2, 0, 0);
      for (const s of [-1, 1]) put('head', B(0.045, 0.24, 0.24), w, s * 0.2, 0.12, -0.03);
      put('head', B(0.4, 0.2, 0.04), w, 0, 0.16, -0.21);
    } else if (kind === 'fez') {
      put('head', Cy(0.1, 0.14, 0.17, 14), M(pick(0xb91c1c), 0.9), 0, 0.43, 0); put('head', B(0.012, 0.13, 0.012), M(0x111827, 0.8), 0.1, 0.4, 0.02); put('head', Sp(0.02), M(0x111827), 0.1, 0.33, 0.02);
    } else if (kind === 'chefhat') {
      const w = M(pick(0xfafafa), 0.95); put('head', Cy(0.15, 0.15, 0.12, 16), w, 0, 0.4, 0); const p = put('head', Sp(0.2), w, 0, 0.53, 0); if (p) p.scale.set(1, 0.7, 1);
    } else if (kind === 'helmet') {
      const st = M(pick(0xcbd5e1), 0.35, 0.5); dome(0.235, 0.22, st, 1.0); put('head', B(0.04, 0.02, 0.4), M(0x64748b, 0.4, 0.5), 0, 0.455, 0);
      put('head', B(0.3, 0.05, 0.04), M(0x38bdf8, 0.2, 0.3, 0x0369a1), 0, 0.2, 0.2);
    } else if (kind === 'horns') {
      const h = M(pick(0xe7dcc3), 0.6); for (const s of [-1, 1]) put('head', Co(0.045, 0.2, 6), h, s * 0.15, 0.38, 0, 0, 0, -s * 0.45);
    } else if (kind === 'bunnyears') {
      const w = M(pick(0xfafafa), 0.95), pk = M(0xf9a8d4, 0.95);
      for (const s of [-1, 1]) { put('head', B(0.06, 0.26, 0.025), w, s * 0.08, 0.5, -0.02, 0, 0, -s * 0.1); put('head', B(0.03, 0.2, 0.012), pk, s * 0.08, 0.5, -0.005, 0, 0, -s * 0.1); }
    } else if (kind === 'catears') {
      const w = M(pick(0x57534e), 0.95); for (const s of [-1, 1]) { put('head', Co(0.06, 0.12, 4), w, s * 0.13, 0.4, 0, 0, 0, -s * 0.25); put('head', Co(0.03, 0.08, 4), M(0xf9a8d4, 0.9), s * 0.13, 0.395, 0.015, 0, 0, -s * 0.25); }
    } else if (kind === 'flower') {
      const pk = M(pick(0xf472b6), 0.8); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; put('head', Sp(0.028), pk, 0.15 + Math.cos(a) * 0.035, 0.33 + Math.sin(a) * 0.035, 0.07); }
      put('head', Sp(0.025), M(0xfacc15, 0.6, 0, 0x713f12), 0.15, 0.33, 0.075);
    } else if (kind === 'ponytail') {
      const h = M(pick(0x3a2616), 0.8); put('head', Sp(0.045), h, 0, 0.2, -0.22); put('head', Co(0.06, 0.34, 6), h, 0, 0.05, -0.27, PI - 0.25, 0, 0);
    } else if (kind === 'bandana') {
      put('head', new T.CylinderGeometry(0.212, 0.212, 0.05, 18, 1, true), new T.MeshStandardMaterial({ color: pick(0xea580c), roughness: 0.85, flatShading: true, side: T.DoubleSide }), 0, 0.255, -0.005);
      put('head', B(0.06, 0.1, 0.02), M(pick(0xea580c), 0.85), 0.04, 0.22, -0.2);
    } else if (kind === 'halo') {
      put('head', new T.TorusGeometry(0.17, 0.014, 6, 24), M(pick(0xfde68a), 0.3, 0.4, 0xf59e0b), 0, 0.56, 0, PI / 2, 0, 0);
    } else if (kind === 'goggles') {
      const k = M(0x1f2937, 0.5, 0.3);
      put('head', new T.CylinderGeometry(0.208, 0.208, 0.035, 18, 1, true), new T.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, flatShading: true, side: T.DoubleSide }), 0, 0.27, -0.005);
      for (const s of [-1, 1]) { put('head', Cy(0.045, 0.045, 0.03, 12), M(pick(0x22d3ee), 0.15, 0.3, 0x0e7490), s * 0.065, 0.27, 0.2, PI / 2, 0, 0); put('head', Cy(0.052, 0.052, 0.02, 12), k, s * 0.065, 0.27, 0.19, PI / 2, 0, 0); }
    } else if (kind === 'sunglasses') {
      const k = M(0x0b0b10, 0.2, 0.3);
      for (const s of [-1, 1]) { put('head', B(0.1, 0.06, 0.014), k, s * 0.075, 0.12, 0.188); put('head', B(0.012, 0.012, 0.2), k, s * 0.128, 0.13, 0.09); }
      put('head', B(0.04, 0.012, 0.014), k, 0, 0.135, 0.188);
    } else if (kind === 'eyepatch') {
      const k = M(0x0b0b10, 0.7); put('head', B(0.075, 0.07, 0.014), k, 0.075, 0.12, 0.188); put('head', B(0.4, 0.012, 0.012), k, 0, 0.17, 0.0);
    } else if (kind === 'mustache') {
      const h = M(pick(0x2a1a10), 0.9); for (const s of [-1, 1]) put('head', B(0.06, 0.02, 0.03), h, s * 0.032, 0.074, 0.176, 0, 0, -s * 0.15);
    } else if (kind === 'cape') {
      const g = grp('chest', 0, 0.24, -0.15);
      if (g) { g.rotation.x = 0.1; add(g, B(0.42, 0.66, 0.03), M(pick(0x7f1d1d), 0.85), 0, -0.32, -0.02); add(g, B(0.34, 0.06, 0.08), M(0x991b1b, 0.85), 0, 0.01, 0.07); }
    } else if (kind === 'wings') {
      const w = M(pick(0xf8fafc), 0.7, 0, 0x94a3b8);
      for (const s of [-1, 1]) { const g = grp('chest', s * 0.1, 0.2, -0.18); if (g) { g.rotation.z = -s * 0.5; g.rotation.y = -s * 0.35; add(g, B(0.1, 0.62, 0.025), w, s * 0.05, 0.2, 0); add(g, B(0.1, 0.5, 0.025), w, s * 0.15, 0.14, 0); add(g, B(0.1, 0.38, 0.025), w, s * 0.25, 0.08, 0); } }
    } else if (kind === 'backpack') {
      put('chest', B(0.26, 0.32, 0.13), M(pick(0x8a7a4a), 0.9), 0, 0.12, -0.21); put('chest', B(0.2, 0.1, 0.05), M(0x6b5d38, 0.9), 0, 0.06, -0.3);
      for (const s of [-1, 1]) put('chest', B(0.035, 0.3, 0.02), M(0x3b3524, 0.9), s * 0.08, 0.14, 0.152);
    } else if (kind === 'scarf') {
      const s = M(pick(0xdc2626), 0.9); put('neck', Cy(0.125, 0.13, 0.07, 12), s, 0, -0.005, 0); put('chest', B(0.07, 0.28, 0.02), s, 0.07, 0.12, 0.16, 0, 0, 0.08);
    } else if (kind === 'bowtie') {
      const r = M(pick(0xdc2626), 0.7); for (const s of [-1, 1]) put('chest', Co(0.035, 0.06, 4), r, s * 0.04, 0.27, 0.155, 0, 0, s * PI / 2); put('chest', B(0.025, 0.025, 0.025), r, 0, 0.27, 0.158);
    } else if (kind === 'armor') {
      const st = M(pick(0x9ca3af), 0.35, 0.7);
      put('chest', B(0.31, 0.2, 0.035), st, 0, 0.14, 0.158); put('chest', B(0.31, 0.04, 0.035), M(0x6b7280, 0.4, 0.7), 0, 0.03, 0.158);
      for (const n of ['lArm', 'rArm']) { const p = put(n, Sp(0.075), st, 0, 0.02, 0); if (p) p.scale.set(1.1, 0.7, 1.1); }
    } else if (kind === 'bandolier') {
      const l = M(pick(0x6b4423), 0.9); put('chest', B(0.06, 0.42, 0.03), l, 0, 0.14, 0.158, 0, 0, 0.62);
      for (let i = -1; i <= 1; i++) put('chest', Cy(0.016, 0.016, 0.05, 6), M(0xd4a017, 0.3, 0.7), i * 0.07, 0.14 - i * 0.055, 0.176);
    } else if (kind === 'medal') {
      put('chest', Cy(0.03, 0.03, 0.012, 12), M(pick(0xf5c542), 0.3, 0.7, 0x6b4a00), 0.1, 0.13, 0.158, PI / 2, 0, 0); put('chest', B(0.025, 0.05, 0.01), M(0xdc2626, 0.8), 0.1, 0.17, 0.155);
    } else if (kind === 'gloves') {
      /* v2.89.116: الجوانتي على شكل الإيد نفسها (مش كورة فوقها) */
      const g = M(pick(0x111827), 0.8); g.flatShading = false;
      for (const n of ['lWrist', 'rWrist']) { const w = J(n); if (!w) continue; const src = []; w.traverse(o => { if (o.isMesh && !o.userData.hawaAcc) src.push(o); });
        for (const o of src) { const c = new T.Mesh(o.geometry, g); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale).multiply(new T.Vector3(1.12, 1.03, 1.12)); c.userData.hawaAcc = kind; c.castShadow = true; o.parent.add(c); out.push(c); } }
    } else if (kind === 'pouch') {
      put('pelvis', B(0.07, 0.1, 0.08), M(pick(0x78350f), 0.9), 0.17, -0.02, 0.02); put('pelvis', B(0.075, 0.03, 0.085), M(0x451a03, 0.9), 0.17, 0.03, 0.02);
    } else if (kind === 'foxtail') {
      const g = grp('pelvis', 0, 0, -0.12);
      if (g) { g.rotation.x = -0.7; const c = M(pick(0xea580c), 0.95), t = M(0xfafafa, 0.95); add(g, Co(0.07, 0.2, 6), c, 0, 0.1, 0, PI, 0, 0); add(g, Co(0.09, 0.2, 6), c, 0, 0.28, 0, PI, 0, 0); add(g, Co(0.06, 0.12, 6), t, 0, 0.44, 0, PI, 0, 0); }
    }
    return out;
  }
  const ACC_KINDS = [
    ['crown', 'تاج'], ['cap', 'كاب'], ['tophat', 'قبعة عالية'], ['beanie', 'طاقية صوف'], ['headphones', 'سماعات'], ['earmuffs', 'غطاء ودان'],
    ['turban', 'عمامة'], ['shemagh', 'كوفية'], ['fez', 'طربوش'], ['chefhat', 'قبعة شيف'], ['helmet', 'خوذة'], ['horns', 'قرون'],
    ['bunnyears', 'ودان أرنب'], ['catears', 'ودان قطة'], ['flower', 'وردة'], ['ponytail', 'ذيل حصان'], ['bandana', 'بندانة'], ['halo', 'هالة'],
    ['goggles', 'جوجل'], ['sunglasses', 'نضارة شمس'], ['eyepatch', 'عصابة عين'], ['mustache', 'شنب'],
    ['cape', 'كيب'], ['wings', 'أجنحة'], ['backpack', 'شنطة ظهر'], ['scarf', 'إيشارب'], ['bowtie', 'فيونكة'], ['armor', 'درع'],
    ['bandolier', 'حزام ذخيرة'], ['medal', 'ميدالية'], ['gloves', 'جوانتي'], ['pouch', 'جراب حزام'], ['foxtail', 'ذيل ثعلب']
  ];

  /* ===== الشخصية الأصلية (احتياطي لو الجسر مش جاهز) ===== */
  const FALLBACK_DEF = {
    style: 'suit', skin: '#f5c08f', skinD: '#e0a070', hair: '#3a2616', iris: '#2a3f5a',
    shirt: '#f1f1ee', pants: '#34415e', jacket: '#34415e', tie: '#c0392b', shoes: '#1d1b1b', belt: '#1d1b1b',
    vest: '#4f5f2e', helmet: '#6a8040', glove: '#33353a', scarf: '#e0483c', pack: '#9c8553',
    hairStyle: 'short', beard: false, glasses: false, headScale: 1.0, proportions: 'man', rounded: false, noseSize: 1.7, belly: 0.6,
    abaya: '#1f2329', trim: '#c9a96e', hood: false
  };
  function bridge() { return window.HawaEngineBridge || null; }
  function baseDef() { try { const b = bridge(); const d = b && b.PLAYER_DEF; if (d && d.style) return d; } catch (_) {} return JSON.parse(JSON.stringify(FALLBACK_DEF)); }

  /* كل شخصية = شخصية المحرك الأصلية + mods (فرق بس) + acc (إكسسوارات) */
  const PRESETS = [
    { id: "orig", name: "هوا الأصلي", tag: "المحرك", mods: {}, acc: [] },
    { id: "casual", name: "كريم", tag: "كاجوال", mods: {"jacket": "#2f6f4e", "pants": "#3b3f4a", "shirt": "#ffffff", "noTie": true, "hair": "#2a1a10"}, acc: [] },
    { id: "boss", name: "المدير التنفيذي", tag: "أعمال", mods: {"jacket": "#14161c", "pants": "#14161c", "tie": "#8b1e2d", "glasses": true, "hair": "#1b1b1b", "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: [] },
    { id: "king", name: "الملك", tag: "ملكي", mods: {"jacket": "#5b1a8f", "pants": "#2e1065", "tie": "#f5c542", "hair": "#d9d9de", "beard": true, "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["crown", "cape"] },
    { id: "pilot", name: "الكابتن عمر", tag: "طيران", mods: {"jacket": "#1e3a5f", "pants": "#14233a", "shirt": "#e5e7eb", "tie": "#111827", "hair": "#6b4423", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["cap:#1e3a5f", "medal", "sunglasses"] },
    { id: "explorer", name: "المستكشف", tag: "مغامرة", mods: {"jacket": "#6b5a3a", "pants": "#4a3f2c", "shirt": "#d6c9a3", "noTie": true, "beard": true, "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["backpack", "bandana", "goggles"] },
    { id: "music", name: "العازف", tag: "فن", mods: {"jacket": "#2d2d4a", "pants": "#1e1b3a", "shirt": "#c0392b", "noTie": true, "hairStyle": "bun", "hair": "#18181b", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["headphones"] },
    { id: "wizard", name: "الحكيم", tag: "حكمة", mods: {"jacket": "#2a1a4a", "pants": "#1a1030", "tie": "#7c3aed", "hair": "#e8e8f0", "beard": true, "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["cape:#4c1d95", "tophat:#2e1065"] },
    { id: "knight", name: "المحارب", tag: "قتال", mods: {"jacket": "#4b5563", "pants": "#1f2937", "shirt": "#9ca3af", "noTie": true, "hair": "#44403c", "beard": true, "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["armor", "helmet", "cape"] },
    { id: "winter", name: "سلمى", tag: "شتاء", mods: {"jacket": "#cfe8f5", "pants": "#1e3a5f", "shirt": "#ffffff", "noTie": true, "hairStyle": "long", "hair": "#e2e8f0", "skin": "#fbe0cf", "skinD": "#efc7ae"}, acc: ["scarf:#3b82f6", "earmuffs"] },
    { id: "lady", name: "الأنيقة ريم", tag: "أناقة", mods: {"jacket": "#7a1f3d", "pants": "#3b0f20", "shirt": "#fdf2f8", "tie": "#f5c542", "hairStyle": "long", "hair": "#5a2a1a", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: [] },
    { id: "ninja", name: "الأسطورة ناروتو", tag: "أكشن", mods: {"jacket": "#e0702a", "pants": "#1f2937", "shirt": "#111827", "noTie": true, "hairStyle": "naruto", "hair": "#e8c33a", "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["bandana:#1d4ed8"] },
    { id: "angel", name: "ملاك", tag: "نور", mods: {"jacket": "#f8fafc", "pants": "#e2e8f0", "shirt": "#ffffff", "tie": "#93c5fd", "hair": "#f1e3b0", "skin": "#fbe0cf", "skinD": "#efc7ae"}, acc: ["halo", "wings"] },
    { id: "sport", name: "المدرّب هاني", tag: "رياضة", mods: {"jacket": "#0ea5e9", "pants": "#0b1220", "shirt": "#ffffff", "noTie": true, "hair": "#111827", "skin": "#b9824f", "skinD": "#a06c3e"}, acc: ["cap:#0ea5e9"] },
    { id: "student", name: "ليلى", tag: "دراسة", mods: {"jacket": "#f59e0b", "pants": "#374151", "shirt": "#ffffff", "noTie": true, "hairStyle": "long", "hair": "#2a1a10", "glasses": true, "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["backpack:#7c3aed"] },
    { id: "chef", name: "الشيف يوسف", tag: "مطبخ", mods: {"jacket": "#fafafa", "pants": "#111827", "shirt": "#fafafa", "tie": "#dc2626", "hair": "#2a1a10", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["chefhat", "mustache"] },
    { id: "doctor", name: "الدكتور سامي", tag: "طب", mods: {"jacket": "#f5f5f5", "pants": "#334155", "shirt": "#bfdbfe", "tie": "#1d4ed8", "hair": "#9ca3af", "glasses": true, "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: [] },
    { id: "sheikh", name: "الشيخ عبد الرحمن", tag: "وقار", mods: {"jacket": "#f5f5f4", "pants": "#e7e5e4", "shirt": "#ffffff", "noTie": true, "hair": "#d1d5db", "beard": true, "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["shemagh"] },
    { id: "abusultan", name: "أبو سلطان", tag: "خليجي", mods: {"jacket": "#f8fafc", "pants": "#f1f5f9", "shirt": "#ffffff", "noTie": true, "hair": "#111827", "beard": true, "skin": "#b9824f", "skinD": "#a06c3e"}, acc: ["shemagh:#ffffff", "mustache"] },
    { id: "pasha", name: "الباشا", tag: "عريق", mods: {"jacket": "#5a3a1e", "pants": "#2b1b0e", "shirt": "#f5e9d0", "tie": "#7f1d1d", "hair": "#1c1917", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["fez", "mustache", "medal"] },
    { id: "inventor", name: "المخترع", tag: "علم", mods: {"jacket": "#10b981", "pants": "#1f2937", "shirt": "#f1f5f9", "noTie": true, "hair": "#e5e7eb", "headScale": 1.1, "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["goggles", "gloves"] },
    { id: "hunter", name: "الصياد سالم", tag: "برية", mods: {"jacket": "#3f4a2a", "pants": "#2d2a1e", "shirt": "#a3a380", "noTie": true, "beard": true, "hair": "#3b2a1a", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["beanie:#3f4a2a", "bandolier", "pouch"] },
    { id: "traveler", name: "الرحّالة", tag: "سفر", mods: {"jacket": "#0f766e", "pants": "#44403c", "shirt": "#fef3c7", "noTie": true, "hair": "#2a1a10", "skin": "#b9824f", "skinD": "#a06c3e"}, acc: ["backpack:#0f766e", "sunglasses", "bandana:#fbbf24"] },
    { id: "detective", name: "المحقق", tag: "غموض", mods: {"jacket": "#8b7355", "pants": "#3b3226", "shirt": "#f5f5f4", "tie": "#44403c", "hair": "#292524", "glasses": true, "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["tophat:#5b4636", "mustache"] },
    { id: "general", name: "اللواء", tag: "عسكري", mods: {"jacket": "#4d5a2f", "pants": "#3a4524", "shirt": "#e5e7d0", "tie": "#1c1917", "hair": "#1c1917", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["cap:#3a4524", "medal", "mustache"] },
    { id: "astro", name: "رائد الفضاء", tag: "فضاء", mods: {"jacket": "#e2e8f0", "pants": "#cbd5e1", "shirt": "#f8fafc", "noTie": true, "hair": "#334155", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["helmet:#f1f5f9", "gloves:#f8fafc"] },
    { id: "agent", name: "العميل", tag: "سري", mods: {"jacket": "#0b0b10", "pants": "#0b0b10", "shirt": "#ffffff", "tie": "#0b0b10", "hair": "#0b0b10", "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["sunglasses"] },
    { id: "artist", name: "الفنانة نور", tag: "إبداع", mods: {"jacket": "#db2777", "pants": "#581c87", "shirt": "#fdf2f8", "noTie": true, "hairStyle": "long", "hair": "#4c1d95", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["beanie:#f472b6", "flower"] },
    { id: "princess", name: "الأميرة لينا", tag: "أميرة", mods: {"jacket": "#ec4899", "pants": "#be185d", "shirt": "#fce7f3", "tie": "#f5c542", "hairStyle": "long", "hair": "#f5c542", "skin": "#fbe0cf", "skinD": "#efc7ae"}, acc: ["crown:#fbbf24"] },
    { id: "queen", name: "الملكة", tag: "ملكية", mods: {"jacket": "#6d28d9", "pants": "#3b0764", "shirt": "#f5f3ff", "tie": "#fbbf24", "hairStyle": "long", "hair": "#1c1917", "skin": "#b9824f", "skinD": "#a06c3e"}, acc: ["crown", "cape:#4c1d95"] },
    { id: "clown", name: "المهرّج", tag: "سيرك", mods: {"jacket": "#7c3aed", "pants": "#f97316", "shirt": "#fde047", "tie": "#ef4444", "hair": "#22c55e", "noseSize": 2.8, "headScale": 1.15, "skin": "#fbe0cf", "skinD": "#efc7ae"}, acc: ["tophat:#ef4444", "bowtie:#2563eb"] },
    { id: "bunny", name: "سوسو", tag: "مرح", mods: {"jacket": "#fda4af", "pants": "#fb7185", "shirt": "#ffffff", "noTie": true, "hairStyle": "bun", "hair": "#fafafa", "skin": "#fbe0cf", "skinD": "#efc7ae"}, acc: ["bunnyears"] },
    { id: "cat", name: "ميمي", tag: "مرح", mods: {"jacket": "#57534e", "pants": "#292524", "shirt": "#e7e5e4", "noTie": true, "hairStyle": "long", "hair": "#78716c", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["catears"] },
    { id: "fox", name: "الثعلب", tag: "حيوانات", mods: {"jacket": "#ea580c", "pants": "#7c2d12", "shirt": "#fff7ed", "noTie": true, "hair": "#c2410c", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["foxtail", "catears:#ea580c"] },
    { id: "dragon", name: "التنين", tag: "خيال", mods: {"jacket": "#166534", "pants": "#14532d", "shirt": "#bbf7d0", "noTie": true, "hair": "#052e16", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["horns", "wings:#22c55e"] },
    { id: "raven", name: "الغراب", tag: "ظلام", mods: {"jacket": "#18181b", "pants": "#09090b", "shirt": "#27272a", "tie": "#7f1d1d", "hair": "#09090b", "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["wings:#27272a", "sunglasses"] },
    { id: "sailor", name: "البحّار", tag: "بحر", mods: {"jacket": "#1e3a8a", "pants": "#f8fafc", "shirt": "#f8fafc", "tie": "#dc2626", "hair": "#44403c", "beard": true, "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["beanie:#1e3a8a", "scarf:#f8fafc"] },
    { id: "farmer", name: "المزارع أبو علي", tag: "ريف", mods: {"jacket": "#65a30d", "pants": "#713f12", "shirt": "#fef9c3", "noTie": true, "hair": "#44403c", "beard": true, "skin": "#b9824f", "skinD": "#a06c3e"}, acc: ["cap:#d6b370", "pouch"] },
    { id: "elder", name: "الجد", tag: "عمر", mods: {"jacket": "#78716c", "pants": "#44403c", "shirt": "#e7e5e4", "noTie": true, "hair": "#f5f5f4", "beard": true, "glasses": true, "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["turban:#f5f5f4"] },
    { id: "wrestler", name: "البطل", tag: "قوة", mods: {"jacket": "#b91c1c", "pants": "#111827", "shirt": "#111827", "noTie": true, "hair": "#0b0b10", "belly": 1.4, "headScale": 1.08, "skin": "#b9824f", "skinD": "#a06c3e"}, acc: ["bandana:#fafafa", "gloves:#b91c1c"] },
    { id: "football", name: "النجم", tag: "كرة", mods: {"jacket": "#dc2626", "pants": "#ffffff", "shirt": "#fafafa", "noTie": true, "hair": "#111827", "skin": "#8a5a3a", "skinD": "#734a2e"}, acc: ["bandana:#ffffff"] },
    { id: "painter", name: "الرسّام", tag: "لوحات", mods: {"jacket": "#0e7490", "pants": "#78350f", "shirt": "#fef3c7", "noTie": true, "hairStyle": "bun", "hair": "#292524", "glasses": true, "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["beanie:#be123c"] },
    { id: "warrioress", name: "المحاربة", tag: "قتال", mods: {"jacket": "#7f1d1d", "pants": "#1c1917", "shirt": "#fecaca", "noTie": true, "hairStyle": "long", "hair": "#0b0b10", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["armor:#d4d4d8", "ponytail", "cape:#991b1b"] },
    { id: "pirate", name: "القبطان", tag: "قراصنة", mods: {"jacket": "#7f1d1d", "pants": "#1c1917", "shirt": "#fef3c7", "tie": "#111827", "beard": true, "hair": "#0b0b10", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["bandana:#dc2626", "eyepatch", "bandolier"] },
    { id: "cowboy", name: "الكاوبوي", tag: "غرب", mods: {"jacket": "#92400e", "pants": "#1e3a8a", "shirt": "#fde68a", "noTie": true, "hair": "#78350f", "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["tophat:#8b5a2b", "bandana:#dc2626", "bandolier", "mustache"] },
    { id: "dj", name: "دي جي", tag: "موسيقى", mods: {"jacket": "#a21caf", "pants": "#0b0b10", "shirt": "#22d3ee", "noTie": true, "hair": "#f0abfc", "skin": "#8a5a3a", "skinD": "#734a2e"}, acc: ["headphones:#22d3ee", "sunglasses"] },
    { id: "teacher", name: "الأستاذ", tag: "تعليم", mods: {"jacket": "#78350f", "pants": "#292524", "shirt": "#fef3c7", "tie": "#1e3a8a", "hair": "#9ca3af", "glasses": true, "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["mustache"] },
    { id: "hacker", name: "الهاكر", tag: "تقنية", mods: {"jacket": "#052e16", "pants": "#0b0b10", "shirt": "#14532d", "noTie": true, "hair": "#0b0b10", "skin": "#f6d2bc", "skinD": "#e8b99c"}, acc: ["goggles:#22c55e", "gloves"] },
    { id: "engineer", name: "المهندس خالد", tag: "بناء", mods: {"jacket": "#facc15", "pants": "#374151", "shirt": "#f8fafc", "noTie": true, "hair": "#1c1917", "glasses": true, "skin": "#d9a273", "skinD": "#c48a5a"}, acc: ["helmet:#facc15", "pouch"] },
    { id: "doctorf", name: "الطبيبة هبة", tag: "طب", mods: {"jacket": "#f8fafc", "pants": "#0f766e", "shirt": "#99f6e4", "noTie": true, "hairStyle": "long", "hair": "#3b2a1a", "skin": "#f5c08f", "skinD": "#e0a070"}, acc: ["ponytail"] }
  ];
  PRESETS.push.apply(PRESETS, window.HAWA_EXTRA_PRESETS || []);
  const CATS = [['main', 'شخصيات المحرك الرئيسية'], ['hero', 'الشخصيات الخارقة'], ['animal', 'الحيوانات']];
  const ANIMS = [['idle', 'وقوف', '🧍'], ['walk', 'مشي', '🚶'], ['run', 'جري', '🏃'], ['jump', 'قفز', '🦘'], ['sit', 'قعدة', '🪑']];
  let cat = 'main', animState = 'idle', clock = 0;
  const X = () => window.HawaCharsExtra;
  function fullCfg(p) { return Object.assign({}, baseDef(), p.mods || {}); }

  let rootEl = null, stage = null, active = false, selId = PRESETS[0].id, raf = 0, yaw = 0.35, drag = null;
  const IDLE = { moving: false, run: false, air: false, ph: 0, sf: 0, hv: 0, vy: 0, turn: 0, az: 0, fz: 0, fx: 0, camRel: 0, camPitch: 0 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function buildPlatform() {
    const g = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(0.85, 0.95, 0.12, 48), new T.MeshStandardMaterial({ color: '#2a2438', roughness: 0.55, metalness: 0.25, emissive: '#ffbe3d', emissiveIntensity: 0.08 }));
    base.position.y = 0.06; base.receiveShadow = true; g.add(base);
    const ring = new T.Mesh(new T.TorusGeometry(0.9, 0.03, 12, 48), new T.MeshStandardMaterial({ color: '#ffbe3d', roughness: 0.35, metalness: 0.6, emissive: '#ffbe3d', emissiveIntensity: 0.35 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.13; g.add(ring);
    const glow = new T.Mesh(new T.CircleGeometry(0.7, 32), new T.MeshBasicMaterial({ color: '#ffbe3d', transparent: true, opacity: 0.12 }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.14; g.add(glow);
    return g;
  }

  function initStage() {
    if (stage) return stage;
    const cv = document.getElementById('hcCv'); if (!cv) return null;
    const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 80);
    camera.position.set(0, 1.25, 5.0); camera.lookAt(0, 1.0, 0);
    scene.add(new T.HemisphereLight(0xffe6c8, 0x1a1430, 0.95));
    const key = new T.DirectionalLight(0xfff0d0, 1.2); key.position.set(2.5, 5, 3.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
    const fill = new T.DirectionalLight(0xa78bfa, 0.4); fill.position.set(-3, 2, -2); scene.add(fill);
    const rim = new T.PointLight(0xffbe3d, 0.6, 12); rim.position.set(0, 2.2, -1.5); scene.add(rim);
    const platform = buildPlatform(); scene.add(platform);
    const charRoot = new T.Group(); charRoot.position.y = 0.13; scene.add(charRoot);
    stage = { renderer, scene, camera, platform, charRoot, rig: null, cv, last: 0 };
    resize();
    return stage;
  }

  function disposeRig(rig) {
    if (!rig || !rig.root) return;
    if (rig.root.parent) rig.root.parent.remove(rig.root);
    rig.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { try { m.dispose(); } catch (_) {} }); });
  }

  function setCharacter(id) {
    const p = PRESETS.find(x => x.id === id) || PRESETS[0];
    selId = p.id;
    if (!stage) initStage(); if (!stage) return;
    disposeRig(stage.rig); stage.rig = null;
    const B = bridge();
    if (p.animal) {
      stage.rig = X().animal(T, p.animal); stage.charRoot.add(stage.rig.root);
    } else if (B && B.makeRigWith) {
      try {
        const rig = B.makeRigWith(fullCfg(p));
        stage.charRoot.add(rig.root);
        rig.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        const J = n => { try { return B.findJoint(rig, n); } catch (_) { return null; } };
        (p.acc || []).forEach(k => { try { HC_ACC(T, J, k); } catch (e) { console.warn('[HawaChars] acc', k, e); } });
        if (p.hero) X().hero(T, rig, p.hero);
        stage.rig = rig;
      } catch (e) { console.warn('[HawaChars] rig', e); }
    }
    document.querySelectorAll('.hc-card').forEach(b => b.classList.toggle('on', b.dataset.id === p.id));
    const sn = document.getElementById('hcSelName');
    if (sn) sn.innerHTML = 'الشخصية المحددة: <b>' + esc(p.name) + '</b>' + (p.acc && p.acc.length ? ' <small>+ ' + p.acc.map(k => { const kk = String(k).split(':')[0]; return (ACC_KINDS.find(a => a[0] === kk) || [kk, kk])[1]; }).join('، ') + '</small>' : '');
  }

  function resize() {
    if (!stage) return;
    const cv = stage.cv;
    const w = Math.max(1, cv.clientWidth || cv.parentElement.clientWidth || 640);
    const h = Math.max(1, cv.clientHeight || cv.parentElement.clientHeight || 480);
    stage.renderer.setSize(w, h, false);
    stage.camera.aspect = w / h;
    stage.camera.position.z = w / h < 0.8 ? 6.6 : 5.0;
    stage.camera.updateProjectionMatrix();
  }

  function tick(now) {
    if (!active || !stage) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - (stage.last || now)) / 1000); stage.last = now;
    if (stage.rig) {
      stage.rig.root.rotation.y = yaw;
      try {
        clock += dt;
        if (stage.rig.anim) stage.rig.anim(dt, animState);
        else {
          const run = animState === 'run', mov = run || animState === 'walk', air = animState === 'jump', v = run ? 6 : mov ? 2.4 : 0;
          bridge().animRig(stage.rig, dt, Object.assign({}, IDLE, { moving: mov, run: run, air: air, hv: v, sf: Math.min(1, v / 5.5), ph: clock * (2.2 + v * 0.35), vy: air ? Math.cos(clock * 4) * 3 : 0 }));
        }
      } catch (_) {}
    }
    if (stage.platform) stage.platform.rotation.y += dt * 0.15;
    stage.renderer.render(stage.scene, stage.camera);
  }

  function bindDrag() {
    const cv = document.getElementById('hcCv');
    if (!cv || cv._hcBound) return; cv._hcBound = 1;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw }; cv.classList.add('dragging'); try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
    cv.addEventListener('pointermove', e => { if (drag) yaw = drag.yaw + (e.clientX - drag.x) * 0.01; });
    const up = () => { drag = null; cv.classList.remove('dragging'); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }

  /* ===== صورة الراس الحقيقية لكل شخصية (v2.89.81) =====
     مش رمز ولا رسمة 2D: كل شخصية بتتبني بنفس rig المحرك + نفس الإكسسوارات اللي في المسرح،
     وبتتصوّر الراس بس (من فوق الكتف) بمحرك 3D صغير، والنتيجة صورة PNG بتتخزن في الذاكرة. */
  let headR = null, headS = null, headC = null, headBusy = false;
  const headCache = new Map();          // id -> dataURL

  function ensureHeadRenderer() {
    if (headR) return true;
    try {
      headR = new T.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true, preserveDrawingBuffer: true });
      headR.setPixelRatio(1); headR.setSize(256, 256, false);
      headS = new T.Scene();
      headS.add(new T.HemisphereLight(0xffe6c8, 0x1a1430, 0.95));
      const key = new T.DirectionalLight(0xfff0d0, 1.2); key.position.set(2.5, 5, 3.5); headS.add(key);
      const fill = new T.DirectionalLight(0xa78bfa, 0.45); fill.position.set(-3, 2, -2); headS.add(fill);
      headC = new T.PerspectiveCamera(22, 1, 0.05, 20);
      return true;
    } catch (e) { console.warn('[HawaChars] head renderer', e); headR = null; return false; }
  }

  function headPicture(p) {
    const B = bridge();
    if (!ensureHeadRenderer() || (!p.animal && (!B || !B.makeRigWith))) return '';
    let rig = null;
    try {
      if (p.animal) {
        rig = X().animal(T, p.animal); headS.add(rig.root); rig.root.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(rig.root), c = box.getCenter(new T.Vector3()), d = box.getSize(new T.Vector3()).length() * 2.4;
        headC.position.set(c.x + d * 0.5, c.y + d * 0.15, c.z + d * 0.85); headC.lookAt(c);
        headR.render(headS, headC); return headR.domElement.toDataURL('image/png');
      }
      rig = B.makeRigWith(fullCfg(p));
      try { B.rigNeutral(rig); } catch (_) {}
      const J = n => { try { return B.findJoint(rig, n); } catch (_) { return null; } };
      (p.acc || []).forEach(k => { try { HC_ACC(T, J, k); } catch (_) {} });
      if (p.hero) X().hero(T, rig, p.hero);
      headS.add(rig.root);
      rig.root.updateMatrixWorld(true);
      const hj = J('head'), hp = new T.Vector3();
      if (hj) hj.getWorldPosition(hp); else hp.set(0, 1.5, 0);
      const dist = 1.8, yaw = 0.22;                       // الوش ناحية الكاميرا (+Z) مع لفة خفيفة للعمق
      headC.position.set(hp.x + Math.sin(yaw) * dist, hp.y + 0.1, hp.z + Math.cos(yaw) * dist);
      headC.lookAt(hp.x, hp.y - 0.02, hp.z);
      headR.render(headS, headC);
      return headR.domElement.toDataURL('image/png');
    } catch (e) {
      console.warn('[HawaChars] head', p.id, e); return '';
    } finally {
      if (rig) {
        headS.remove(rig.root);
        rig.root.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { try { m.dispose(); } catch (_) {} });
        });
      }
    }
  }

  // بيملّى الصور واحدة واحدة (بفاصل صغير عشان الواجهة ما تتقفلش)، والمخزّن بيتعرض فوراً في المرات الجاية
  async function fillHeads() {
    if (headBusy) return;
    headBusy = true;
    try {
      for (const p of PRESETS) {
        if (!active) break;
        if (!headCache.has(p.id)) {
          headCache.set(p.id, headPicture(p));
          await new Promise(r => setTimeout(r, 0));
        }
        const url = headCache.get(p.id);
        document.querySelectorAll('#hcList .hc-card-ico[data-head="' + p.id + '"]').forEach(slot => {
          slot.classList.remove('loading');
          if (url) { if (!slot.querySelector('img')) slot.innerHTML = '<img alt="" src="' + url + '">'; }
          else if (!slot.textContent) { slot.classList.add('fail'); slot.textContent = p.name.charAt(0); }
        });
      }
    } finally { headBusy = false; }
  }

  function renderList() {
    const box = document.getElementById('hcList'); if (!box) return;
    let bar = document.getElementById('hcTabs');
    if (!bar) { bar = document.createElement('div'); bar.id = 'hcTabs'; box.parentNode.insertBefore(bar, box); }
    const chips = (list, on, key) => '<div class="hc-chips">' + list.map(c => '<button type="button" data-' + key + '="' + c[0] + '" class="' + (c[0] === on ? 'on' : '') + '">' + c[1] + '</button>').join('') + '</div>';
    const animal = (PRESETS.find(x => x.id === selId) || {}).animal;
    bar.innerHTML = chips(CATS, cat, 'cat');
    bar.querySelectorAll('[data-cat]').forEach(b => { b.onclick = () => { cat = b.dataset.cat; animState = 'idle'; setCharacter(PRESETS.find(p => (p.cat || 'main') === cat).id); renderList(); }; });
    /* أزرار الحركات: على يمين المسرح (زي استوديو الإنشاء) */
    const am = document.getElementById('hcAnim');
    if (am) {
      const list = animal ? ANIMS : ANIMS.slice(0, 4);
      if (!list.some(a => a[0] === animState)) animState = 'idle';
      am.innerHTML = list.map(a => '<button type="button" data-anim="' + a[0] + '" class="' + (a[0] === animState ? 'on' : '') + '" title="' + a[1] + '"><i>' + a[2] + '</i><span>' + a[1] + '</span></button>').join('');
      am.querySelectorAll('[data-anim]').forEach(b => { b.onclick = () => { animState = b.dataset.anim; am.querySelectorAll('[data-anim]').forEach(x => x.classList.toggle('on', x === b)); }; });
    }
    box.innerHTML = PRESETS.filter(p => (p.cat || 'main') === cat).map(p => {
      const url = headCache.get(p.id);
      const ico = url ? ('<img alt="" src="' + url + '">') : '';
      return '<button type="button" class="hc-card' + (p.id === selId ? ' on' : '') + '" data-id="' + p.id + '" title="' + esc(p.name) + '">'
        + '<span class="hc-card-ico' + (url ? '' : ' loading') + '" data-head="' + p.id + '">' + ico + '</span>'
        + '<span class="hc-card-name">' + esc(p.name) + '</span><span class="hc-card-tag">' + esc(p.tag) + '</span></button>';
    }).join('');
    box.querySelectorAll('.hc-card').forEach(b => { b.onclick = () => setCharacter(b.dataset.id); });
    fillHeads();
  }

  /* ===== توليد ملف البرمجة: شخصية المحرك بالتفصيل + التعديل ===== */
  function genScriptCode(p, fileName) {
    if (p.animal) return [
      '// اللاعب يبقى «' + p.name + '» وقت الاختبار — من صانع الشخصيات   @char ' + p.id + '   ملف: ' + fileName,
      X().animal.toString(),
      'let A = null, host = null, prev = null, hv = 0;',
      'Game.onUpdate(function (dt) {',
      '  dt = Math.min(dt || 0.016, 0.05);',
      '  let pelvis = null; try { pelvis = Game.player.getJoint("pelvis"); } catch (e) {}',
      '  if (!pelvis || !pelvis.parent) return;',
      '  const T = Game.THREE || window.THREE;',
      '  if (host !== pelvis.parent) {',
      '    if (A && A.root.parent) A.root.parent.remove(A.root);',
      '    host = pelvis.parent; A = hawaAnimal(T, ' + JSON.stringify(p.animal) + ');',
      '    A.root.scale.divideScalar(host.scale.x || 1); host.add(A.root); prev = null;',
      '  }',
      '  pelvis.visible = false;',
      '  const w = new T.Vector3(); host.getWorldPosition(w);',
      '  let vy = 0;',
      '  if (prev) { vy = (w.y - prev.y) / dt; hv += (Math.hypot(w.x - prev.x, w.z - prev.z) / dt - hv) * Math.min(1, dt * 8); }',
      '  prev = w;',
      '  A.anim(dt, Math.abs(vy) > 1.5 ? "jump" : hv > 4 ? "run" : hv > 0.3 ? "walk" : "idle");',
      '});', ''
    ].join('\n');
    const cfg = fullCfg(p), mods = p.mods || {}, diffKeys = Object.keys(mods);
    const SRC = window.HAWA_CHAR_SRC || {};
    const PSC = (bridge() && bridge().PSC && bridge().PSC()) || 1.2;
    const J = (o) => JSON.stringify(o, null, 2);
    const nm = k => { const kk = String(k).split(':')[0]; return kk + ' = ' + (ACC_KINDS.find(a => a[0] === kk) || [kk, kk])[1]; };
    const accNames = (p.acc || []).map(nm).join(' | ') || 'مفيش';
    const params = [];
    [['skin', 'لون البشرة'], ['skinD', 'لون البشرة الغامق (الودان/الضلال)'], ['hair', 'لون الشعر'], ['iris', 'لون العين'], ['shirt', 'لون القميص'], ['jacket', 'لون الجاكيت'], ['pants', 'لون البنطلون'], ['tie', 'لون الكرافتة'], ['shoes', 'لون الجزمة'], ['belt', 'لون الحزام']]
      .forEach(k => params.push("  {key:'" + k[0] + "', label:'" + k[1] + "', type:'color', value:" + JSON.stringify(cfg[k[0]]) + "}"));
    params.push("  {key:'hairStyle', label:'نوع الشعر', type:'select', options:['short','long','bun','naruto'], value:" + JSON.stringify(cfg.hairStyle) + "}");
    params.push("  {key:'beard', label:'دقن', type:'boolean', value:" + !!cfg.beard + "}");
    params.push("  {key:'glasses', label:'نظارة', type:'boolean', value:" + !!cfg.glasses + "}");
    params.push("  {key:'noTie', label:'من غير كرافتة', type:'boolean', value:" + !!cfg.noTie + "}");
    params.push("  {key:'headScale', label:'حجم الراس', type:'number', value:" + (+cfg.headScale || 1) + ", min:0.7, max:1.5, step:0.05}");
    params.push("  {key:'accessories', label:'الإكسسوارات (مفصولة بفاصلة، ممكن نوع:#لون)', type:'text', value:" + JSON.stringify((p.acc || []).join(',')) + "}");
    const kinds = ACC_KINDS.map(a => a[0] + '=' + a[1]).join(' | ');
    const accSrc = HC_ACC.toString().replace(/^function HC_ACC/, 'function hcAcc');
    const bar = '// ==========================================================================';
    return [
bar,
'// شخصية «' + p.name + '» — من صانع الشخصيات (Hawa Character Studio)   @char ' + p.id + '   ملف: ' + fileName,
bar,
'// [للـ AI والمبرمج] الملف ده فيه شخصية اللاعب الأصلية للمحرك كاملة حرفيًا (الكود الأصلي) + التعديلات + الإكسسوارات.',
'// لو بعتّ الملف ده لأي AI يقدر يبني الشخصية كلها من الصفر ويعدّل عليها. الأقسام:',
'//   (1) PLAYER_DEF  : إعدادات الشخصية الأصلية حرفيًا من engine.js',
'//   (2) MODS / FINAL_LOOK : التعديلات (الفرق فقط) والنتيجة النهائية = الأصلي + التعديلات',
'//   (3) hawaOriginalCharacter(T, PCFG) : الكود الأصلي الكامل لبناء الشخصية (makeManRig) وأنيميشنها (animRig) والرمش (setLids) والوضعية المحايدة (rigNeutral) — حرفيًا من engine.js',
'//   (4) hcAcc : مكتبة الإكسسوارات (تتركّب على المفاصل)',
'//   (5) buildFullCharacter(root) : يبني الشخصية كاملة (الأصلية + التعديلات + الإكسسوارات) كمجسم مستقل تحت أي root',
'//   (6) التطبيق على اللاعب وقت الاختبار: Game.setPlayerAppearance("me", cfg) + تركيب الإكسسوارات على Game.player.getJoint(...)',
'//',
'// الشخصية الأصلية: style=suit · proportions=man · مقياس الجسم PSC=' + PSC + ' · flatShading (rounded=false)',
'// الهيكل: root → pelvis → waist → chest → neck → head ، ذراعين (sh → el → wr + fingers[] + thumb[]) ورجلين (hip → knee/shin → toe)',
'// مفاصل Game.player.getJoint: pelvis spine chest neck head lEye rEye | lArm lForearm lWrist | rArm rForearm rWrist | lLeg lShin lFoot | rLeg rShin rFoot',
'// الراس: عرض ≈ ±0.19 · أعلى الشعر y ≈ 0.35 · الوجه +Z · الشعر userData.hawaPart="hair" · الدقن "beard" · الجذع: أمام z≈+0.15 / خلف z≈-0.15',
'// التعديلات على الأصلي: ' + (diffKeys.length ? diffKeys.join(', ') : 'مفيش — هي الشخصية الأصلية'),
'// الإكسسوارات المضافة: ' + accNames,
'// الإكسسوارات المتاحة: ' + kinds,
bar,
'',
'Game.defineParams([',
params.join(',\n'),
']);',
'',
'// ===================== (1) PLAYER_DEF الأصلي حرفيًا من المحرك =====================',
String(SRC.playerDef || ('const PLAYER_DEF = ' + J(baseDef()) + ';')),
'',
'// ===================== (2) التعديلات + النتيجة النهائية =====================',
'const MODS = ' + J(mods) + ';',
'const FINAL_LOOK = ' + J(cfg) + ';',
'',
'// ===================== (3) كود شخصية المحرك الأصلي كامل حرفيًا =====================',
String(SRC.rig || '// (hawa-char-source.js مش محمّل)'),
'',
'// ===================== (4) مكتبة الإكسسوارات =====================',
accSrc,
'',
'// ===================== (5) بناء الشخصية كاملة كمجسم مستقل =====================',
'function rigJoint(rig, n) {',
'  const m = { head: rig.head, neck: rig.neck, chest: rig.chest, waist: rig.waist, pelvis: rig.pelvis, lArm: rig.AL.sh, rArm: rig.AR.sh, lForearm: rig.AL.el, rForearm: rig.AR.el, lWrist: rig.AL.wr, rWrist: rig.AR.wr };',
'  return m[n] || null;',
'}',
'// الاستخدام: const ch = buildFullCharacter(someObject3D); وبعدها Game.onUpdate(dt => ch.C.animRig(ch.rig, dt, {moving:false, run:false, air:false, ph:0, sf:0, hv:0, vy:0, turn:0, az:0, fz:0, fx:0, camRel:0, camPitch:0}, new Set()));',
'function buildFullCharacter(parent, cfgIn, accIn) {',
'  const T = Game.THREE || window.THREE, cfg = Object.assign({}, PLAYER_DEF, cfgIn || FINAL_LOOK);',
'  const C = hawaOriginalCharacter(T, cfg), rig = C.makeManRig();',
'  parent.add(rig.root);',
'  const objs = [];',
'  (accIn || ' + JSON.stringify(p.acc || []) + ').forEach(function (k) { try { objs.push.apply(objs, hcAcc(T, function (n) { return rigJoint(rig, n); }, k)); } catch (e) { console.warn("acc", k, e); } });',
'  return { rig: rig, C: C, cfg: cfg, objs: objs };',
'}',
'',
'// ===================== (6) التطبيق على اللاعب =====================',
'function buildCfg() {',
'  const P = Game.params, cfg = Object.assign({}, PLAYER_DEF, MODS);',
"  ['skin','skinD','hair','iris','shirt','jacket','pants','tie','shoes','belt','hairStyle'].forEach(function (k) { if (P[k] != null && P[k] !== '') cfg[k] = P[k]; });",
'  cfg.beard = !!P.beard; cfg.glasses = !!P.glasses; cfg.noTie = !!P.noTie;',
'  if (P.headScale) cfg.headScale = +P.headScale;',
'  return cfg;',
'}',
'function accList() { return String(Game.params.accessories || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); }',
'',
'let _lastKey = "", _head = null, _objs = [], _t = 0;',
'function clearAcc() { _objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} }); _objs = []; }',
'function buildAcc() {',
'  clearAcc();',
'  const J = function (n) { try { return Game.player.getJoint(n); } catch (e) { return null; } };',
p.hero ? '  ' + X().hero.toString() + '\n  if (J("chest")) hawaHero(Game.THREE || window.THREE, { chest: J("chest"), waist: J("spine"), pelvis: J("pelvis"), head: J("head"), AL: { sh: J("lArm"), el: J("lForearm"), wr: J("lWrist") }, AR: { sh: J("rArm"), el: J("rForearm"), wr: J("rWrist") }, L: { hip: J("lLeg"), knee: J("lShin"), ankle: J("lFoot") }, R: { hip: J("rLeg"), knee: J("rShin"), ankle: J("rFoot") } }, ' + JSON.stringify(p.hero) + ');' : '',
'  accList().forEach(function (k) { try { _objs = _objs.concat(hcAcc(Game.THREE || window.THREE, J, k)); } catch (e) { console.warn("acc", k, e); } });',
'}',
'',
'Game.onStart(function () {',
'  const cfg = buildCfg(); _lastKey = JSON.stringify([cfg, accList()]);',
'  Game.setPlayerAppearance("me", cfg);',
'  try { Game.say("✔ شخصية «' + p.name.replace(/"/g, '') + '» جاهزة", 2000); } catch (e) {}',
'});',
'',
'Game.onUpdate(function (dt) {',
'  _t += dt; if (_t < 0.2) return; _t = 0;',
'  const cfg = buildCfg(), key = JSON.stringify([cfg, accList()]);',
'  let head = null; try { head = Game.player.getJoint("head"); } catch (e) {}',
'  if (key !== _lastKey) { _lastKey = key; Game.setPlayerAppearance("me", cfg); _head = null; }',
'  if (head && head !== _head) { _head = head; buildAcc(); }   // الشخصية اتبنت من جديد → ركّب الإكسسوارات تاني',
'});',
''
    ].join('\n');
  }

  /* نافذة اختيار: يتضاف فين؟ (برمجة / كائن برمجي) — شغالة على الموبايل والكمبيوتر */
  function askTarget(title) {
    return new Promise(res => {
      const ov = document.createElement('div'); ov.className = 'hc-pick-ov';
      ov.innerHTML = '<div class="hc-pick"><h4>' + esc(title || 'تضيفها لأنهي قسم؟') + '</h4>'
        + '<button type="button" data-t="prog" class="hc-pick-btn"><b>📜 قسم البرمجة</b><small>تتطبق على شكل اللاعب وقت الاختبار</small></button>'
        + '<button type="button" data-t="sobj" class="hc-pick-btn"><b>🧩 كائن برمجي</b><small>شخصية مستقلة تتحط في العالم وتبرمجها عادي (AI)</small></button>'
        + '<button type="button" data-t="" class="hc-pick-x">إلغاء</button></div>';
      const done = v => { try { ov.remove(); } catch (_) {} res(v); };
      ov.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) done(b.dataset.t || null); else if (e.target === ov) done(null); });
      document.body.appendChild(ov);
    });
  }
  HC.askTarget = askTarget;

  async function addToProg() {
    const p = PRESETS.find(x => x.id === selId) || PRESETS[0];
    const B = bridge();
    if (!B || !B.addScriptFile) { tipOk('⚠ المحرك مش جاهز — افتح مشروع الأول'); return; }
    const target = await askTarget('«' + p.name + '» تتضاف لأنهي قسم؟');
    if (!target) return;
    if (target === 'sobj') return addPresetSobj(p);
    const def = (p.id === 'orig' ? 'شخصية_هوا_الأصلي' : 'شخصية_' + p.name.replace(/\s+/g, '_')) + '.js';
    let name = null;
    try {
      if (window.HawaUI && HawaUI.prompt) name = await HawaUI.prompt('اسم ملف البرمجة؟', def, 'إضافة');
      else name = def;
    } catch (_) { name = def; }
    if (name == null) return;
    name = String(name).trim(); if (!name) return;
    try {
      const code = genScriptCode(p, /\.js$/i.test(name) ? name : name + '.js');
      const r = B.addScriptFile(name, code);
      tipOk('✔ اتضافت «' + r.name + '» في قسم البرمجة');
      /* ارجع لقسم البرمجة وافتح الملف عشان تشوفه */
      try { B.setSec('prog'); } catch (_) {}
      try { if (document.body.classList.contains('hc-on')) { active = false; document.body.classList.remove('hc-on'); cancelAnimationFrame(raf); } } catch (_) {}
      try { setTimeout(() => B.openScript && B.openScript(r.id), 60); } catch (_) {}
    } catch (e) { console.warn(e); tipOk('⚠ فشل الإضافة: ' + (e && e.message || e)); }
  }

  /* ملف كائن برمجي للشخصية الجاهزة: الشخصية الأصلية كاملة + التعديلات + الإكسسوارات على root
     — بتتحط في العالم وتتمشى/تجري حسب حركة الكائن، والبارامترات كلها ظاهرة وتتعدّل مباشرة */
  function genSobjCode(p, fileName) {
    if (p.animal) return [
      '// حيوان كرتوني «' + p.name + '» — CH.state: idle / walk / run / jump / sit (null = تلقائي مع الحركة)',
      '(function (Game, root) {',
      'const T = Game.THREE || window.THREE;',
      X().animal.toString(),
      'const A = hawaAnimal(T, ' + JSON.stringify(p.animal) + '); root.add(A.root);',
      'const CH = root.userData.hawaCharacter = { rig: A, state: null };',
      'if (root.userData.body) root.userData.body.visible = false;',
      'try { if (Game.rebuildSolid) Game.rebuildSolid(); } catch (e) {}',
      'let prev = null, hv = 0;',
      'Game.onUpdate(function (dt) {',
      '  dt = Math.min(dt || 0.016, 0.05);',
      '  if (root.userData.body) root.userData.body.visible = false;',
      '  const w = new T.Vector3(); root.getWorldPosition(w);',
      '  if (prev) hv += (Math.hypot(w.x - prev.x, w.z - prev.z) / Math.max(dt, 1e-4) - hv) * Math.min(1, dt * 8);',
      '  prev = w;',
      '  A.anim(dt, CH.state || (hv > 4 ? "run" : hv > 0.3 ? "walk" : "idle"));',
      '});',
      'root.userData.__bqCleanup = function () { root.remove(A.root); };',
      '})(Game, root);', ''
    ].join('\n');
    const cfg = fullCfg(p), SRC = window.HAWA_CHAR_SRC || {};
    const prm = [];
    [['skin', 'لون البشرة'], ['skinD', 'لون البشرة الغامق'], ['hair', 'لون الشعر'], ['iris', 'لون العين'], ['shirt', 'لون القميص'], ['jacket', 'لون الجاكيت'], ['pants', 'لون البنطلون'], ['tie', 'لون الكرافتة'], ['shoes', 'لون الجزمة'], ['belt', 'لون الحزام']]
      .forEach(k => prm.push({ key: k[0], label: k[1], type: 'color', value: cfg[k[0]] }));
    prm.push({ key: 'hairStyle', label: 'نوع الشعر', type: 'select', options: ['short', 'long', 'bun', 'naruto'], value: cfg.hairStyle || 'short' });
    prm.push({ key: 'beard', label: 'دقن', type: 'boolean', value: !!cfg.beard });
    prm.push({ key: 'glasses', label: 'نظارة', type: 'boolean', value: !!cfg.glasses });
    prm.push({ key: 'noTie', label: 'من غير كرافتة', type: 'boolean', value: !!cfg.noTie });
    prm.push({ key: 'headScale', label: 'حجم الراس', type: 'number', value: +cfg.headScale || 1, min: 0.7, max: 1.5, step: 0.05 });
    prm.push({ key: 'belly', label: 'البطن', type: 'number', value: +cfg.belly || 0.6, min: 0, max: 2, step: 0.05 });
    prm.push({ key: 'noseSize', label: 'حجم الأنف', type: 'number', value: +cfg.noseSize || 1.7, min: 0.5, max: 3.5, step: 0.05 });
    prm.push({ key: 'accessories', label: 'الإكسسوارات (بفاصلة، ممكن نوع:#لون)', type: 'text', value: (p.acc || []).join(',') });
    prm.push({ key: 'animate', label: 'أنيميشن مشي/جري مع الحركة', type: 'boolean', value: true });
    const accSrc = HC_ACC.toString().replace(/^function HC_ACC/, 'function hcAcc');
    return [
      '// ==========================================================================',
      '// كائن برمجي: شخصية «' + p.name + '» — من صانع الشخصيات   @char ' + p.id + '   ملف: ' + fileName,
      '// الشخصية الأصلية للمحرك (makeManRig/animRig حرفيًا) + التعديلات + الإكسسوارات، مبنية على root.',
      '// تقدر تبرمجها عادي (AI): الهيكل في متغير CH.rig — المفاصل: root pelvis waist chest neck head، AL/AR (sh el wr)، L/R (hip knee toe).',
      '// الأنيميشن: بيمشي لما الكائن يتحرك وبيجري لما السرعة تزيد (CH.state تقدر تغيّره من سكربت تاني: walk/run/jump/idle).',
      '// ==========================================================================',
      'Game.defineParams(' + JSON.stringify(prm, null, 1) + ');',
      '(function (Game, root) {',
      'const T = Game.THREE || window.THREE;',
      'const MODS = ' + JSON.stringify(p.mods || {}) + ';',
      String(SRC.playerDef || ('const PLAYER_DEF = ' + JSON.stringify(baseDef()) + ';')),
      String(SRC.rig || ''),
      accSrc,
      p.hero ? X().hero.toString() : '',
      'function rigJoint(rig, n) { const m = { head: rig.head, neck: rig.neck, chest: rig.chest, waist: rig.waist, pelvis: rig.pelvis, lArm: rig.AL.sh, rArm: rig.AR.sh, lForearm: rig.AL.el, rForearm: rig.AR.el, lWrist: rig.AL.wr, rWrist: rig.AR.wr }; return m[n] || null; }',
      'function P() { return Game.params || {}; }',
      'function cfgNow() { const p = P(), c = Object.assign({}, PLAYER_DEF, MODS);',
      "  ['skin','skinD','hair','iris','shirt','jacket','pants','tie','shoes','belt','hairStyle'].forEach(function (k) { if (p[k] != null && p[k] !== '') c[k] = p[k]; });",
      "  ['beard','glasses','noTie'].forEach(function (k) { if (p[k] != null) c[k] = !!p[k]; });",
      "  ['headScale','belly','noseSize'].forEach(function (k) { if (p[k] != null && p[k] !== '') c[k] = +p[k]; });",
      '  return c; }',
      'const CH = { rig: null, C: null, objs: [], state: null };',
      'root.userData.hawaCharacter = CH;',
      'let key = "";',
      'function build() {',
      '  if (CH.rig) { try { root.remove(CH.rig.root); } catch (e) {} }',
      '  const c = cfgNow(); CH.C = hawaOriginalCharacter(T, c); CH.rig = CH.C.makeManRig(); root.add(CH.rig.root); CH.objs = [];',
      p.hero ? '  hawaHero(T, CH.rig, ' + JSON.stringify(p.hero) + ');' : '',
      '  CH.rig.root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });',
      '  String(P().accessories || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (k) { try { CH.objs = CH.objs.concat(hcAcc(T, function (n) { return rigJoint(CH.rig, n); }, k)); } catch (e) { console.warn("acc", k, e); } });',
      '  /* v2.89.75: المكعب الاحتياطي يتخفى، والتصادم يتحسب على الشكل الحقيقي */',
      '  if (root.userData.body) root.userData.body.visible = false;',
      '  try { if (Game.rebuildSolid) Game.rebuildSolid(); } catch (e) {}',
      '}',
      'let prev = null, hv = 0, ph = 0, t = 0;',
      '/* أول بناء فوراً قبل ما التصادم يتسجل */',
      'key = JSON.stringify(P()); build();',
      'Game.onUpdate(function (dt) {',
      '  dt = Math.min(dt || 0.016, 0.05); t += dt;',
      '  if (root.userData.body) root.userData.body.visible = false;',
      '  const k = JSON.stringify(P()); if (k !== key || !CH.rig) { key = k; build(); }',
      '  const wp = new T.Vector3(); root.getWorldPosition(wp);',
      '  if (prev) { const sp = Math.hypot(wp.x - prev.x, wp.z - prev.z) / Math.max(dt, 1e-4); hv += (sp - hv) * Math.min(1, dt * 8); }',
      '  prev = wp;',
      '  let st = CH.state; if (P().animate === false && !st) { hv = 0; }',
      '  const run = st === "run" || (!st && hv > 4), mov = st === "walk" || run || (!st && hv > 0.3), air = st === "jump";',
      '  const v = st === "run" ? 6 : st === "walk" ? 2.4 : hv;',
      '  ph += dt * (2.2 + v * 0.35);',
      '  try { CH.C.animRig(CH.rig, dt, { moving: mov, run: run, air: air, ph: ph, sf: Math.min(1, v / 5.5), hv: v, vy: air ? Math.cos(t * 4) * 3 : 0, turn: 0, az: 0, fz: 0, fx: 0, camRel: 0, camPitch: 0 }, new Set()); } catch (e) {}',
      '});',
      'root.userData.__bqCleanup = function () { try { if (CH.rig) root.remove(CH.rig.root); } catch (e) {} };',
      '})(Game, root);',
      ''
    ].join('\n');
  }
  HC.genSobjCode = genSobjCode;

  async function addPresetSobj(p) {
    const B = bridge();
    if (!B || !B.addSobjFile) { tipOk('⚠ المحرك مش جاهز — افتح مشروع الأول'); return; }
    const def = (p.id === 'orig' ? 'شخصية_هوا_الأصلي' : 'شخصية_' + p.name.replace(/\s+/g, '_'));
    let name = def;
    try { if (window.HawaUI && HawaUI.prompt) name = await HawaUI.prompt('اسم الكائن البرمجي؟', def, 'إضافة'); } catch (_) {}
    if (name == null) return; name = String(name).trim(); if (!name) return;
    try {
      const r = B.addSobjFile(name, genSobjCode(p, name));
      tipOk('✔ اتضافت «' + r.name + '» في الكائنات البرمجية — حطها في العالم');
      try { B.setSec('sobj'); } catch (_) {}
      try { active = false; document.body.classList.remove('hc-on'); cancelAnimationFrame(raf); } catch (_) {}
    } catch (e) { console.warn(e); tipOk('⚠ فشل الإضافة: ' + (e && e.message || e)); }
  }

  /* رسالة فوق كل حاجة (صانع الشخصيات والاستوديو بيغطوا الـ tip بتاع المحرك) */
  let _toastT = 0;
  function tipOk(t) {
    try {
      let el = document.getElementById('hcToast');
      if (!el) { el = document.createElement('div'); el.id = 'hcToast'; document.body.appendChild(el); }
      el.textContent = t; el.classList.add('show');
      clearTimeout(_toastT); _toastT = setTimeout(() => el.classList.remove('show'), 2800);
      if (!document.body.classList.contains('hc-on') && !document.body.classList.contains('hcs-on')) { const B = bridge(); if (B && B.tip) B.tip(t); }
    } catch (_) {}
  }

  function ensureDom() {
    if (document.getElementById('charsRoot')) return;
    const el = document.createElement('div');
    el.id = 'charsRoot';
    el.innerHTML = '<header class="hc-top">'
      + '<button type="button" class="hc-top-btn ghost" id="hcBack" aria-label="رجوع للبناء">⟵<span class="hc-lbl"> رجوع للبناء</span></button>'
      + '<div class="hc-title">صانع الشخصيات<small>Hawa Character Studio</small></div>'
      + '<button type="button" class="hc-top-btn ghost" id="hcHelp" aria-label="مساعدة" title="معلومة">ⓘ</button>'
      + '</header>'
      + '<div class="hc-body">'
      + '<section class="hc-stage-wrap"><canvas id="hcCv"></canvas>'
      + '<div class="hc-anim" id="hcAnim" role="group" aria-label="الحركات"></div>'
      + '<div class="hc-stage-hint">اسحب لتدوير الشخصية · اختار شخصية من القائمة</div></section>'
      + '<aside class="hc-side"><div class="hc-side-hd"><h3>👤 الشخصيات الجاهزة</h3>'
      + '<button type="button" class="hc-edit-btn" id="hcEditBtn">✦ استوديو الإنشاء</button></div>'
      + '<div class="hc-list" id="hcList"></div></aside>'
      + '</div>'
      + '<footer class="hc-foot"><div class="hc-sel-name" id="hcSelName">الشخصية المحددة: <b>—</b></div>'
      + '<button type="button" class="hc-top-btn pri" id="hcAddProg">＋ أضف للبرمجة</button></footer>';
    document.body.appendChild(el);
    rootEl = el;
    document.getElementById('hcBack').onclick = () => leave();
    document.getElementById('hcAddProg').onclick = () => addToProg();
    document.getElementById('hcEditBtn').onclick = () => { if (window.HawaCharStudio) HawaCharStudio.open(); else tipOk('⚠ ملف الاستوديو مش محمّل'); };
    document.getElementById('hcHelp').onclick = () => { tipOk('اختار شخصية · لفها بالماوس · «إضافة لملف برمجي» بيسألك: قسم البرمجة ولا كائن برمجي'); };
  }

  function enter() {
    ensureDom();
    document.body.classList.add('hc-on');
    active = true;
    initStage(); renderList(); setCharacter(selId); bindDrag(); resize();
    cancelAnimationFrame(raf);
    if (stage) stage.last = performance.now();
    raf = requestAnimationFrame(tick);
    window.removeEventListener('resize', resize); window.addEventListener('resize', resize);
  }
  function leave() {
    active = false;
    document.body.classList.remove('hc-on');
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    try {
      const b = document.querySelector('#secs [data-sec="objects"]') || document.querySelector('#mSecs [data-sec="objects"]') || document.querySelector('[data-m-sec="objects"]');
      if (b) b.click();
    } catch (_) {}
  }
  function onSec(s) {
    if (s === 'chars') enter();
    else if (active) { active = false; document.body.classList.remove('hc-on'); cancelAnimationFrame(raf); }
  }

  HC.tipOk = tipOk; HC.esc = esc; HC.onSec = onSec; HC.isActive = () => !!active; HC.enter = enter; HC.leave = leave; HC.presets = PRESETS; HC.genScriptCode = genScriptCode;
  document.addEventListener('DOMContentLoaded', () => { try { ensureDom(); } catch (_) {} });
})();
