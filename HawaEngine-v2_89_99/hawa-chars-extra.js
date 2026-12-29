/* الأبطال الخارقين + الحيوانات — تصميمات أصلية لمحرك هوا (v2.89.84: شعار الصدر = أيقونة المحرك + خوذة الدرع الجديدة) */
(function () {
  'use strict';
  /* ============================================================
     hawaHero — بيتحقن كنص في ملف الكائن، فلازم يفضل مستقل بذاته (من غير أي متغير برّه)
     rig: { chest, waist, pelvis, head, AL:{sh,el,wr}, AR:{sh,el,wr}, L:{hip,knee,ankle}, R:{...}, cape:[joint] }
     h:   { suit, pants, emblem, accent, sides, bulk, mask, face, cape, wings, ice, glow, scarf, ears, gloves, boots }
     ============================================================ */
  function hawaHero(T, rig, h) {
    const b = h.bulk || 1;
    const suit = h.suit || '#2244aa', pants = h.pants || suit, emb = h.emblem || '#ffd54a';
    const acc = h.accent || emb, glove = h.gloves || acc, boot = h.boots || acc;
    const dk = (c, f) => '#' + new T.Color(c).multiplyScalar(f).getHexString();
    const mats = {};
    const M = (c, o) => {
      const k = c + (o ? JSON.stringify(o) : '');
      if (!mats[k]) mats[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.15 }, o || {}));
      return mats[k];
    };
    const GL = (c) => M(c, { emissive: c, emissiveIntensity: h.glow != null ? h.glow : 0.6, roughness: 0.3 });
    const add = (par, g, m, x, y, z, rx, ry, rz) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0); o.userData.hawaHeroPart = 1; o.castShadow = true; par.add(o); return o; };
    const box = (w, hh, d) => new T.BoxGeometry(w, hh, d);
    const cyl = (rt, rb, hh, s) => new T.CylinderGeometry(rt, rb, hh, s || 10);
    const sph = (r, ws, hs) => new T.SphereGeometry(r, ws || 12, hs || 9);
    const wide = (j, x, z) => j && j.children.forEach(m => { if (m.isMesh && !m.userData.hawaHeroPart) { m.scale.x *= x; m.scale.z *= z; } });

    /* ---- بنية الجسم: أعرض وأقوى (نفس مبدأ النسخة القديمة لكن بدون فجوات) ---- */
    wide(rig.chest, 1.26 * b, 1.16 * b); wide(rig.waist, 0.92 * b, 0.96); wide(rig.pelvis, 0.97 * b, 1);
    [rig.AL, rig.AR].forEach(a => { if (!a) return; if (!a.sh.userData._hb) { a.sh.userData._hb = 1; a.sh.position.x *= 1.2 * b; } wide(a.sh, 1.24 * b, 1.24 * b); wide(a.el, 1.16 * b, 1.16 * b); });
    [rig.L, rig.R].forEach(l => { if (l) { wide(l.hip, 1.1 * b, 1.1 * b); wide(l.knee, 1.06 * b, 1.06 * b); } });
    const fz = 0.178 * b;                     /* مقدمة الصدر بعد التعريض */
    const rb = 0.5 * b;

    /* ---- الصدر: عضلات + شعار ---- */
    [-1, 1].forEach(s => {
      add(rig.chest, box(0.115 * b, 0.1, 0.05), M(dk(suit, 0.82)), s * 0.072 * b, 0.19, fz - 0.012, -0.12, 0, s * 0.1);
      add(rig.chest, box(0.1 * b, 0.025, 0.045), M(dk(suit, 0.6)), s * 0.07 * b, 0.135, fz - 0.016, -0.12, 0, s * 0.1);
    });
    add(rig.chest, box(0.012, 0.19, 0.04), M(dk(suit, 0.55)), 0, 0.15, fz - 0.015);
    [-1, 1].forEach(s => [0.1, 0.055].forEach(y => add(rig.waist, box(0.07, 0.016, 0.02), M(dk(suit, 0.7)), s * 0.045, y + 0.04, 0.098)));
    /* شعار الصدر: درع مضلّع + أيقونة المحرك (logo) في النص — بديل الرموز القديمة (نجمة/برق/حلقة...) */
    const LOGO = 'data:image/png;base64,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';
    const logoTex = () => {
      if (T.__hawaLogoTex) return T.__hawaLogoTex;
      const img = new Image(); const tx = new T.Texture(img);
      if (T.SRGBColorSpace) tx.colorSpace = T.SRGBColorSpace; else if (T.sRGBEncoding) tx.encoding = T.sRGBEncoding;
      tx.anisotropy = 4;
      img.onload = () => { tx.needsUpdate = true; }; img.src = LOGO;
      T.__hawaLogoTex = tx; return tx;
    };
    const sides = Math.max(3, h.sides || 5);
    const shp = new T.Shape();
    for (let i = 0; i < sides; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / sides, r = 0.112; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) shp.lineTo(x, y); else shp.moveTo(x, y); }
    shp.closePath();
    const plate = new T.ExtrudeGeometry(shp, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
    add(rig.chest, plate, M(dk(emb, 0.5), { metalness: 0.55, roughness: 0.35 }), 0, 0.165, fz);
    add(rig.chest, new T.TorusGeometry(0.081, 0.0085, 8, 32), M(emb, { metalness: 0.7, roughness: 0.25 }), 0, 0.165, fz + 0.022);
    const lt = logoTex();
    add(rig.chest, new T.CircleGeometry(0.075, 40), new T.MeshStandardMaterial({ map: lt, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: 0.55, roughness: 0.5, metalness: 0, transparent: true, alphaTest: 0.35 }), 0, 0.165, fz + 0.0235);
    /* ياقة */
    add(rig.chest, cyl(0.105, 0.135 * b, 0.05, 12), M(dk(suit, 0.7)), 0, 0.285, -0.005);
    add(rig.chest, new T.TorusGeometry(0.115, 0.012, 6, 16), M(acc), 0, 0.262, 0, Math.PI / 2);

    /* ---- الحزام ---- */
    add(rig.waist, box(0.31 * b, 0.055, 0.205), M(dk(acc, 0.55), { metalness: 0.3 }), 0, 0.015, 0);
    add(rig.waist, box(0.075, 0.062, 0.02), GL(emb), 0, 0.015, 0.108);
    [-1, 1].forEach(s => add(rig.waist, box(0.05, 0.06, 0.04), M(dk(acc, 0.45)), s * 0.1 * b, 0.0, 0.1));

    /* ---- الأذرع: كتف + ركبة مرفق + قفاز ---- */
    [[rig.AL, -1], [rig.AR, 1]].forEach(([a, s]) => {
      if (!a) return;
      add(a.sh, sph(0.088 * b, 12, 9), M(suit), 0, 0.005, 0);                                    /* كرة الكتف: بتخفي الفجوة */
      const pad = add(a.sh, new T.SphereGeometry(0.1 * b, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(acc, { metalness: 0.35 }), s * 0.012, 0.035, 0, 0, 0, s * -0.22);
      add(a.sh, new T.TorusGeometry(0.098 * b, 0.011, 6, 16), M(emb), s * 0.012, 0.037, 0, Math.PI / 2, 0, s * -0.22);
      add(a.el, sph(0.066 * b, 10, 8), M(suit), 0, 0, 0);                                         /* كرة المرفق */
      add(a.el, cyl(0.053 * b, 0.049 * b, 0.07, 14), M(dk(suit, 0.78)), 0, -0.095, 0);                    /* عضلة الساعد */
      add(a.el, cyl(0.062 * b, 0.056 * b, 0.075, 12), M(glove, { metalness: 0.3 }), 0, -0.22, 0);   /* كفة القفاز */
      add(a.el, new T.TorusGeometry(0.06 * b, 0.009, 6, 14), M(emb), 0, -0.186, 0, Math.PI / 2);
      if (a.wr) {
        add(a.wr, sph(0.03, 10, 8), M(glove), 0, 0.0, 0);
        const gm = M(glove, { roughness: 0.6 });
        a.wr.traverse(o => { if (o.isMesh && !o.userData.hawaHeroPart) o.material = gm; });     /* الإيد كلها قفاز */
      }
    });
    /* ---- الرجلين: ورك + ركبة + جزمة ---- */
    [rig.L, rig.R].forEach(l => {
      if (!l) return;
      add(l.hip, sph(0.095 * b, 12, 9), M(pants), 0, -0.01, 0);
      add(l.knee, sph(0.078 * b, 12, 9), M(pants), 0, 0, 0);
      add(l.knee, box(0.1 * b, 0.1, 0.05), M(acc, { metalness: 0.35 }), 0, 0.0, 0.07 * b, -0.1);   /* واقي الركبة */
      add(l.knee, cyl(0.07 * b, 0.075 * b, 0.12, 10), M(boot, { metalness: 0.25 }), 0, -0.285, 0);  /* حذاء طويل */
      add(l.knee, new T.TorusGeometry(0.075 * b, 0.011, 6, 14), M(emb), 0, -0.225, 0, Math.PI / 2);
      if (l.ankle) {
        add(l.ankle, sph(0.058, 10, 8), M(boot), 0, 0.01, 0);
        add(l.ankle, box(0.12, 0.05, 0.08), M(dk(boot, 0.8)), 0, -0.012, 0.12);
      }
    });

    /* ---- القناع / الخوذة ---- */
    const face = h.face || (h.mask ? 'domino' : '');
    const mk = h.mask || suit;
    const fzH = (y) => (0.148 + 0.036 * (y + 0.02) / 0.32) * 0.96;
    if (face === 'domino' || face === 'cowl') {
      const z = fzH(0.12) + 0.012, mm = M(mk);
      add(rig.head, box(0.35, 0.034, 0.03), mm, 0, 0.18, z - 0.004);
      add(rig.head, box(0.33, 0.016, 0.03), mm, 0, 0.066, z - 0.004);
      [-1, 1].forEach(s => { add(rig.head, box(0.05, 0.12, 0.03), mm, s * 0.15, 0.12, z - 0.004); add(rig.head, box(0.046, 0.075, 0.03), mm, s * 0.012, 0.12, z - 0.004); });
      [-1, 1].forEach(s => add(rig.head, box(0.015, 0.1, 0.3), mm, s * 0.19, 0.12, -0.02));
    }
    if (face === 'cowl') {
      const mm = M(mk);
      add(rig.head, box(0.4, 0.19, 0.4), mm, 0, 0.265, -0.004);
      add(rig.head, box(0.4, 0.34, 0.09), mm, 0, 0.09, -0.17);
      [-1, 1].forEach(s => add(rig.head, box(0.04, 0.26, 0.32), mm, s * 0.19, 0.1, -0.03));
      if (h.ears) [-1, 1].forEach(s => add(rig.head, new T.ConeGeometry(0.06, 0.2, 4), mm, s * 0.12, 0.46, -0.02, 0, Math.PI / 4, s * -0.12));
    }
    if (face === 'helmet') {                                              /* خوذة كاملة (الدرع): بتستبدل الراس الأصلي بقشرة ملساء + قناع وجه + عيون مضيئة */
      rig.head.children.forEach(m => { if (!m.userData.hawaHeroPart) m.visible = false; });   /* شعر/وش/أنف/عيون الأصلي ما يطلعوش من الخوذة */
      const hm = M(mk, { metalness: 0.5, roughness: 0.38 }), fm = M(acc, { metalness: 0.55, roughness: 0.34 }), dm = M(dk(mk, 0.4), { metalness: 0.4, roughness: 0.5 });
      const shell = add(rig.head, sph(0.262, 24, 16), hm, 0, 0.15, -0.012); shell.scale.set(0.95, 1.0, 1.0);
      const jaw = add(rig.head, sph(0.2, 18, 12), hm, 0, 0.03, 0.01); jaw.scale.set(1.0, 0.8, 1.05);
      const fs = new T.Shape();                                                         /* قناع الوجه الذهبي: عريض عند الجبين ويضيق عند الذقن */
      fs.moveTo(-0.115, 0.245); fs.lineTo(0.115, 0.245); fs.lineTo(0.128, 0.12); fs.quadraticCurveTo(0.12, 0.0, 0.07, -0.065); fs.lineTo(-0.07, -0.065); fs.quadraticCurveTo(-0.12, 0.0, -0.128, 0.12); fs.closePath();
      add(rig.head, new T.ExtrudeGeometry(fs, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }), fm, 0, 0, 0.205);
      add(rig.head, box(0.31, 0.032, 0.07), dm, 0, 0.275, 0.2, -0.1);                   /* حافة الجبين */
      [-1, 1].forEach(s => add(rig.head, box(0.095, 0.03, 0.02), GL(emb), s * 0.068, 0.165, 0.268, 0, 0, s * 0.16));   /* عيون مضيئة */
      add(rig.head, box(0.022, 0.09, 0.02), dm, 0, 0.095, 0.268);                       /* خط الأنف */
      [0, 1, 2].forEach(i => add(rig.head, box(0.1 - i * 0.016, 0.009, 0.014), dm, 0, 0.025 - i * 0.025, 0.268));   /* فتحات تنفس */
      add(rig.head, box(0.034, 0.08, 0.26), fm, 0, 0.405, -0.03);                      /* تاج علوي */
      [-1, 1].forEach(s => add(rig.head, cyl(0.055, 0.055, 0.04, 14), dm, s * 0.245, 0.12, -0.01, 0, 0, Math.PI / 2));   /* أذنين جانبيتين */
    }
    if (face === 'wrap') {                                                /* لثام + عمامة (فارس الصحراء) */
      const wm = M(mk, { roughness: 0.9 });
      const z = fzH(0.03) + 0.018;
      add(rig.head, box(0.35, 0.13, 0.035), wm, 0, 0.03, z);
      add(rig.head, box(0.4, 0.15, 0.4), wm, 0, 0.27, -0.004);
      add(rig.head, new T.TorusGeometry(0.2, 0.03, 6, 16), M(dk(mk, 0.8)), 0, 0.2, 0, Math.PI / 2);
      [-1, 1].forEach(s => add(rig.head, box(0.03, 0.2, 0.3), wm, s * 0.19, 0.1, -0.03));
      add(rig.head, box(0.4, 0.4, 0.08), wm, 0, 0.0, -0.18);
    }

    /* ---- كيب ---- */
    if (h.cape) {
      const cj = rig.cape && rig.cape[0] ? rig.cape[0] : null;
      const par = cj || rig.chest;
      const g = new T.PlaneGeometry(1, 1, 8, 12), ps = g.attributes.position;
      for (let i = 0; i < ps.count; i++) {
        const u = ps.getX(i), t = 0.5 - ps.getY(i);
        const wd = (0.34 + 0.34 * t) * b * 1.05;
        ps.setXYZ(i, u * wd, -t * 0.98, -t * t * 0.06 + Math.sin(u * 9 + t * 3) * 0.012 * t);
      }
      g.computeVertexNormals();
      const cm = new T.MeshStandardMaterial({ color: h.cape, roughness: 0.75, side: T.DoubleSide, flatShading: true });
      const cp = new T.Mesh(g, cm); cp.userData.hawaHeroPart = 1; cp.castShadow = true;
      if (cj) cp.position.set(0, 0, -0.01); else cp.position.set(0, 0.3, -0.14);
      par.add(cp);
      const tg = new T.PlaneGeometry(1, 0.05, 8, 1), tp = tg.attributes.position;
      for (let i = 0; i < tp.count; i++) { const u = tp.getX(i); tp.setXYZ(i, u * 0.7 * b * 1.05, tp.getY(i) - 0.97, -0.06 + Math.sin(u * 9 + 3) * 0.012); }
      const tr = new T.Mesh(tg, new T.MeshStandardMaterial({ color: emb, side: T.DoubleSide, roughness: 0.5 })); tr.userData.hawaHeroPart = 1; cp.add(tr);
      add(par, box(0.3 * b, 0.05, 0.05), M(acc, { metalness: 0.4 }), 0, cj ? 0.0 : 0.0, cj ? 0.0 : 0.0);
    }
    /* ---- أجنحة ---- */
    if (h.wings) {
      [-1, 1].forEach(s => {
        const w = new T.Group(); w.position.set(s * 0.07, 0.2, -0.17 * b); w.rotation.set(0.1, s * 0.45, s * 0.5); w.userData.hawaHeroPart = 1; rig.chest.add(w);
        for (let i = 0; i < 6; i++) {
          const L = 0.5 - i * 0.045;
          add(w, box(0.075, L, 0.012), M(i % 2 ? h.wings : dk(h.wings, 0.85), { roughness: 0.6 }), s * (0.08 + i * 0.075), L / 2 - 0.02 - i * 0.02, 0, 0, 0, s * (-0.12 - i * 0.07));
        }
      });
    }
    /* ---- شظايا الجليد ---- */
    if (h.ice) [rig.AL, rig.AR].forEach((a, ai) => {
      if (!a) return; const s = ai ? 1 : -1;
      [[0, 0.1, 0.0, 0.0, 0.3], [0.04, 0.07, 0.06, 0.4, 0.2], [-0.03, 0.07, -0.05, -0.4, 0.2]].forEach(p => add(a.sh, new T.ConeGeometry(0.03, p[4] > 0.25 ? 0.2 : 0.14, 5), M(h.ice, { transparent: true, opacity: 0.8, emissive: h.ice, emissiveIntensity: 0.25 }), s * 0.02 + p[0], p[1] + 0.07, p[2], p[3] * 0.5, 0, s * (0.35 + p[3])));
    });
    /* ---- إيشارب ---- */
    if (h.scarf) {
      add(rig.chest, new T.TorusGeometry(0.1, 0.034, 8, 14), M(h.scarf, { roughness: 0.9 }), 0, 0.29, 0.0, Math.PI / 2);
      add(rig.chest, box(0.07, 0.34, 0.018), M(h.scarf, { roughness: 0.9 }), 0.05, 0.1, -0.15, 0.16);
    }
  }

  /* ============================================================
     hawaAnimal — بيتحقن كنص أيضاً. مفاصل: hip(كتف/ورك) → knee → paw. كل مفصل عليه كرة تغطي الفراغ.
     ============================================================ */
  function hawaAnimal(T, a) {
    const SM = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o || {}));
    const main = SM(a.color), alt = SM(a.alt), dark = SM(0x16161c, { roughness: 0.5 }), white = SM(0xffffff, { roughness: 0.3 });
    const pat = SM(a.spot != null ? a.spot : 0x2b2622), inner = SM(a.inner != null ? a.inner : 0xe9a3a8), hoofM = SM(0x2a2420, { roughness: 0.5 });
    const mesh = (par, g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    const SPH = new T.SphereGeometry(1, 18, 14);
    const ball = (par, m, x, y, z, sx, sy, sz) => { const o = mesh(par, SPH, m, x, y, z); o.scale.set(sx, sy, sz); return o; };
    const joint = (par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); par.add(g); return g; };
    const tube = (par, m, r0, r1, len, x, y, z) => mesh(par, new T.CylinderGeometry(r0, r1, len, 12), m, x, y, z);
    const root = new T.Group(), body = joint(root, 0, 0, 0);
    const L = a.leg, W = a.w, H = a.h, D = a.len, y = L + H * 0.7;
    const kind = a.kind || '';
    /* جسم من 3 كتل متصلة (صدر + وسط + مؤخرة) + بطن فاتح */
    ball(body, main, 0, y, 0, W, H, D * 0.95);
    ball(body, main, 0, y + H * 0.03, D * 0.36, W * 0.97, H * 1.0, D * 0.5);
    ball(body, main, 0, y, -D * 0.4, W * 0.95, H * 0.98, D * 0.48);
    ball(body, alt, 0, y - H * 0.4, D * 0.03, W * 0.72, H * 0.55, D * 0.8);
    if (a.humps) for (let i = 0; i < a.humps; i++) ball(body, main, 0, y + H * 0.85, D * (0.15 - i * 0.55), W * 0.5, H * 0.55, D * 0.3);
    /* بقع / شرائط */
    if (a.spots) [[0.9, 0.1, 0.34], [2.2, -0.2, 0.3], [0.2, -0.45, 0.3], [-0.6, 0.35, 0.26], [1.5, -0.5, 0.28]].forEach(p => {
      const n = new T.Vector3(Math.cos(p[0]) / W, Math.sin(p[0]) / H, 0).normalize();
      const o = ball(body, pat, Math.cos(p[0]) * W * 0.985, y + Math.sin(p[0]) * H * 0.985, p[1] * D, p[2] * D * 0.28, p[2] * D * 0.22, 0.03);
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n);
    });
    if (a.stripes) for (let i = 0; i < 5; i++) { const o = ball(body, pat, 0, y + H * 0.8, (0.35 - i * 0.2) * D, W * 0.85, H * 0.28, D * 0.035); o.rotation.z = 0; }
    if (a.wool) for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; ball(body, main, Math.cos(t) * W * 0.8, y + Math.sin(t) * H * 0.8, ((i * 7) % 5 - 2) * D * 0.2, W * 0.42, W * 0.42, W * 0.42); }
    /* أرجل: مفصل الكتف/الورك + كرات تغطي الفجوة + مخلب/حافر */
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map((p, idx) => {
      const front = idx < 2;
      const hip = joint(body, p[0] * W * 0.66, L + H * 0.3, p[1] * D * (front ? 0.5 : 0.62)), up = (L + H * 0.3) / 2;
      ball(hip, main, 0, 0, 0, a.th * 1.28, a.th * 1.28, a.th * 1.35);
      tube(hip, main, a.th * 1.25, a.th * 0.82, up, 0, -up / 2, 0);
      const knee = joint(hip, 0, -up, 0);
      ball(knee, main, 0, 0, 0, a.th * 0.82, a.th * 0.82, a.th * 0.82);
      tube(knee, main, a.th * 0.8, a.th * 0.62, up, 0, -up / 2, 0);
      const ank = joint(knee, 0, -up, 0);
      ball(ank, main, 0, 0, 0, a.th * 0.62, a.th * 0.62, a.th * 0.62);
      if (a.hoof) { tube(ank, hoofM, a.th * 0.72, a.th * 0.82, a.th * 0.7, 0, -a.th * 0.3, a.th * 0.05); }
      else {
        ball(ank, alt, 0, -a.th * 0.35, a.th * 0.35, a.th * 0.95, a.th * 0.5, a.th * 1.3);
        for (let t = -1; t <= 1; t++) ball(ank, alt, t * a.th * 0.38, -a.th * 0.4, a.th * 1.35, a.th * 0.27, a.th * 0.24, a.th * 0.3);
      }
      return { hip, knee, ank };
    });
    /* رقبة + راس */
    const R = a.head, neck = joint(body, 0, y + H * 0.45, D * 0.8), head = joint(neck, 0, a.neck, R * 0.45);
    const nl = Math.max(a.neck * 1.5, R * 0.9);
    const nk = tube(neck, main, R * 0.55, R * 0.8, nl, 0, a.neck * 0.45, R * 0.05); nk.rotation.x = Math.atan2(R * 0.45, Math.max(a.neck, 0.01)) * 0.9;
    ball(head, main, 0, 0, 0, R, R * 0.95, R * 0.98);                                          /* الجمجمة */
    ball(head, alt, 0, -R * 0.28, R * 0.78, R * 0.52, R * 0.4, R * a.snout);                    /* الخطم */
    ball(head, main, 0, -R * 0.12, R * 0.75, R * 0.4, R * 0.35, R * (a.snout * 0.7));
    const tip = R * 0.78 + R * a.snout;
    const jaw = joint(head, 0, -R * 0.4, R * 0.35);
    ball(jaw, alt, 0, -R * 0.05, R * 0.4, R * 0.36, R * 0.13, R * (a.snout * 0.85));            /* الفك السفلي */
    mesh(head, new T.BoxGeometry(R * 0.5, R * 0.025, R * a.snout * 1.3), dark, 0, -R * 0.38, R * 0.85);
    if (kind === 'dog' || kind === 'wolf') { const tg = ball(jaw, SM(0xe57c8a), 0, -R * 0.02, R * 0.5, R * 0.14, R * 0.05, R * 0.3); }
    if (a.ears === 'pig') { ball(head, SM(0xe8788f), 0, -R * 0.28, tip, R * 0.34, R * 0.28, R * 0.1); [-1, 1].forEach(s => ball(head, dark, s * R * 0.11, -R * 0.28, tip + R * 0.08, R * 0.05, R * 0.08, R * 0.04)); }
    else if (a.ears === 'long' || kind === 'horse' || kind === 'camel') { ball(head, dark, 0, -R * 0.15, tip - R * 0.05, R * 0.3, R * 0.22, R * 0.15); }
    else { ball(head, dark, 0, -R * 0.1, tip - R * 0.04, R * 0.16, R * 0.12, R * 0.11); }
    const eyes = [-1, 1].map(s => {
      const e = joint(head, s * R * 0.42, R * 0.22, R * 0.78);
      ball(e, white, 0, 0, 0, R * 0.22, R * 0.25, R * 0.14);
      const ir = ball(e, SM(a.eye != null ? a.eye : 0x3b2a1a, { roughness: 0.25 }), 0, 0, R * 0.1, R * 0.15, R * 0.18, R * 0.07);
      ball(e, dark, 0, 0, R * 0.15, R * 0.09, R * 0.11, R * 0.05);
      ball(e, white, R * 0.04, R * 0.06, R * 0.19, R * 0.03, R * 0.03, R * 0.02);
      ball(head, main, s * R * 0.42, R * 0.4, R * 0.74, R * 0.28, R * 0.08, R * 0.16);          /* حاجب */
      return e;
    });
    if (a.whiskers) [-1, 1].forEach(s => [-0.12, 0, 0.12].forEach(t => { const w = tube(head, white, 0.004, 0.002, R * 0.9, s * R * 0.5, -R * 0.22 + t * R * 0.5, tip - R * 0.25); w.rotation.z = Math.PI / 2 + t * s * 1.2; }));
    const ears = [-1, 1].map(s => {
      const e = joint(head, s * R * 0.6, R * 0.66, -R * 0.05), k = a.ears;
      if (k === 'dog') { ball(e, alt, s * R * 0.2, -R * 0.3, 0, R * 0.2, R * 0.55, R * 0.3); }
      else if (k === 'rabbit') { ball(e, main, 0, R * 0.9, 0, R * 0.2, R * 1.0, R * 0.1); ball(e, inner, 0, R * 0.9, R * 0.06, R * 0.1, R * 0.8, R * 0.04); }
      else if (k === 'long') { ball(e, main, s * R * 0.1, R * 0.6, 0, R * 0.17, R * 0.75, R * 0.09); ball(e, inner, s * R * 0.1, R * 0.6, R * 0.05, R * 0.09, R * 0.6, R * 0.04); e.rotation.z = -s * 0.5; }
      else if (k === 'round') { ball(e, main, s * R * 0.05, R * 0.1, 0, R * 0.34, R * 0.34, R * 0.16); ball(e, inner, s * R * 0.05, R * 0.1, R * 0.08, R * 0.2, R * 0.2, R * 0.08); }
      else if (k === 'side') { ball(e, main, s * R * 0.4, -R * 0.15, 0, R * 0.45, R * 0.2, R * 0.12); }
      else if (k === 'pig') { ball(e, SM(0xf0a0b0), s * R * 0.15, -R * 0.05, 0, R * 0.3, R * 0.38, R * 0.09); e.rotation.z = -s * 0.7; }
      else { mesh(e, new T.ConeGeometry(R * 0.3, R * 0.7, 4), main, 0, R * 0.25, 0); mesh(e, new T.ConeGeometry(R * 0.2, R * 0.5, 4), inner, 0, R * 0.2, R * 0.07); e.rotation.z = -s * 0.25; }
      e.userData.z = e.rotation.z; return e;
    });
    if (a.horns) [-1, 1].forEach(s => { const h = mesh(head, new T.ConeGeometry(R * 0.13, R * 0.7, 8), SM(0xf3e6c4, { roughness: 0.5 }), s * R * 0.35, R * 1.05, 0); h.rotation.z = -s * 0.45; });
    if (a.mane) for (let i = 0; i < 7; i++) ball(neck, a.maneC != null ? SM(a.maneC) : alt, 0, a.neck * i / 6 + R * 0.35, -R * 0.35 + i * R * 0.04, R * 0.2, R * 0.38, R * 0.3);
    if (a.lionMane) { for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; ball(head, SM(a.maneC), Math.cos(t) * R * 0.95, Math.sin(t) * R * 0.95 - R * 0.05, -R * 0.35, R * 0.4, R * 0.4, R * 0.5); } }
    if (a.beard) ball(jaw, alt, 0, -R * 0.35, R * 0.55, R * 0.1, R * 0.35, R * 0.1);
    /* ذيل */
    const tail = []; let par = joint(body, 0, y + H * 0.28, -D * 0.92);
    const n = a.tail === 'puff' ? 1 : (a.tail === 'bushy' ? 4 : 8);
    for (let i = 0; i < n; i++) {
      tail.push(par);
      if (a.tail === 'puff') ball(par, alt, 0, 0, -0.05, 0.11, 0.11, 0.11);
      else if (a.tail === 'curl') { ball(par, main, 0, 0, -0.03, 0.028, 0.028, 0.055); par.rotation.x = 1.3; }
      else if (a.tail === 'bushy') ball(par, i === n - 1 ? white : main, 0, 0, -0.08, 0.07 + i * 0.012, 0.07 + i * 0.012, 0.14);
      else { const r0 = (a.mane ? 0.045 : 0.05) * (1 - i * 0.07) * (a.tuft && i === n - 1 ? 1.9 : 1); ball(par, a.mane || a.tuft ? (i >= n - 1 ? SM(a.maneC != null ? a.maneC : a.alt) : main) : main, 0, 0, -0.04, r0, r0, 0.075); }
      par = joint(par, 0, 0, a.tail === 'bushy' ? -0.15 : -0.065);
      if (a.tail === 'up') tail[i].rotation.x = 0.16; if (a.mane || a.tuft) tail[i].rotation.x = -0.1;
    }
    const tx = tail.map(j => j.rotation.x);
    let t = 0, ph = 0, k = 0, s = 0;
    const ease = (v, to, dt) => v + (to - v) * Math.min(1, dt * 8);
    function anim(dt, state) {
      t += dt;
      const run = state === 'run', mov = run || state === 'walk', sit = state === 'sit', jump = state === 'jump';
      k = ease(k, run ? 0.85 : mov ? 0.5 : 0, dt); s = ease(s, sit ? 1 : 0, dt);
      ph += dt * (run ? 13 : 7);
      const off = run ? [0, 0.5, Math.PI, Math.PI + 0.5] : [0, Math.PI, Math.PI, 0];
      const jt = (t % 1.1) / 1.1, air = jump ? Math.sin(Math.PI * jt) : 0;
      legs.forEach((l, i) => {
        const front = i < 2, w = Math.sin(ph + off[i]);
        l.hip.rotation.x = w * k + air * (front ? -0.9 : 0.8) + (front ? -0.4 : -1.25) * s;
        l.knee.rotation.x = Math.max(0, Math.cos(ph + off[i])) * k * 1.1 + air * 0.9 + (front ? 0 : 2.2) * s;
        l.ank.rotation.x = -l.knee.rotation.x * 0.45 + (front ? 0 : 0.5 * s);               /* الكاحل بيعوّض عشان الكف يفضل على الأرض */
      });
      const breathe = Math.sin(t * 2.2) * 0.008;
      body.position.y = breathe + Math.abs(Math.sin(ph)) * k * (run ? 0.12 : 0.04) + air * 0.55 - s * L * 0.35;
      body.rotation.x = (run ? Math.sin(ph) * 0.09 : 0) - s * 0.38 - (jump ? Math.cos(Math.PI * jt) * 0.2 : 0);
      neck.rotation.x = Math.sin(ph * 2) * k * 0.08 + s * 0.3;
      head.rotation.y = mov ? 0 : Math.sin(t * 0.7) * 0.3;
      head.rotation.z = mov ? 0 : Math.sin(t * 0.45) * 0.08;
      jaw.rotation.x = run ? 0.22 + Math.sin(ph * 2) * 0.05 : Math.max(0, Math.sin(t * 0.9) - 0.82) * 2.2;
      eyes.forEach(e => { e.scale.y = (t % 3.4) < 0.12 ? 0.1 : 1; });
      ears.forEach((e, i) => { e.rotation.z = e.userData.z + Math.sin(t * 3 + i) * 0.05 + Math.sin(ph) * k * 0.15 * (i ? -1 : 1) + ((t + i * 1.3) % 5 < 0.15 ? 0.25 * (i ? -1 : 1) : 0); });
      tail.forEach((j, i) => { j.rotation.y = Math.sin(t * (a.wag || 3) - i * 0.6) * (a.tail === 'bushy' ? 0.3 : 0.18); j.rotation.x = tx[i] + Math.sin(ph - i) * k * 0.1; });
    }
    root.scale.setScalar(a.size);
    return { root, anim };
  }
  window.HawaCharsExtra = { hero: hawaHero, animal: hawaAnimal };

  const hero = (id, name, suit, pants, emblem, sides, o) => Object.assign({ id: 'h_' + id, name, tag: 'خارق', cat: 'hero', mods: { jacket: suit, shirt: suit, pants, shoes: (o && o.boots) || emblem, belt: emblem, noTie: true, glasses: false, belly: 0, noseSize: 1.1, headScale: 0.95 }, acc: [], hero: Object.assign({ suit, pants, emblem, sides }, o) });
  const ani = (id, name, o) => ({ id: 'a_' + id, name, tag: 'حيوان', cat: 'animal', mods: {}, acc: [], animal: Object.assign({ w: 0.25, h: 0.24, len: 0.42, leg: 0.34, th: 0.075, head: 0.27, neck: 0.1, snout: 0.45, tail: 'up', size: 1.15 }, o) });
  window.HAWA_EXTRA_PRESETS = [
    hero('guard', 'الحارس', '#1d4ed8', '#1e3a8a', '#facc15', 5, { bulk: 1.08, cape: '#b91c1c', accent: '#eab308', boots: '#7f1d1d', gloves: '#facc15' }),
    hero('night', 'ظل الليل', '#1f2430', '#14161c', '#8b93a7', 5, { face: 'cowl', ears: true, mask: '#0b0b10', cape: '#0b0b10', accent: '#2b3140', glow: 0.35, gloves: '#14161c', boots: '#14161c' }),
    hero('flash', 'البرق', '#dc2626', '#991b1b', '#fde047', 4, { bulk: 0.94, face: 'domino', mask: '#b91c1c', accent: '#fde047', boots: '#fde047', gloves: '#991b1b' }),
    hero('titan', 'العملاق', '#15803d', '#3b0764', '#a3e635', 6, { bulk: 1.32, accent: '#4c1d95', gloves: '#14532d', boots: '#4c1d95' }),
    hero('iron', 'الدرع', '#b45309', '#7f1d1d', '#67e8f9', 16, { bulk: 1.14, face: 'helmet', mask: '#b91c1c', accent: '#f59e0b', glow: 0.9, boots: '#f59e0b', gloves: '#b91c1c' }),
    hero('frost', 'الصقيع', '#0891b2', '#164e63', '#e0f2fe', 6, { face: 'domino', mask: '#155e75', ice: '#bae6fd', accent: '#e0f2fe', cape: '#0e7490', boots: '#164e63', gloves: '#e0f2fe' }),
    hero('volt', 'الصاعقة', '#6d28d9', '#2e1065', '#22d3ee', 4, { face: 'domino', mask: '#4c1d95', accent: '#22d3ee', glow: 0.9, boots: '#22d3ee', gloves: '#22d3ee' }),
    hero('sand', 'فارس الصحراء', '#a16207', '#422006', '#fef3c7', 8, { bulk: 1.05, face: 'wrap', mask: '#fef3c7', cape: '#713f12', accent: '#78350f', scarf: '#fef3c7', gloves: '#422006', boots: '#422006' }),
    hero('falcon', 'الصقر', '#1e293b', '#0f172a', '#f59e0b', 5, { face: 'domino', mask: '#f59e0b', wings: '#64748b', accent: '#f59e0b', boots: '#0f172a', gloves: '#f59e0b' }),
    hero('blaze', 'اللهب', '#ea580c', '#7c2d12', '#fde68a', 5, { bulk: 1.06, face: 'domino', mask: '#7c2d12', glow: 1.0, cape: '#9a3412', accent: '#7c2d12', boots: '#431407', gloves: '#fde68a' })
  ].concat([
    ani('dog', 'كلب', { kind: 'dog', color: 0xc98a4b, alt: 0xf3dcc0, ears: 'dog', wag: 11, tail: 'up', size: 1.15 }),
    ani('cat', 'قطة', { kind: 'cat', color: 0xf59e42, alt: 0xfff1dd, ears: 'cat', w: 0.2, h: 0.2, len: 0.36, th: 0.06, snout: 0.25, size: 0.95, stripes: true, spot: 0xc2701c, whiskers: true, eye: 0x4ade80, tail: 'up' }),
    ani('pig', 'خنزير', { kind: 'pig', color: 0xf6a5b5, alt: 0xfbc4cf, ears: 'pig', w: 0.36, h: 0.33, len: 0.48, leg: 0.2, th: 0.09, tail: 'curl', hoof: true }),
    ani('horse', 'حصان', { kind: 'horse', color: 0x8b5a2b, alt: 0x3b2314, ears: 'cat', w: 0.27, h: 0.29, len: 0.55, leg: 0.68, head: 0.22, neck: 0.42, snout: 0.8, mane: true, maneC: 0x2a1a0e, hoof: true, size: 1.05 }),
    ani('cow', 'بقرة', { kind: 'cow', color: 0xf5f5f4, alt: 0xf2b8a8, ears: 'side', horns: true, w: 0.37, h: 0.34, len: 0.58, leg: 0.42, th: 0.095, hoof: true, spots: true, tail: 'tuft', tuft: true, maneC: 0x2b2622 }),
    ani('sheep', 'خروف', { kind: 'sheep', color: 0xf1ede4, alt: 0xd9cbb5, ears: 'side', w: 0.34, h: 0.32, len: 0.44, leg: 0.27, tail: 'puff', hoof: true, wool: true }),
    ani('rabbit', 'أرنب', { kind: 'rabbit', color: 0xd6d3d1, alt: 0xffffff, ears: 'rabbit', w: 0.2, h: 0.2, len: 0.28, leg: 0.2, snout: 0.2, tail: 'puff', size: 0.95, whiskers: true }),
    ani('bear', 'دب', { kind: 'bear', color: 0x7c4a2d, alt: 0xd2a679, ears: 'round', w: 0.37, h: 0.35, len: 0.5, leg: 0.32, th: 0.12, head: 0.31, tail: 'puff' }),
    ani('fox', 'ثعلب', { kind: 'fox', color: 0xe8751a, alt: 0xfff4e6, ears: 'cat', w: 0.2, h: 0.2, len: 0.38, leg: 0.3, th: 0.055, head: 0.24, snout: 0.6, tail: 'bushy', size: 1.1, whiskers: true, eye: 0xd97706 }),
    ani('lion', 'أسد', { kind: 'lion', color: 0xd9a441, alt: 0xf3dcae, ears: 'round', w: 0.3, h: 0.3, len: 0.55, leg: 0.36, th: 0.1, head: 0.26, snout: 0.35, tail: 'up', tuft: true, maneC: 0x7a4a1c, lionMane: true, size: 1.1, whiskers: true, eye: 0xb45309 }),
    ani('donkey', 'حمار', { kind: 'donkey', color: 0x8d8680, alt: 0xe7e3dc, ears: 'long', w: 0.27, h: 0.28, len: 0.5, leg: 0.5, th: 0.07, head: 0.23, neck: 0.3, snout: 0.7, hoof: true, tail: 'tuft', tuft: true, maneC: 0x3a3530, size: 1.05 }),
    ani('camel', 'جمل', { kind: 'camel', color: 0xc8a064, alt: 0xe3c795, ears: 'round', w: 0.26, h: 0.3, len: 0.6, leg: 0.8, th: 0.065, head: 0.2, neck: 0.55, snout: 0.7, humps: 2, tail: 'tuft', tuft: true, maneC: 0x8a6a3a, size: 1.0 }),
    ani('goat', 'ماعز', { kind: 'goat', color: 0xe8e2d6, alt: 0xffffff, ears: 'side', horns: true, beard: true, w: 0.24, h: 0.25, len: 0.42, leg: 0.4, th: 0.06, head: 0.22, snout: 0.55, hoof: true, tail: 'up', size: 1.05 })
  ]);
})();
