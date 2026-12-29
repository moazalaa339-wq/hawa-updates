/* Hawa Engine — قسم التحويل 3D
 * يحوّل GLB / GLTF / FBX (binary) إلى تعريف كائن برمجي (sobj) ينضاف لـ S.sdefs
 * بدون أي مكتبة خارجية.
 */
(function (global) {
  'use strict';

  const MAX_BYTES = Infinity; // مفيش حد لحجم الملف الأصلي
  const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2],
               5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

  /* ---------- مصفوفات 4x4 (column-major) ---------- */
  function mul(a, b) {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }
  function fromTRS(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
    const [x, y, z, w] = q;
    return [
      (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
      2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
      2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
      t[0], t[1], t[2], 1
    ];
  }
  function fromEulerDeg(deg, order) { // order: 'XYZ' افتراضي في FBX
    const [rx, ry, rz] = deg.map(d => d * Math.PI / 180);
    const mx = [1,0,0,0, 0,Math.cos(rx),Math.sin(rx),0, 0,-Math.sin(rx),Math.cos(rx),0, 0,0,0,1];
    const my = [Math.cos(ry),0,-Math.sin(ry),0, 0,1,0,0, Math.sin(ry),0,Math.cos(ry),0, 0,0,0,1];
    const mz = [Math.cos(rz),Math.sin(rz),0,0, -Math.sin(rz),Math.cos(rz),0,0, 0,0,1,0, 0,0,0,1];
    const mats = { X: mx, Y: my, Z: mz };
    const o = order || 'XYZ';
    // XYZ intrinsic => Rz * Ry * Rx
    return mul(mul(mats[o[2]], mats[o[1]]), mats[o[0]]);
  }
  function applyM(m, v) {
    return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
            m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
            m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
  }
  function applyDir(m, v) { // اتجاه (نورمال): من غير الإزاحة + تطبيع
    const x = m[0]*v[0] + m[4]*v[1] + m[8]*v[2];
    const y = m[1]*v[0] + m[5]*v[1] + m[9]*v[2];
    const z = m[2]*v[0] + m[6]*v[1] + m[10]*v[2];
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }
  const IDENT = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];

  /* ---------- GLB / GLTF ---------- */
  function parseGLB(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('ملف GLB غير صالح');
    let off = 12, json = null, bin = null;
    while (off + 8 <= buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      const data = new Uint8Array(buf, off + 8, len);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(data));
      else if (type === 0x004E4942) bin = data;
      off += 8 + len;
    }
    if (!json) throw new Error('GLB بدون JSON');
    const buffers = (json.buffers || []).map((b, i) => (i === 0 && bin) ? bin : null);
    return { json, buffers };
  }

  function b64ToBytes(s) {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  // files: Map(name → ArrayBuffer) للـ .bin الخارجية
  function parseGLTF(text, extFiles) {
    const json = JSON.parse(text);
    const buffers = (json.buffers || []).map(b => {
      if (!b.uri) return null;
      if (b.uri.startsWith('data:')) return b64ToBytes(b.uri.split(',')[1]);
      const key = decodeURIComponent(b.uri).split('/').pop().toLowerCase();
      const f = extFiles && extFiles.get(key);
      return f ? new Uint8Array(f) : null;
    });
    const missing = (json.buffers || []).find((b, i) => buffers[i] === null);
    if (missing) throw new Error('ملف الـ bin الخارجي (' + (missing.uri || '') + ') مش مرفوع — ارفعه مع الـ gltf');
    return { json, buffers };
  }

  function readAccessor(doc, idx) {
    const acc = doc.json.accessors[idx];
    if (acc.sparse || acc.bufferView === undefined) return readSparse(doc, idx);
    const bv = doc.json.bufferViews[acc.bufferView];
    const [, size] = CT[acc.componentType];
    const n = NC[acc.type], stride = bv.byteStride || size * n;
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const bytes = doc.buffers[bv.buffer];
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const out = new Float32Array(acc.count * n);
    const norm = acc.normalized && acc.componentType !== 5126;
    const maxV = acc.componentType === 5121 ? 255 : acc.componentType === 5123 ? 65535 : acc.componentType === 5120 ? 127 : acc.componentType === 5122 ? 32767 : 4294967295;
    for (let i = 0; i < acc.count; i++) for (let k = 0; k < n; k++) {
      const p = base + i * stride + k * size;
      let v;
      switch (acc.componentType) {
        case 5126: v = dv.getFloat32(p, true); break;
        case 5125: v = dv.getUint32(p, true); break;
        case 5123: v = dv.getUint16(p, true); break;
        case 5122: v = dv.getInt16(p, true); break;
        case 5121: v = dv.getUint8(p); break;
        case 5120: v = dv.getInt8(p); break;
      }
      if (norm) v = Math.max(v / maxV, -1);
      out[i * n + k] = v;
    }
    return out;
  }

  function readSparse(doc, idx) {
    const acc = doc.json.accessors[idx], n = NC[acc.type];
    const tmp = doc.json.accessors.length;
    const part = a => { doc.json.accessors[tmp] = a; const r = readAccessor(doc, tmp); doc.json.accessors.length = tmp; return r; };
    const out = acc.bufferView === undefined ? new Float32Array(acc.count * n) : part(Object.assign({}, acc, { sparse: undefined }));
    const sp = acc.sparse;
    if (sp) {
      const ids = part({ bufferView: sp.indices.bufferView, byteOffset: sp.indices.byteOffset, componentType: sp.indices.componentType, type: 'SCALAR', count: sp.count });
      const vals = part({ bufferView: sp.values.bufferView, byteOffset: sp.values.byteOffset, componentType: acc.componentType, normalized: acc.normalized, type: acc.type, count: sp.count });
      for (let i = 0; i < sp.count; i++) out.set(vals.subarray(i * n, i * n + n), ids[i] * n);
    }
    return out;
  }

  /* ---------- الصور (التكستشر) ---------- */
  function bytesToB64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function imageDataURL(doc, imgIdx, extFiles) {
    const img = doc.json.images && doc.json.images[imgIdx];
    if (!img) return null;
    if (img.bufferView !== undefined) {
      const bv = doc.json.bufferViews[img.bufferView];
      const bytes = doc.buffers[bv.buffer];
      if (!bytes) return null;
      const u8 = bytes.subarray((bv.byteOffset || 0), (bv.byteOffset || 0) + bv.byteLength);
      return 'data:' + (img.mimeType || 'image/png') + ';base64,' + bytesToB64(u8);
    }
    if (img.uri) {
      if (img.uri.startsWith('data:')) return img.uri;
      const name = decodeURIComponent(img.uri).split('/').pop().toLowerCase();
      const f = extFiles && extFiles.get(name);
      if (!f) return null;
      const ext = name.split('.').pop();
      const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
      return 'data:' + mime + ';base64,' + bytesToB64(new Uint8Array(f));
    }
    return null;
  }
  /* ألوان glTF خطية (linear) والمحرك بيقراها sRGB — لازم تتحوّل وإلا بتطلع أغمق من الأصل */
  const toSRGB = v => { v = Math.min(1, Math.max(0, +v || 0)); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  const WRAP = { 33071: 1, 33648: 2 }; // غير كده = تكرار (الافتراضي في glTF)
  function textureOf(doc, info, extFiles) {
    const t = info && doc.json.textures && doc.json.textures[info.index];
    if (!t) return null;
    const x = t.extensions || {};
    const src = t.source !== undefined ? t.source : (x.EXT_texture_webp || x.EXT_texture_avif || {}).source;
    if (src === undefined) return null;
    const url = imageDataURL(doc, src, extFiles);
    if (!url) return null;
    const sm = (doc.json.samplers && doc.json.samplers[t.sampler]) || {};
    const tr = (info.extensions && info.extensions.KHR_texture_transform) || null;
    return { url, wrap: [WRAP[sm.wrapS] || 0, WRAP[sm.wrapT] || 0], set: (tr && tr.texCoord !== undefined) ? tr.texCoord : (info.texCoord || 0), tr };
  }
  /* يرجّع مادة الـ primitive: لون + خامة + لمعان + شفافية + إضاءة ذاتية + صور */
  function materialOf(doc, matIdx, extFiles, cache) {
    const key = matIdx === undefined ? -1 : matIdx;
    if (cache.has(key)) return cache.get(key);
    const mat = (matIdx !== undefined && doc.json.materials && doc.json.materials[matIdx]) || {};
    const ext = mat.extensions || {};
    const pbr = mat.pbrMetallicRoughness || {};
    const sg = ext.KHR_materials_pbrSpecularGlossiness;
    const f = (sg ? sg.diffuseFactor : pbr.baseColorFactor) || (matIdx === undefined ? [0.6, 0.6, 0.6, 1] : [1, 1, 1, 1]);
    const base = textureOf(doc, sg ? sg.diffuseTexture : pbr.baseColorTexture, extFiles);
    const es = (ext.KHR_materials_emissive_strength || {}).emissiveStrength || 1;
    const em = textureOf(doc, mat.emissiveTexture, extFiles);
    const nm = textureOf(doc, mat.normalTexture, extFiles);
    const blend = mat.alphaMode === 'BLEND';
    const out = {
      color: f.slice(0, 3).map(toSRGB),
      // من غير خريطة بيئة المعدن الكامل بيطلع أسود — بنحدّه
      metal: sg ? 0 : Math.min(0.35, pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0),
      rough: sg ? 1 - (sg.glossinessFactor !== undefined ? sg.glossinessFactor : 1) : (pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.7),
      tex: base ? base.url : null, wrap: base ? base.wrap : [0, 0], base,
      extra: {}
    };
    const x = out.extra;
    if (mat.doubleSided) x.ds = 1;
    if (blend) { x.tr = 1; x.o = +(f[3] !== undefined ? f[3] : 1).toFixed(3); }
    if (mat.alphaMode === 'MASK') x.at = mat.alphaCutoff !== undefined ? mat.alphaCutoff : 0.5;
    const e = mat.emissiveFactor;
    if (e && (e[0] || e[1] || e[2])) { x.e = e.map(v => +toSRGB(v).toFixed(3)); x.ei = es; if (em) x.em = em.url; }
    if (nm) { x.nm = nm.url; x.ns = (mat.normalTexture.scale !== undefined) ? mat.normalTexture.scale : 1; }
    if (ext.KHR_materials_unlit) x.ul = 1;
    cache.set(key, out);
    return out;
  }
  /* إحداثيات الصورة: المجموعة الصح (TEXCOORD_n) + إزاحة/تكبير KHR_texture_transform */
  function uvsOf(doc, a, base) {
    const acc = a['TEXCOORD_' + ((base && base.set) || 0)];
    const src = acc !== undefined ? acc : a.TEXCOORD_0;
    if (src === undefined) return null;
    const uv = readAccessor(doc, src), tr = base && base.tr;
    if (tr) {
      const o = tr.offset || [0, 0], sc = tr.scale || [1, 1], r = tr.rotation || 0, c = Math.cos(r), sn = Math.sin(r);
      for (let i = 0; i < uv.length; i += 2) {
        const u = uv[i] * sc[0], v = uv[i + 1] * sc[1];
        uv[i] = c * u + sn * v + o[0]; uv[i + 1] = -sn * u + c * v + o[1];
      }
    }
    return uv;
  }
  /* مثلثات عادية / strip / fan → قايمة مثلثات */
  function trianglesOf(doc, prim, cnt) {
    const raw = prim.indices !== undefined
      ? Uint32Array.from(readAccessor(doc, prim.indices))
      : Uint32Array.from({ length: cnt }, (_, i) => i);
    const mode = prim.mode === undefined ? 4 : prim.mode;
    if (mode === 4) return raw;
    const out = [];
    for (let i = 0; i + 2 < raw.length; i++) {
      if (mode === 6) out.push(raw[0], raw[i + 1], raw[i + 2]);
      else if (i % 2) out.push(raw[i + 1], raw[i], raw[i + 2]);
      else out.push(raw[i], raw[i + 1], raw[i + 2]);
    }
    return Uint32Array.from(out);
  }
  const det3 = m => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
  /* النورمال بمصفوفة الـ cofactor (صح مع التكبير غير المتساوي والانعكاس) */
  function normalDir(m, v) {
    const c = [
      m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8],
      m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9],
      m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]];
    const s = det3(m) < 0 ? -1 : 1;
    const x = (c[0] * v[0] + c[1] * v[1] + c[2] * v[2]) * s;
    const y = (c[3] * v[0] + c[4] * v[1] + c[5] * v[2]) * s;
    const z = (c[6] * v[0] + c[7] * v[1] + c[8] * v[2]) * s;
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }
  function checkSupported(json) {
    const used = (json.extensionsRequired || []).filter(e => /draco_mesh_compression|meshopt_compression|texture_basisu/.test(e));
    if (used.length) throw new Error('الملف مضغوط بطريقة مش مدعومة (' + used.join('، ') + ') — صدّره من Blender من غير ضغط Draco / Meshopt / KTX2');
  }

  function extractGLTFMeshes(doc, extFiles) {
    const j = doc.json, meshes = [], matCache = new Map();
    /* مصفوفات كل العقد — لازمة لوضعية العضم */
    const worlds = [];
    const calc = (ni, parent) => {
      const n = j.nodes[ni], l = n.matrix ? n.matrix : fromTRS(n.translation, n.rotation, n.scale);
      worlds[ni] = parent ? mul(parent, l) : l;
      for (const c of n.children || []) calc(c, worlds[ni]);
    };
    const childSet = new Set(j.nodes.flatMap(n => n.children || []));
    j.nodes.forEach((_, i) => { if (!childSet.has(i)) calc(i, null); });
    const instancesOf = node => {
      const inst = node.extensions && node.extensions.EXT_mesh_gpu_instancing;
      if (!inst) return [null];
      const a = inst.attributes || {};
      const T = a.TRANSLATION !== undefined ? readAccessor(doc, a.TRANSLATION) : null;
      const R = a.ROTATION !== undefined ? readAccessor(doc, a.ROTATION) : null;
      const S = a.SCALE !== undefined ? readAccessor(doc, a.SCALE) : null;
      const count = j.accessors[Object.values(a)[0]].count;
      return Array.from({ length: count }, (_, i) => fromTRS(
        T ? T.subarray(i * 3, i * 3 + 3) : undefined, R ? R.subarray(i * 4, i * 4 + 4) : undefined, S ? S.subarray(i * 3, i * 3 + 3) : undefined));
    };
    const walk = (ni, parent) => {
      const node = j.nodes[ni];
      const local = node.matrix ? node.matrix : fromTRS(node.translation, node.rotation, node.scale);
      const world = parent ? mul(parent, local) : local;
      if (node.mesh !== undefined) {
        for (const inst of instancesOf(node)) for (const prim of j.meshes[node.mesh].primitives) try {
          if (prim.mode !== undefined && (prim.mode < 4 || prim.mode > 6)) continue;
          if (prim.extensions && prim.extensions.KHR_draco_mesh_compression && j.accessors[prim.attributes.POSITION].bufferView === undefined)
            throw new Error('الملف مضغوط Draco — صدّره من غير ضغط');
          const a = prim.attributes;
          if (a.POSITION === undefined) continue;
          const pos = readAccessor(doc, a.POSITION);
          const nor = a.NORMAL !== undefined ? readAccessor(doc, a.NORMAL) : null;
          const mi = materialOf(doc, prim.material, extFiles, matCache);
          const uv = uvsOf(doc, a, mi.base);
          const col = a.COLOR_0 !== undefined ? readAccessor(doc, a.COLOR_0) : null;
          const cnt = pos.length / 3;
          const P = new Float32Array(cnt * 3), N = nor ? new Float32Array(cnt * 3) : null;
          let C = null;
          if (col) {
            const step = col.length / cnt;
            C = new Float32Array(cnt * 3);
            for (let i = 0; i < cnt; i++) C.set(col.subarray(i * step, i * step + 3), i * 3);
          }
          const skin = node.skin !== undefined && a.JOINTS_0 !== undefined && a.WEIGHTS_0 !== undefined ? j.skins[node.skin] : null;
          let jm = null, JA = null, WA = null;
          if (skin) {
            const ibm = skin.inverseBindMatrices !== undefined ? readAccessor(doc, skin.inverseBindMatrices) : null;
            jm = skin.joints.map((n, k) => ibm ? mul(worlds[n], ibm.subarray(k * 16, k * 16 + 16)) : worlds[n]);
            JA = readAccessor(doc, a.JOINTS_0); WA = readAccessor(doc, a.WEIGHTS_0);
          }
          const base = inst ? mul(world, inst) : world;
          const matAt = i => {
            if (!skin) return base;
            const m = new Array(16).fill(0);
            let sum = 0;
            for (let k = 0; k < 4; k++) {
              const w = WA[i * 4 + k]; if (!w) continue;
              const src = jm[JA[i * 4 + k]]; sum += w;
              for (let e = 0; e < 16; e++) m[e] += src[e] * w;
            }
            return sum ? m.map(v => v / sum) : base;
          };
          for (let i = 0; i < cnt; i++) {
            const M = matAt(i);
            P.set(applyM(M, [pos[i*3], pos[i*3+1], pos[i*3+2]]), i * 3);
            if (N) N.set(normalDir(M, [nor[i*3], nor[i*3+1], nor[i*3+2]]), i * 3);
          }
          const I = trianglesOf(doc, prim, cnt);
          if (!skin && det3(base) < 0) for (let t = 0; t + 2 < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
          meshes.push({ P, N, U: uv, C, I, color: mi.color, metal: mi.metal, rough: mi.rough, tex: mi.tex, wrap: mi.wrap, extra: mi.extra });
        } catch (e) { console.warn('[glb] جزء اتخطّى', e); }
      }
      for (const c of node.children || []) walk(c, world);
    };
    const scene = j.scenes ? j.scenes[j.scene || 0] : null;
    const roots = scene ? scene.nodes : j.nodes.map((_, i) => i);
    for (const r of roots || []) walk(r, null);
    return meshes;
  }

  /* ---------- أجزاء بأسمائها (للكائن البرمجي المحوّل) ----------
     بيرجع قايمة أجزاء (مش مدمجة): كل جزء باسمه الأصلي + عيلته + هندسته بالإحداثيات العالمية.
     اسم الجزء = أقرب أب باسم "نظيف" (زي amgprojone_door_R_25)، والعيلة = الاسم من غير أرقام التكرار. */
  function extractGLTFParts(doc) {
    const j = doc.json, out = [], matCache = new Map(), parentOf = new Map();
    (j.nodes || []).forEach((n, i) => (n.children || []).forEach(c => parentOf.set(c, i)));
    const isPartName = (nm) => {
      if (!nm || !/_\d+$/.test(nm)) return false;
      if (/^Object_\d+$/i.test(nm)) return false;            // Object_N wrappers مش أجزاء
      const tok = nm.split('_')[0];
      return nm.split(tok).length === 2;                     // اسم واحد (مش متكرر زي sub-mesh)
    };
    const partOf = (ni) => {
      let c = ni;
      while (c !== undefined) {
        const nm = (j.nodes[c] && j.nodes[c].name) || '';
        if (isPartName(nm)) return nm;
        c = parentOf.get(c);
      }
      return '(unnamed)';
    };
    const walk = (ni, parent) => {
      const node = j.nodes[ni];
      const local = node.matrix ? node.matrix : fromTRS(node.translation, node.rotation, node.scale);
      const world = parent ? mul(parent, local) : local;
      if (node.mesh !== undefined) {
        const part = partOf(ni);
        for (const prim of j.meshes[node.mesh].primitives) {
          if (prim.mode !== undefined && prim.mode !== 4) continue;
          const a = prim.attributes;
          if (a.POSITION === undefined) continue;
          const pos = readAccessor(doc, a.POSITION);
          const nor = a.NORMAL !== undefined ? readAccessor(doc, a.NORMAL) : null;
          const cnt = pos.length / 3;
          const P = new Float32Array(cnt * 3), N = nor ? new Float32Array(cnt * 3) : null;
          for (let i = 0; i < cnt; i++) {
            P.set(applyM(world, [pos[i*3], pos[i*3+1], pos[i*3+2]]), i * 3);
            if (N) N.set(applyDir(world, [nor[i*3], nor[i*3+1], nor[i*3+2]]), i * 3);
          }
          const I = prim.indices !== undefined
            ? Uint32Array.from(readAccessor(doc, prim.indices))
            : Uint32Array.from({ length: cnt }, (_, i) => i);
          const mi = materialOf(doc, prim.material, new Map(), matCache);
          out.push({
            part, family: part.replace(/(_\d+){1,2}$/, ''),
            P, N, I, color: mi.color, metal: mi.metal, rough: mi.rough,
            tris: (I.length / 3) | 0
          });
        }
      }
      for (const c of node.children || []) walk(c, world);
    };
    const scene = j.scenes ? j.scenes[j.scene || 0] : null;
    const roots = scene ? scene.nodes : j.nodes.map((_, i) => i);
    for (const r of roots || []) walk(r, null);
    return out;
  }
  /* GLB → قايمة أجزاء بأسمائها. بيشتغل مع ArrayBuffer */
  function loadNamedParts(buf) {
    return extractGLTFParts(parseGLB(buf));
  }
  /* FBX (binary) → نفس شكل الأجزاء بالظبط (async لأن فك الضغط async) */
  async function loadNamedPartsFBX(buf) {
    const tree = await parseFBX(buf);
    return extractFBXMeshes(tree).map(m => {
      const part = m.part || '(unnamed)';
      return { part, family: part.replace(/(_\d+){1,2}$/, ''), P: m.P, N: m.N, I: m.I,
               color: m.color, metal: 0, rough: 0.7, tris: (m.I.length / 3) | 0 };
    });
  }

  /* ---------- FBX (binary) ---------- */
  const FBX_MAGIC = 'Kaydara FBX Binary  ';
  async function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('المتصفح ما بيدعمش فك الضغط');
    const ds = new DecompressionStream('deflate');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function parseFBX(buf) {
    const u8 = new Uint8Array(buf);
    const magic = new TextDecoder().decode(u8.subarray(0, 20));
    if (magic !== FBX_MAGIC) throw new Error('FBX من النوع ASCII — حوّله لـ Binary من برنامجك (Blender: Binary) أو صدّره كـ GLB');
    const dv = new DataView(buf);
    const version = dv.getUint32(23, true);
    const wide = version >= 7500;
    const hdr = wide ? 25 : 13;
    const rd = wide ? (o => Number(dv.getBigUint64(o, true))) : (o => dv.getUint32(o, true));
    const dec = new TextDecoder();

    async function readProp(p) {
      const t = String.fromCharCode(u8[p]); p++;
      const scalar = { Y: [2, 'i16'], C: [1, 'u8'], I: [4, 'i32'], F: [4, 'f32'], D: [8, 'f64'], L: [8, 'i64'] };
      if (scalar[t]) {
        const [sz, k] = scalar[t];
        let v;
        if (k === 'i16') v = dv.getInt16(p, true);
        else if (k === 'u8') v = u8[p];
        else if (k === 'i32') v = dv.getInt32(p, true);
        else if (k === 'f32') v = dv.getFloat32(p, true);
        else if (k === 'f64') v = dv.getFloat64(p, true);
        else v = Number(dv.getBigInt64(p, true));
        return { v, next: p + sz };
      }
      if (t === 'S' || t === 'R') {
        const len = dv.getUint32(p, true); p += 4;
        const s = t === 'S' ? dec.decode(u8.subarray(p, p + len)) : u8.slice(p, p + len);
        return { v: s, next: p + len };
      }
      const lt = t.toLowerCase();
      if ('fdli'.includes(lt) || t === 'b') {
        const count = dv.getUint32(p, true), enc = dv.getUint32(p + 4, true), clen = dv.getUint32(p + 8, true);
        p += 12;
        const esz = { f: 4, d: 8, l: 8, i: 4, b: 1 }[lt];
        const raw = enc === 1 ? await inflate(u8.subarray(p, p + clen)) : u8.subarray(p, p + count * esz);
        const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
        let arr;
        if (lt === 'f') arr = new Float32Array(ab);
        else if (lt === 'd') arr = new Float64Array(ab);
        else if (lt === 'i') arr = new Int32Array(ab);
        else if (lt === 'l') arr = Float64Array.from(new BigInt64Array(ab), x => Number(x));
        else arr = new Uint8Array(ab);
        return { v: arr, next: p + clen };
      }
      throw new Error('نوع property غير معروف: ' + t);
    }

    return await fbxTree(u8, dv, wide, hdr, rd, readProp);
  }

  // نسخة مختصرة وصحيحة لقراءة شجرة FBX
  async function fbxTree(u8, dv, wide, hdr, rd, readProp) {
    const dec = new TextDecoder();
    async function level(p, end) {
      const out = [];
      while (p < end) {
        const endOff = rd(p);
        if (endOff === 0) { p += hdr; break; }
        const numProps = rd(p + (wide ? 8 : 4));
        const propLen = rd(p + (wide ? 16 : 8));
        const nameLen = u8[p + (wide ? 24 : 12)];
        const name = dec.decode(u8.subarray(p + (wide ? 25 : 13), p + (wide ? 25 : 13) + nameLen));
        let q = p + (wide ? 25 : 13) + nameLen;
        const props = [];
        for (let i = 0; i < numProps; i++) { const r = await readProp(q); props.push(r.v); q = r.next; }
        const children = endOff > q ? await level(q, endOff) : [];
        out.push({ name, props, children });
        p = endOff;
      }
      return out;
    }
    return await level(27, u8.length);
  }

  const child = (n, name) => (n.children || []).find(c => c.name === name);
  const kids = (n, name) => (n.children || []).filter(c => c.name === name);
  function prop70(node, key) {
    const p70 = child(node, 'Properties70'); if (!p70) return null;
    const p = p70.children.find(c => c.props[0] === key); return p ? p : null;
  }
  function vec(node, key, def) {
    const p = prop70(node, key);
    return p ? [p.props[4], p.props[5], p.props[6]].map(Number) : def;
  }

  function extractFBXMeshes(tree) {
    const objRoot = tree.find(n => n.name === 'Objects');
    const conns = tree.find(n => n.name === 'Connections');
    if (!objRoot) throw new Error('FBX بدون Objects');
    const byId = new Map(), parents = new Map(), children = new Map();
    for (const o of objRoot.children) if (o.props.length) byId.set(o.props[0], o);
    if (conns) for (const c of conns.children) {
      if (c.name !== 'C' || c.props[0] !== 'OO') continue;
      const [, childId, parentId] = c.props;
      if (!parents.has(childId)) parents.set(childId, []);
      parents.get(childId).push(parentId);
      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(childId);
    }
    // مصفوفة العالم للموديل
    const worldCache = new Map();
    function localOf(m) {
      const t = vec(m, 'Lcl Translation', [0, 0, 0]);
      const r = vec(m, 'Lcl Rotation', [0, 0, 0]);
      const s = vec(m, 'Lcl Scaling', [1, 1, 1]);
      const ro = prop70(m, 'RotationOrder');
      const order = ['XYZ','XZY','YZX','YXZ','ZXY','ZYX'][ro ? ro.props[4] : 0] || 'XYZ';
      const R = fromEulerDeg(r, order);
      const T = [1,0,0,0, 0,1,0,0, 0,0,1,0, t[0], t[1], t[2], 1];
      const S = [s[0],0,0,0, 0,s[1],0,0, 0,0,s[2],0, 0,0,0,1];
      return mul(T, mul(R, S));
    }
    function worldOf(id, depth = 0) {
      if (worldCache.has(id)) return worldCache.get(id);
      const m = byId.get(id);
      const local = m && m.name === 'Model' ? localOf(m) : IDENT;
      const pid = (parents.get(id) || []).find(pp => byId.has(pp) && byId.get(pp).name === 'Model');
      const w = (pid !== undefined && depth < 64) ? mul(worldOf(pid, depth + 1), local) : local;
      worldCache.set(id, w);
      return w;
    }
    const meshes = [];
    for (const g of objRoot.children) {
      if (g.name !== 'Geometry' || g.props[2] !== 'Mesh') continue;
      const verts = child(g, 'Vertices')?.props[0];
      const pvi = child(g, 'PolygonVertexIndex')?.props[0];
      if (!verts || !pvi) continue;
      // الموديل الأب
      const modelId = (parents.get(g.props[0]) || []).find(id => byId.has(id) && byId.get(id).name === 'Model');
      const W = modelId !== undefined ? worldOf(modelId) : IDENT;
      // تفكيك polygons إلى triangles (fan) مع مراعاة النهاية السالبة
      const cornerIdx = [];
      let poly = [];
      for (let k = 0; k < pvi.length; k++) {
        let v = pvi[k];
        const last = v < 0;
        if (last) v = ~v;
        poly.push({ v, k });
        if (last) {
          for (let t = 1; t < poly.length - 1; t++) cornerIdx.push(poly[0], poly[t], poly[t + 1]);
          poly = [];
        }
      }
      // طبقات normal و UV
      const ln = child(g, 'LayerElementNormal');
      const lu = child(g, 'LayerElementUV');
      const getLayer = (layer, valueName, indexName) => {
        if (!layer) return null;
        const vals = child(layer, valueName)?.props[0] || null;
        const idxArr = child(layer, indexName)?.props[0] || null;
        const map = child(layer, 'MappingInformationType')?.props[0];
        const ref = child(layer, 'ReferenceInformationType')?.props[0];
        return { vals, idxArr, map, ref };
      };
      const NL = getLayer(ln, 'Normals', 'NormalsIndex');
      const UL = getLayer(lu, 'UV', 'UVIndex');
      const pick = (L, corner, vIdx) => {
        if (!L || !L.vals) return null;
        let i = L.map === 'ByPolygonVertex' ? corner.k : vIdx;
        if (L.ref !== 'Direct' && L.idxArr) i = L.idxArr[i];
        return i;
      };
      const n = cornerIdx.length;
      const P = new Float32Array(n * 3), N = NL && NL.vals ? new Float32Array(n * 3) : null;
      const U = UL && UL.vals ? new Float32Array(n * 2) : null;
      const I = new Uint32Array(n);
      for (let c = 0; c < n; c++) {
        const corner = cornerIdx[c];
        const v = corner.v;
        const q = applyM(W, [verts[v*3], verts[v*3+1], verts[v*3+2]]);
        P.set(q, c * 3);
        if (N) {
          const ni = pick(NL, corner, v);
          const nv = applyDir(W, [NL.vals[ni*3], NL.vals[ni*3+1], NL.vals[ni*3+2]]);
          N.set(nv, c * 3);
        }
        if (U) {
          const ui = pick(UL, corner, v);
          U[c*2] = UL.vals[ui*2]; U[c*2+1] = UL.vals[ui*2+1];
        }
        I[c] = c;
      }
      // اسم الجزء = اسم الـ Model الأب (زي ما هو في الملف)
      const mdlObj = modelId !== undefined ? byId.get(modelId) : null;
      const partName = mdlObj ? String(mdlObj.props[1] || '').split('\u0000')[0] : '(unnamed)';
      // لون من أول Material مربوط بالموديل
      let color = [0.8, 0.8, 0.8];
      const matId = (children.get(modelId) || []).find(id => byId.has(id) && byId.get(id).name === 'Material');
      if (matId !== undefined) {
        const mo = byId.get(matId);
        const dc = mo && (prop70(mo, 'DiffuseColor') || prop70(mo, 'Diffuse'));
        if (dc) color = [dc.props[4], dc.props[5], dc.props[6]].map(Number);
      }
      if (n) meshes.push({ P, N, U, I, color, part: partName });
    }
    return meshes;
  }

  /* ---------- ميزانية المحرك ----------
   مفيش حد لحجم الملف الأصلي اللي بترفعه. بس الكائن البرمجي لازم يفضل خفيف عشان المحرك يستوعبه،
   فالمحوّل بيبسّط الموديل تلقائياً لحد الميزانية دي (بتقلل المثلثات وتصغّر النقط والتكستشر). */
  const STATIC_MAX_TRIS = 1000000, STATIC_TEX = 2048; // سقف أمان للكائن الثابت
  const TEX_MAX = 4096;         // الصورة لو أبعادها ≤ 4096 بتتنقل زي ما هي (من غير إعادة ترميز)
  const TEX_SIDE = TEX_MAX;

  /* ---------- تجميع الأجزاء بنفس الخامة (عدد أجزاء أقل = كود أخف) ---------- */
  function mergeByMaterial(meshes) {
    const texIds = new Map();
    const idOf = v => { if (typeof v !== 'string') return v; if (!texIds.has(v)) texIds.set(v, texIds.size); return texIds.get(v); };
    const groups = new Map();
    for (const m of meshes) {
      let tid = -1;
      if (m.tex) { if (!texIds.has(m.tex)) texIds.set(m.tex, texIds.size); tid = texIds.get(m.tex); }
      const key = m.color.map(v => (+v).toFixed(3)).join(',') + '|' + tid + '|' +
                  (+(m.metal || 0)).toFixed(3) + '|' + (+(m.rough ?? 0.7)).toFixed(3) + '|' +
                  (m.wrap || '') + '|' + JSON.stringify(m.extra || {}, (k, v) => (k === 'em' || k === 'nm') ? idOf(v) : v) + '|' + (m.C ? 1 : 0);
      let g = groups.get(key);
      if (!g) {
        g = { color: m.color.slice(), tex: m.tex || null, metal: m.metal || 0, rough: m.rough ?? 0.7, wrap: m.wrap, extra: m.extra, parts: [] };
        groups.set(key, g);
      }
      g.parts.push(m);
    }
    const out = [];
    for (const g of groups.values()) {
      const nv = g.parts.reduce((s, m) => s + m.P.length / 3, 0);
      const ni = g.parts.reduce((s, m) => s + m.I.length, 0);
      const P = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
      const hasN = g.parts.every(m => m.N && m.N.length);
      const N = hasN ? new Float32Array(nv * 3) : null;
      const C = g.parts[0].C ? new Float32Array(nv * 3) : null;
      let vo = 0, io = 0;
      for (const m of g.parts) {
        const cnt = m.P.length / 3;
        P.set(m.P, vo * 3);
        if (m.U && m.U.length >= cnt * 2) U.set(m.U.subarray(0, cnt * 2), vo * 2);
        if (N) N.set(m.N.subarray(0, cnt * 3), vo * 3);
        if (C) C.set(m.C, vo * 3);
        for (let j = 0; j < m.I.length; j++) I[io + j] = m.I[j] + vo;
        vo += cnt; io += m.I.length;
      }
      out.push({ P, N, U, C, I, color: g.color, tex: g.tex, metal: g.metal, rough: g.rough, wrap: g.wrap, extra: g.extra });
    }
    return out;
  }

  /* ---------- تبسيط بتجميع النقط (Vertex clustering) ----------
   كل النقط اللي جوه خلية حجمها cell بتتدمج في نقطة واحدة (متوسطها).
   بنلاقي حجم الخلية اللي بيدّي عدد المثلثات قريب من الميزانية. */
  function triCountOf(meshes) { return meshes.reduce((s, m) => s + m.I.length / 3, 0); }

  function clusterMesh(m, cell, bmin, keep) {
    const P = m.P, n = P.length / 3;
    const keyOf = new Map();
    const remap = new Int32Array(n);
    const sx = [], sy = [], sz = [], su = [], sv = [], sn = [], cnt = [];
    const hasN = !!m.N, hasU = !!(m.U && m.U.length >= n * 2);
    for (let v = 0; v < n; v++) {
      const ix = Math.floor((P[v * 3] - bmin[0]) / cell);
      const iy = Math.floor((P[v * 3 + 1] - bmin[1]) / cell);
      const iz = Math.floor((P[v * 3 + 2] - bmin[2]) / cell);
      let key = ix + ',' + iy + ',' + iz;
      /* تبسيط ذكي: ما ندمجش وشّين في اتجاهين مختلفين (حواف وأسطح رفيعة) ولا أجزاء بعيدة في الخامة */
      if (keep && hasN) {
        const x = m.N[v * 3], y = m.N[v * 3 + 1], z = m.N[v * 3 + 2];
        const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
        key += ax >= ay && ax >= az ? (x > 0 ? 'a' : 'b') : ay >= az ? (y > 0 ? 'c' : 'd') : (z > 0 ? 'e' : 'f');
      }
      if (keep && hasU && m.tex) key += ':' + Math.floor(m.U[v * 2] * 8) + ':' + Math.floor(m.U[v * 2 + 1] * 8);
      let id = keyOf.get(key);
      if (id === undefined) {
        id = cnt.length; keyOf.set(key, id);
        sx.push(0); sy.push(0); sz.push(0); su.push(0); sv.push(0); sn.push([0, 0, 0]); cnt.push(0);
      }
      remap[v] = id;
      sx[id] += P[v * 3]; sy[id] += P[v * 3 + 1]; sz[id] += P[v * 3 + 2];
      if (hasU) { su[id] += m.U[v * 2]; sv[id] += m.U[v * 2 + 1]; }
      if (hasN) { sn[id][0] += m.N[v * 3]; sn[id][1] += m.N[v * 3 + 1]; sn[id][2] += m.N[v * 3 + 2]; }
      cnt[id]++;
    }
    const nc = cnt.length;
    const outP = new Float32Array(nc * 3), outU = hasU ? new Float32Array(nc * 2) : null;
    const outN = hasN ? new Float32Array(nc * 3) : null;
    for (let id = 0; id < nc; id++) {
      const c = cnt[id];
      outP[id * 3] = sx[id] / c; outP[id * 3 + 1] = sy[id] / c; outP[id * 3 + 2] = sz[id] / c;
      if (outU) { outU[id * 2] = su[id] / c; outU[id * 2 + 1] = sv[id] / c; }
      if (outN) {
        const a = sn[id], l = Math.hypot(a[0], a[1], a[2]) || 1;
        outN[id * 3] = a[0] / l; outN[id * 3 + 1] = a[1] / l; outN[id * 3 + 2] = a[2] / l;
      }
    }
    const tris = [];
    const I = m.I;
    for (let t = 0; t < I.length; t += 3) {
      const a = remap[I[t]], b = remap[I[t + 1]], c = remap[I[t + 2]];
      if (a !== b && b !== c && a !== c) tris.push(a, b, c);
    }
    return { P: outP, N: outN, U: outU, I: Uint32Array.from(tris), color: m.color, tex: m.tex, metal: m.metal, rough: m.rough };
  }

  function simplifyToBudget(meshes, target, keep = true) {
    if (triCountOf(meshes) <= target) return meshes;
    const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
    for (const m of meshes) for (let i = 0; i < m.P.length; i += 3)
      for (let k = 0; k < 3; k++) { const v = m.P[i + k]; if (v < bmin[k]) bmin[k] = v; if (v > bmax[k]) bmax[k] = v; }
    const diag = Math.hypot(bmax[0] - bmin[0], bmax[1] - bmin[1], bmax[2] - bmin[2]) || 1;
    let lo = diag / 20000, hi = diag * 2, best = null;
    // بحث ثنائي (هندسي) عن أصغر تبسيط ما يتعداش الميزانية
    for (let it = 0; it < 20; it++) {
      const mid = Math.sqrt(lo * hi);
      const res = meshes.map(m => clusterMesh(m, mid, bmin, keep)).filter(m => m.I.length >= 3);
      const t = triCountOf(res);
      if (t > target) lo = mid; else { hi = mid; best = res; }
    }
    return best || (keep ? simplifyToBudget(meshes, target, false) : meshes.map(m => clusterMesh(m, hi, bmin)).filter(m => m.I.length >= 3));
  }

  /* ---------- تصغير التكستشر (بيقلل حجم الكود جداً) ---------- */
  function shrinkTexture(src) {
    return new Promise(resolve => {
      try {
        if (typeof Image === 'undefined' || typeof document === 'undefined') return resolve(null);
        const img = new Image();
        img.onload = () => {
          if ((img.width || 0) <= TEX_MAX && (img.height || 0) <= TEX_MAX) return resolve(src);
          try {
            const s = Math.min(1, TEX_SIDE / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round((img.width || 1) * s)), h = Math.max(1, Math.round((img.height || 1) * s));
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(c.toDataURL('image/webp', 0.92));
          } catch (e) { resolve(null); }
        };
        img.onerror = () => resolve(null);
        img.src = src;
      } catch (e) { resolve(null); }
    });
  }

  /* تصغير الصورة لمقاس محدد + متوسط لونها */
  function fitTexture(src, side) {
    return new Promise(resolve => {
      if (typeof Image === 'undefined' || typeof document === 'undefined') return resolve(null);
      const img = new Image();
      img.onload = () => {
        try {
          const s = Math.min(1, (side || 16) / Math.max(img.width, img.height, 1));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
          const d = g.getImageData(0, 0, c.width, c.height).data, avg = [0, 0, 0];
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 8) { avg[0] += d[i]; avg[1] += d[i + 1]; avg[2] += d[i + 2]; n++; }
          resolve({ url: side ? c.toDataURL('image/webp', 0.9) : null, avg: avg.map(v => v / (n || 1) / 255) });
        } catch (e) { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /* ---------- التبسيط الذكي (meshoptimizer: Quadric Error Metrics) ----------
     بيشيل المثلثات اللي مش فارقة في الشكل، وبيحافظ على الحواف والنورمال والـ UV وألوان النقط. */
  async function simplifier() {
    const S = global.MeshoptSimplifier;
    if (!S || !S.supported) return null;
    await S.ready; S.useExperimentalFeatures = true;
    return S;
  }
  /* دمج النقط المتطابقة — من غيره المبسّط بيشوف كل مثلث لوحده والموديل يتقطّع */
  function indexMesh(m) {
    const n = m.P.length / 3, map = new Map(), remap = new Uint32Array(n), from = [];
    const r = v => Math.round(v * 1e5);
    for (let v = 0; v < n; v++) {
      let key = r(m.P[v*3]) + ',' + r(m.P[v*3+1]) + ',' + r(m.P[v*3+2]);
      if (m.N) key += '|' + Math.round(m.N[v*3]*500) + ',' + Math.round(m.N[v*3+1]*500) + ',' + Math.round(m.N[v*3+2]*500);
      if (m.U && m.tex) key += '|' + r(m.U[v*2]) + ',' + r(m.U[v*2+1]);
      if (m.C) key += '|' + r(m.C[v*3]) + ',' + r(m.C[v*3+1]) + ',' + r(m.C[v*3+2]);
      let id = map.get(key);
      if (id === undefined) { id = from.length; map.set(key, id); from.push(v); }
      remap[v] = id;
    }
    const pick = (A, k) => {
      if (!A || A.length < n * k) return null;
      const o = new Float32Array(from.length * k);
      for (let i = 0; i < from.length; i++) for (let j = 0; j < k; j++) o[i*k+j] = A[from[i]*k+j];
      return o;
    };
    return Object.assign({}, m, { P: pick(m.P, 3), N: pick(m.N, 3), U: pick(m.U, 2), C: pick(m.C, 3), I: Uint32Array.from(m.I, i => remap[i]) });
  }
  function subset(m, I) { // يسيب النقط المستخدمة بس
    const map = new Int32Array(m.P.length / 3).fill(-1), from = [];
    const J = new Uint32Array(I.length);
    for (let i = 0; i < I.length; i++) { const v = I[i]; if (map[v] < 0) { map[v] = from.length; from.push(v); } J[i] = map[v]; }
    const pick = (A, k) => {
      if (!A) return null;
      const o = new Float32Array(from.length * k);
      for (let i = 0; i < from.length; i++) for (let j = 0; j < k; j++) o[i*k+j] = A[from[i]*k+j];
      return o;
    };
    return Object.assign({}, m, { P: pick(m.P, 3), N: pick(m.N, 3), U: pick(m.U, 2), C: pick(m.C, 3), I: J });
  }
  async function smartSimplify(meshes, target, progress) {
    const total = triCountOf(meshes);
    if (total <= target) return meshes.map(m => Object.assign({}, m, { P: m.P.slice() }));
    const S = await simplifier();
    if (!S) return simplifyToBudget(meshes, target).map(m => Object.assign({ wrap: [0, 0], extra: {} }, m));
    const out = [];
    for (let k = 0; k < meshes.length; k++) {
      const m = indexMesh(meshes[k]), tris = m.I.length / 3;
      const want = Math.min(tris, Math.max(64, Math.floor(tris * target / total))) * 3;
      const nv = m.P.length / 3, A = new Float32Array(nv * 8);
      for (let v = 0; v < nv; v++) for (let j = 0; j < 3; j++) {
        if (m.N) A[v*8+j] = m.N[v*3+j];
        if (m.C) A[v*8+3+j] = m.C[v*3+j];
        if (j < 2 && m.U && m.tex) A[v*8+6+j] = m.U[v*2+j];
      }
      let I = S.simplifyWithAttributes(m.I, m.P, 3, A, 8, [0.5,0.5,0.5,0.5,0.5,0.5,1,1], null, want, 0.02)[0];
      // موديل مقطّع جداً: نسمح بخطأ أكبر ونشيل الفتافيت
      if (I.length > want * 1.3) I = S.simplify(m.I, m.P, 3, want, 0.08, ['Prune'])[0];
      if (I.length >= 3) out.push(subset(m, I));
      if (progress) await progress(k / meshes.length);
    }
    return out;
  }

  /* صورة أكبر من side بتتصغّر (بنحافظ على الشفافية) */
  function limitTexture(src, side) {
    return new Promise(resolve => {
      if (src && typeof document === 'undefined' && typeof OffscreenCanvas !== 'undefined') {
        fetch(src).then(r => r.blob()).then(createImageBitmap).then(img => {
          const s = Math.min(1, side / Math.max(img.width, img.height, 1));
          if (s >= 1) return resolve(src);
          const cv = new OffscreenCanvas(Math.round(img.width * s) || 1, Math.round(img.height * s) || 1);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          return cv.convertToBlob({ type: 'image/webp', quality: 0.9 }).then(b => resolve(new FileReaderSync().readAsDataURL(b)));
        }).catch(() => resolve(src));
        return;
      }
      if (!src || typeof Image === 'undefined' || typeof document === 'undefined') return resolve(src);
      const img = new Image();
      img.onload = () => {
        try {
          const s = side / Math.max(img.width, img.height, 1);
          if (s >= 1 && src.length < side * side) return resolve(src);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * Math.min(1, s))); c.height = Math.max(1, Math.round(img.height * Math.min(1, s)));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const url = c.toDataURL('image/webp', 0.9);
          c.width = c.height = 1; // تحرير الذاكرة فوراً
          resolve(url.length < src.length ? url : src);
        } catch (e) { resolve(src); }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    });
  }

  /* الكائن القابل للتعديل: أعلى جودة تدخل في 6000 سطر وحجم المحرر يستحمله */
  const EDIT_CHARS = 3200000;
  async function buildWithin(name, merged, maxLines, step) {
    let target = 250000, side = 2048, noMaps = false, noNormal = false;
    for (let attempt = 0; attempt < 12; attempt++) {
      await step(35 + attempt * 5, attempt ? 'بنظبط الجودة على حجم المحرك…' : 'تبسيط ذكي مع الحفاظ على الشكل…');
      const parts = await smartSimplify(merged, target);
      const texList = [], seen = new Map();
      let texChars = 0;
      for (const m of parts) {
        m.texIndex = -1;
        const x = m.extra = Object.assign({}, m.extra);
        // خريطة النورمال بتدي تفاصيل الأصلي — بتتشال بس لو المساحة ماكفتش
        if (x.nm) { if (noNormal) delete x.nm; else { x.nm = await limitTexture(x.nm, side >> 1); texChars += x.nm.length; } }
        if (x.em) { if (noMaps) delete x.em; else { x.em = await limitTexture(x.em, side >> 1); texChars += x.em.length; } }
        if (!m.tex) continue;
        if (!seen.has(m.tex)) {
          const f = await fitTexture(m.tex, side);
          if (f && f.url) { texList.push(f.url); texChars += f.url.length; }
          seen.set(m.tex, { i: f && f.url ? texList.length - 1 : -1, avg: f && f.avg });
        }
        const t = seen.get(m.tex);
        m.texIndex = t.i;
        if (t.i < 0 && t.avg) m.color = m.color.map((v, k) => v * t.avg[k]);
      }
      const size = centerMeshes(parts);
      const code = buildSobjCode(name, parts, texList, 2000);
      const lines = code.split('\n').length;
      if (lines <= maxLines && code.length <= EDIT_CHARS) return { parts, size, code, lines };
      // الصور هي التقيلة؟ صغّرها الأول. غير كده قلّل المثلثات بنفس نسبة الزيادة
      if (texChars > EDIT_CHARS * 0.4 && side > 512) side = Math.floor(side * 0.7);
      else if (!noNormal && texChars > EDIT_CHARS * 0.35) noNormal = true;
      else {
        target = Math.floor(Math.min(target, triCountOf(parts)) * Math.max(0.35, Math.min(0.85, (EDIT_CHARS - texChars) / Math.max(1, code.length - texChars))));
        if (attempt > 5) { side = Math.max(128, Math.floor(side * 0.6)); noMaps = noNormal = true; }
      }
    }
    throw new Error('الموديل معقد جداً — قلّل عدد أجزائه أو خاماته وارفعه تاني');
  }

  /* ---------- توسيط الموديل ----------
   X و Z حوالين نقطة الكائن، و Y أسفل الموديل عند 0 (يقف على الأرض). */
  function centerMeshes(meshes) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const m of meshes) for (let i = 0; i < m.P.length; i += 3)
      for (let k = 0; k < 3; k++) { const v = m.P[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    if (!isFinite(mn[0])) return [1, 1, 1];
    const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
    for (const m of meshes) for (let i = 0; i < m.P.length; i += 3)
      for (let k = 0; k < 3; k++) m.P[i + k] -= c[k];
    return [0, 1, 2].map(k => +(mx[k] - mn[k]).toFixed(4));
  }

  /* ---------- ترميز ثنائي مضغوط ----------
   النقط: Uint16 داخل صندوق الموديل · الـ UV: Uint16 داخل صندوقه · النورمال: Int8 · الفهارس: Uint16/Uint32 */
  function b64Of(typed) {
    const u = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // سلسلة JS مقسّمة على سطور (كل سطر ≤ 8000 حرف) عشان المحرر يفضل مقروء
  function jsStr(s, chunk) {
    if (!s) return '""';
    if (!chunk) return JSON.stringify(s); // سلسلة واحدة: أخف بكتير على المحرك من ملايين القطع
    const out = [];
    for (let i = 0; i < s.length; i += chunk) out.push(JSON.stringify(s.slice(i, i + chunk)));
    return out.length > 1 ? '[\n' + out.join(',\n') + '\n].join("")' : out[0];
  }
  /* ترميز النورمال: octahedral — كل نورمال بـ 2 × Int16 (4 بايت) بدقة أعلى بكتير من Int8 اللي كان بـ 3 بايت */
  const OCT_S = 32767;
  function octSgn(v) { return v >= 0 ? 1 : -1; }
  function octEncode(x, y, z) {
    const L = (Math.abs(x) + Math.abs(y) + Math.abs(z)) || 1;
    let ox = x / L, oy = y / L;
    if (z / L < 0) {
      const fx = (1 - Math.abs(oy)) * octSgn(ox);
      const fy = (1 - Math.abs(ox)) * octSgn(oy);
      ox = fx; oy = fy;
    }
    return [ox, oy];
  }
  function octDecode(ox, oy) {
    let x = ox, y = oy, z = 1 - Math.abs(x) - Math.abs(y), s = 1;
    if (z < 0) {
      const tx = (1 - Math.abs(y)) * octSgn(x);
      const ty = (1 - Math.abs(x)) * octSgn(y);
      x = tx; y = ty; s = -1;
    }
    z = s * (1 - Math.abs(x) - Math.abs(y));
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
  }

  /* دمج النقط المكررة بالظبط (نفس الموقع المتكمّم + نفس النورمال + نفس الـ UV).
     ده ضغط من غير أي فقد في الشكل: المثلثات زي ما هي، بس النقط المكررة بتتشال.
     (الـ FBX غالباً بيكرر النقط لكل مثلث، فالفايدة هنا بتبقى كبيرة). */
  function weldVerts(pq, uq, nq, I, cq) {
    const n = pq.length / 3, map = new Map(), remap = new Int32Array(n);
    const P = [], U = uq ? [] : null, N = nq ? [] : null, C = cq ? [] : null;
    let nv = 0;
    for (let v = 0; v < n; v++) {
      let key = pq[v * 3] + ',' + pq[v * 3 + 1] + ',' + pq[v * 3 + 2];
      if (uq) key += '|' + uq[v * 2] + ',' + uq[v * 2 + 1];
      if (nq) key += '|' + nq[v * 2] + ',' + nq[v * 2 + 1];
      if (cq) key += '|' + cq[v * 3] + ',' + cq[v * 3 + 1] + ',' + cq[v * 3 + 2];
      let id = map.get(key);
      if (id === undefined) {
        id = nv++; map.set(key, id);
        P.push(pq[v * 3], pq[v * 3 + 1], pq[v * 3 + 2]);
        if (uq) U.push(uq[v * 2], uq[v * 2 + 1]);
        if (nq) N.push(nq[v * 2], nq[v * 2 + 1]);
        if (cq) C.push(cq[v * 3], cq[v * 3 + 1], cq[v * 3 + 2]);
      }
      remap[v] = id;
    }
    const outI = new Uint32Array(I.length);
    for (let i = 0; i < I.length; i++) outI[i] = remap[I[i]];
    return {
      cq: cq ? Uint16Array.from(C) : null,
      pq: Uint16Array.from(P), uq: uq ? Uint16Array.from(U) : null,
      nq: nq ? Int16Array.from(N) : null, I: outI, nv
    };
  }

  /* ---------- ضغط بدون فقد: ترتيب النقط حسب الاستخدام + فرق عن اللي قبلها + varint ---------- */
  function orderByUse(W) {
    const map = new Int32Array(W.nv).fill(-1), from = [], I = new Uint32Array(W.I.length);
    for (let i = 0; i < W.I.length; i++) {
      const v = W.I[i];
      if (map[v] < 0) { map[v] = from.length; from.push(v); }
      I[i] = map[v];
    }
    const pick = (a, s) => {
      if (!a) return null;
      const o = new a.constructor(from.length * s);
      from.forEach((v, k) => { for (let j = 0; j < s; j++) o[k * s + j] = a[v * s + j]; });
      return o;
    };
    return { pq: pick(W.pq, 3), uq: pick(W.uq, 2), nq: pick(W.nq, 2), cq: pick(W.cq, 3), I, nv: from.length };
  }
  function putVar(out, v) { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); }
  function packDelta(a, s) {
    const out = [], prev = new Array(s).fill(0);
    for (let i = 0; i < a.length; i++) {
      const j = i % s, d = ((a[i] - prev[j]) << 16) >> 16;
      prev[j] = a[i];
      putVar(out, d < 0 ? -d * 2 - 1 : d * 2);
    }
    return b64Of(Uint8Array.from(out));
  }
  function packIndex(I) {
    const out = []; let next = 0;
    for (let i = 0; i < I.length; i++) { putVar(out, next - I[i]); if (I[i] === next) next++; }
    return b64Of(Uint8Array.from(out));
  }

  function quantize(meshes) {
    const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const m of meshes) for (let i = 0; i < m.P.length; i += 3)
      for (let k = 0; k < 3; k++) { const v = m.P[i + k]; if (v < B[k]) B[k] = v; if (v > B[k + 3]) B[k + 3] = v; }
    if (!isFinite(B[0])) { B[0] = B[1] = B[2] = 0; B[3] = B[4] = B[5] = 0; }
    const parts = meshes.map(m => {
      const n = m.P.length / 3;
      // النقط: Uint16 داخل صندوق الموديل
      const pq0 = new Uint16Array(n * 3);
      for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) {
        const span = (B[k + 3] - B[k]) || 1;
        pq0[v * 3 + k] = Math.round(Math.min(1, Math.max(0, (m.P[v * 3 + k] - B[k]) / span)) * 16383);
      }
      // الـ UV: Uint16 داخل صندوقه
      let uq0 = null, ub = [0, 0, 0, 0];
      if (m.U && m.U.length >= n * 2) {
        let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
        for (let v = 0; v < n; v++) {
          const a = m.U[v * 2], b = m.U[v * 2 + 1];
          if (a < u0) u0 = a; if (a > u1) u1 = a; if (b < v0) v0 = b; if (b > v1) v1 = b;
        }
        ub = [u0, v0, u1, v1];
        uq0 = new Uint16Array(n * 2);
        for (let v = 0; v < n; v++) {
          uq0[v * 2] = Math.round(((m.U[v * 2] - u0) / ((u1 - u0) || 1)) * 16383);
          uq0[v * 2 + 1] = Math.round(((m.U[v * 2 + 1] - v0) / ((v1 - v0) || 1)) * 16383);
        }
      }
      // النورمال: octahedral على Int16
      let nq0 = null;
      if (m.N) {
        nq0 = new Int16Array(n * 2);
        for (let v = 0; v < n; v++) {
          const o = octEncode(m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]);
          nq0[v * 2] = Math.round(Math.max(-1, Math.min(1, o[0])) * 511);
          nq0[v * 2 + 1] = Math.round(Math.max(-1, Math.min(1, o[1])) * 511);
        }
      }
      // دمج النقط المكررة بالظبط
      // ألوان النقط (لو الموديل ملوّن بيها)
      const cq0 = m.C ? Uint16Array.from(m.C, v => Math.round(Math.min(1, Math.max(0, v)) * 255)) : null;
      const W = orderByUse(weldVerts(pq0, uq0, nq0, m.I, cq0));
      return {
        p: packDelta(W.pq, 3), u: W.uq ? packDelta(W.uq, 2) : '', n: W.nq ? packDelta(W.nq, 2) : '', i: packIndex(W.I),
        ic: W.I.length, ub,
        vc: W.cq ? packDelta(W.cq, 3) : '', wr: m.wrap, x: m.extra,
        c: m.color.map(v => +(+v).toFixed(3)),
        r: +(+(m.rough ?? 0.7)).toFixed(3), m: +(+(m.metal ?? 0)).toFixed(3), t: -1, nv: W.nv
      };
    });
    return { B: B.map(v => +(+v).toFixed(4)), parts };
  }

  /* ---------- كود الكائن البرمجي (مستقل بالكامل) ---------- */
  function buildSobjCode(name, meshes, texList, chunk) {
    const q = quantize(meshes);
    meshes.forEach((m, i) => { q.parts[i].t = m.texIndex ?? -1; });
    const safeName = String(name).replace(/[\r\n*\/\\]/g, ' ');
    const texLines = texList.length ? texList.map(t => jsStr(t, chunk)).join(',\n    ') : '';
    const partLines = q.parts.map(p =>
      '    { p: ' + jsStr(p.p, chunk) + ',\n' +
      '      u: ' + jsStr(p.u, chunk) + ', n: ' + jsStr(p.n, chunk) + ', i: ' + jsStr(p.i, chunk) + ', ic: ' + p.ic + ', nv: ' + p.nv + ',\n' +
      '      ub: ' + JSON.stringify(p.ub) + ', c: ' + JSON.stringify(p.c) +
      ', r: ' + p.r + ', m: ' + p.m + ', t: ' + p.t +
      (p.vc ? ', vc: ' + jsStr(p.vc, chunk) : '') +
      (p.wr && (p.wr[0] || p.wr[1]) ? ', wr: ' + JSON.stringify(p.wr) : '') +
      (p.x && Object.keys(p.x).length ? ', x: ' + JSON.stringify(p.x) : '') + ' }').join(',\n');
    return [
      '// موديل محوّل من: ' + safeName,
      '// Hawa Engine — كائن برمجي مستقل (كل الداتا جوه الملف، مش مرتبط بأي ملف خارجي)',
      '(function (Game, root) {',
      '  "use strict";',
      '  if (!root) return;',
      '  var THREE = (typeof window !== "undefined" && window.THREE) || (Game && (Game.THREE || Game.T)) || null;',
      '  if (!THREE) return;',
      '',
      '  var BOX = ' + JSON.stringify(q.B) + ';',
      '  var TEXTURES = [' + (texLines ? '\n    ' + texLines + '\n  ' : '') + '];',
      '  var PARTS = [',
      partLines,
      '  ];',
      '',
      '  function bytesOf(s) {',
      '    var bin = atob(s), u = new Uint8Array(bin.length);',
      '    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);',
      '    return u;',
      '  }',
      '  /* فك الضغط: varint ثم فرق عن النقطة اللي قبلها */',
      '  function reader(s) {',
      '    var u = bytesOf(s), at = 0;',
      '    return function () { var v = 0, sh = 0, b; do { b = u[at++]; v |= (b & 127) << sh; sh += 7; } while (b & 128); return v; };',
      '  }',
      '  function unpack(s, n, size) {',
      '    var next = reader(s), out = new Uint16Array(n * size), prev = [0, 0, 0];',
      '    for (var i = 0; i < out.length; i++) { var z = next(), j = i % size; prev[j] = (prev[j] + ((z >>> 1) ^ -(z & 1))) & 65535; out[i] = prev[j]; }',
      '    return out;',
      '  }',
      '  function unpackIndex(s, count, n) {',
      '    var next = reader(s), out = n > 65535 ? new Uint32Array(count) : new Uint16Array(count), top = 0;',
      '    for (var i = 0; i < count; i++) { var c = next(); out[i] = top - c; if (!c) top++; }',
      '    return out;',
      '  }',
      '  function loadTexture(src, wr, data) {',
      '    try {',
      '      var t = new THREE.TextureLoader().load(src);',
      '      t.flipY = false;',
      '      var W = [THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.MirroredRepeatWrapping];',
      '      t.wrapS = W[(wr && wr[0]) || 0]; t.wrapT = W[(wr && wr[1]) || 0];',
      '      if (!data && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;',
      '      return t;',
      '    } catch (e) { return null; }',
      '  }',
      '  function octDec(a, b) {',
      '    var x = a, y = b, z = 1 - Math.abs(x) - Math.abs(y), s = 1;',
      '    if (z < 0) {',
      '      var tx = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);',
      '      y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = tx; s = -1;',
      '    }',
      '    z = s * (1 - Math.abs(x) - Math.abs(y));',
      '    var len = Math.sqrt(x * x + y * y + z * z) || 1;',
      '    return [x / len, y / len, z / len];',
      '  }',
      '  var textures = {};',
      '  function tex(i, wr) { var k = i + ":" + (wr || ""); return textures[k] || (textures[k] = loadTexture(TEXTURES[i], wr)); }',
      '  var col = new THREE.Color();',
      '',
      '  for (var k = 0; k < PARTS.length; k++) {',
      '    var q = PARTS[k];',
      '    var n = q.nv, pq = unpack(q.p, n, 3), pos = new Float32Array(n * 3);',
      '    for (var v = 0; v < n; v++) for (var a = 0; a < 3; a++)',
      '      pos[v * 3 + a] = BOX[a] + pq[v * 3 + a] / 16383 * (BOX[a + 3] - BOX[a]);',
      '    var g = new THREE.BufferGeometry();',
      '    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));',
      '    if (q.n) {',
      '      var nq = new Int16Array(unpack(q.n, n, 2).buffer), nr = new Float32Array(n * 3);',
      '      for (var j = 0; j < n; j++) {',
      '        var d = octDec(nq[j * 2] / 511, nq[j * 2 + 1] / 511);',
      '        nr[j * 3] = d[0]; nr[j * 3 + 1] = d[1]; nr[j * 3 + 2] = d[2];',
      '      }',
      '      g.setAttribute("normal", new THREE.BufferAttribute(nr, 3));',
      '    }',
      '    if (q.u) {',
      '      var uq = unpack(q.u, n, 2), uv = new Float32Array(n * 2);',
      '      for (var w = 0; w < n; w++) {',
      '        uv[w * 2] = q.ub[0] + uq[w * 2] / 16383 * (q.ub[2] - q.ub[0]);',
      '        uv[w * 2 + 1] = q.ub[1] + uq[w * 2 + 1] / 16383 * (q.ub[3] - q.ub[1]);',
      '      }',
      '      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));',
      '    }',
      '    g.setIndex(new THREE.BufferAttribute(unpackIndex(q.i, q.ic, n), 1));',
      '    if (!q.n) g.computeVertexNormals();',
      '    col.setRGB(q.c[0], q.c[1], q.c[2], THREE.SRGBColorSpace || undefined);',
      '    var mp = { color: col.clone(), roughness: q.r, metalness: q.m };',
      '    if (q.t >= 0 && TEXTURES[q.t]) mp.map = tex(q.t, q.wr);',
      '    if (q.vc) {',
      '      g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(unpack(q.vc, n, 3)), 3, true));',
      '      mp.vertexColors = true;',
      '    }',
      '    var x = q.x || {};',
      '    if (x.ds) mp.side = THREE.DoubleSide;',
      '    if (x.tr) { mp.transparent = true; mp.opacity = x.o; if (x.o < 1) mp.depthWrite = false; }',
      '    if (x.at !== undefined) mp.alphaTest = x.at;',
      '    if (x.e && !x.ul) {',
      '      mp.emissive = new THREE.Color().setRGB(x.e[0], x.e[1], x.e[2], THREE.SRGBColorSpace || undefined);',
      '      mp.emissiveIntensity = x.ei;',
      '      if (x.em) mp.emissiveMap = loadTexture(x.em, q.wr);',
      '    }',
      '    if (x.nm && !x.ul) { mp.normalMap = loadTexture(x.nm, q.wr, true); mp.normalScale = new THREE.Vector2(x.ns, -x.ns); }',
      '    if (x.ul) { delete mp.roughness; delete mp.metalness; }',
      '    var mesh = new THREE.Mesh(g, x.ul ? new THREE.MeshBasicMaterial(mp) : new THREE.MeshStandardMaterial(mp));',
      '    mesh.castShadow = true;',
      '    mesh.receiveShadow = true;',
      '    mesh.name = "part_" + k;',
      '    root.add(mesh);',
      '  }',
      '})(typeof Game !== "undefined" ? Game : null, typeof root !== "undefined" ? root : null);',
    ].join('\n');
  }

  /* ---------- فك الضغط (Meshopt / Draco) ---------- */
  function addView(doc, bytes, stride) {
    doc.buffers.push(bytes);
    return doc.json.bufferViews.push({ buffer: doc.buffers.length - 1, byteOffset: 0, byteLength: bytes.byteLength, byteStride: stride }) - 1;
  }
  async function decompress(doc) {
    const j = doc.json;
    for (const bv of j.bufferViews || []) {
      const e = bv.extensions && bv.extensions.EXT_meshopt_compression;
      if (!e) continue;
      try {
        const D = global.MeshoptDecoder; await D.ready;
        const src = doc.buffers[e.buffer], out = new Uint8Array(e.count * e.byteStride), at = e.byteOffset || 0;
        D.decodeGltfBuffer(out, e.count, e.byteStride, src.subarray(at, at + e.byteLength), e.mode, e.filter);
        doc.buffers.push(out); bv.buffer = doc.buffers.length - 1; bv.byteOffset = 0; bv.byteLength = out.length;
      } catch (err) { console.warn('[glb] meshopt', err); }
    }
    let draco = null;
    const TYPES = { 5120: 1, 5121: 2, 5122: 3, 5123: 4, 5125: 6, 5126: 9 };
    for (const mesh of j.meshes || []) for (const prim of mesh.primitives) {
      const e = prim.extensions && prim.extensions.KHR_draco_mesh_compression;
      if (!e) continue;
      try {
        // ملفوف في object عشان موديول Emscripten "thenable" وممكن يعلّق الـ await
        if (!draco) draco = await new Promise(ok => global.DracoDecoderModule({ onModuleLoaded: m => ok({ m }) }));
        const M = draco.m, dec = new M.Decoder(), geo = new M.Mesh(), v = doc.json.bufferViews[e.bufferView];
        const data = doc.buffers[v.buffer].subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
        try {
          if (!dec.DecodeArrayToMesh(data, data.length, geo).ok()) throw new Error('draco');
          const read = (size, fill) => { const p = M._malloc(size); fill(p); const o = M.HEAPU8.slice(p, p + size); M._free(p); return o; };
          for (const name in e.attributes) {
            if (prim.attributes[name] === undefined) continue;
            const acc = j.accessors[prim.attributes[name]], at = dec.GetAttributeByUniqueId(geo, e.attributes[name]);
            const unit = CT[acc.componentType][1], size = geo.num_points() * NC[acc.type] * unit;
            const out = read(size, p => dec.GetAttributeDataArrayForAllPoints(geo, at, TYPES[acc.componentType], size, p));
            prim.attributes[name] = j.accessors.push(Object.assign({}, acc, { bufferView: addView(doc, out, NC[acc.type] * unit), byteOffset: 0, count: geo.num_points(), sparse: undefined })) - 1;
          }
          const n = geo.num_faces() * 3, ids = read(n * 4, p => dec.GetTrianglesUInt32Array(geo, n * 4, p));
          prim.indices = j.accessors.push({ bufferView: addView(doc, ids, 4), componentType: 5125, type: 'SCALAR', count: n }) - 1;
          prim.mode = 4; delete prim.extensions.KHR_draco_mesh_compression;
        } finally { M.destroy(geo); M.destroy(dec); }
      } catch (err) { console.warn('[glb] draco', err); }
    }
    return doc;
  }

  /* ---------- المسار السريع المضمون ----------
     كل الموديل في جزء واحد، والألوان بتتقري من الخامة وتتحط على النقط. مرور خطي واحد أو اتنين، فبيطلع ناتج مهما كان التعقيد. */
  const LITE_TRIS = 200000;
  function pixelsOf(src) {
    return new Promise(done => {
      if (!src || typeof Image === 'undefined') return done(null);
      const img = new Image(), end = v => { clearTimeout(t); done(v); }, t = setTimeout(() => done(null), 3000);
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 128;
          const g = c.getContext('2d'); g.drawImage(img, 0, 0, 128, 128);
          end(g.getImageData(0, 0, 128, 128).data);
        } catch (e) { end(null); }
      };
      img.onerror = () => end(null);
      img.src = src;
    });
  }
  async function buildLite(name, meshes, step) {
    await step(60, 'الموديل تقيل جداً — بنجهّز نسخة مبسّطة…');
    const tex = new Map();
    for (const m of meshes) if (m.tex && !tex.has(m.tex) && tex.size < 200) tex.set(m.tex, await pixelsOf(m.tex));
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const m of meshes) for (let i = 0; i < m.P.length; i++) {
      const v = m.P[i], k = i % 3;
      if (!Number.isFinite(v)) continue;
      if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v;
    }
    if (!Number.isFinite(mn[0] + mn[1] + mn[2])) throw new Error('الملف مفيهوش نقط سليمة');
    const span = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1;
    const lin = c => Math.pow(Math.max(0, c), 2.2), wrap = v => v - Math.floor(v);
    let G = 500, sum, I;
    for (let attempt = 0; attempt < 12; attempt++) {
      const ids = new Map(); sum = []; I = [];
      for (const m of meshes) {
        const px = tex.get(m.tex), P = m.P, remap = new Int32Array(P.length / 3).fill(-1);
        for (let v = 0; v < remap.length; v++) {
          const x = P[v*3], y = P[v*3+1], z = P[v*3+2];
          if (!Number.isFinite(x + y + z)) continue;
          const key = Math.floor((x - mn[0]) / span * G) + (G + 1) * (Math.floor((y - mn[1]) / span * G) + (G + 1) * Math.floor((z - mn[2]) / span * G));
          let id = ids.get(key);
          if (id === undefined) { id = sum.length / 7; ids.set(key, id); sum.push(0, 0, 0, 0, 0, 0, 0); }
          remap[v] = id;
          let at = -1;
          if (px && m.U) at = (Math.floor(wrap(m.U[v*2+1] || 0) * 128) * 128 + Math.floor(wrap(m.U[v*2] || 0) * 128)) * 4;
          const s = id * 7;
          sum[s] += x; sum[s+1] += y; sum[s+2] += z; sum[s+6]++;
          for (let k = 0; k < 3; k++) sum[s+3+k] += lin(m.color[k] * (at >= 0 ? px[at+k] / 255 : 1)) * (m.C ? m.C[v*3+k] : 1);
        }
        for (let t = 0; t + 2 < m.I.length; t += 3) {
          const a = remap[m.I[t]], b = remap[m.I[t+1]], c = remap[m.I[t+2]];
          if (a >= 0 && b >= 0 && c >= 0 && a !== b && b !== c && a !== c) I.push(a, b, c);
        }
      }
      if (I.length / 3 <= LITE_TRIS || G <= 4) break;
      G = Math.max(4, Math.floor(G * Math.min(0.85, Math.sqrt(LITE_TRIS * 3 / I.length))));
      await step(70 + attempt, 'بنخفّف أكتر…');
    }
    if (!I.length) throw new Error('الملف مفيهوش أسطح تتعرض');
    const n = sum.length / 7, P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { P[i*3+k] = sum[i*7+k] / sum[i*7+6]; C[i*3+k] = sum[i*7+3+k] / sum[i*7+6]; }
    const part = subset({ P, C, N: null, U: null, color: [1, 1, 1], metal: 0, rough: 0.8, wrap: [0, 0], extra: { ds: 1 }, texIndex: -1 }, Uint32Array.from(I));
    const size = centerMeshes([part]);
    await step(92, 'بنبني الكائن…');
    const code = buildSobjCode(name, [part], [], 2000);
    return { parts: [part], size, code, lines: code.split('\n').length, lite: true };
  }

  /* ---------- الواجهة ----------
   مفيش حد أقصى لحجم الملف. الملف الخام بيتقري في الذاكرة بس ومش بيتحفظ في أي مكان. */
  async function convertFiles(files, opts) {
    const list = Array.from(files || []);
    if (!list.length) throw new Error('مفيش ملف');
    const main = list.find(f => /\.(glb|gltf|fbx)$/i.test(f.name));
    if (!main) throw new Error('لازم ملف fbx أو glb أو gltf');
    const ext = main.name.split('.').pop().toLowerCase();
    let meshes;
    const step = async (pct, text) => { if (opts && opts.onProgress) { opts.onProgress(pct, text); await new Promise(f => setTimeout(f, 30)); } };
    await step(5, 'بنقرا الملف…');
    if (ext === 'glb') {
      const extFiles = new Map();
      for (const f of list) if (f !== main) extFiles.set(f.name.toLowerCase(), await f.arrayBuffer());
      meshes = extractGLTFMeshes(await decompress(parseGLB(await main.arrayBuffer())), extFiles);
    } else if (ext === 'gltf') {
      const extFiles = new Map();
      for (const f of list) if (f !== main) extFiles.set(f.name.toLowerCase(), await f.arrayBuffer());
      meshes = extractGLTFMeshes(await decompress(parseGLTF(await main.text(), extFiles)), extFiles);
    } else {
      meshes = extractFBXMeshes(await parseFBX(await main.arrayBuffer()));
    }
    if (!meshes.length) throw new Error('مفيش ميش قابل للتحويل في الملف');
    const name = main.name.replace(/\.(glb|gltf|fbx)$/i, '');
    const sourceTris = Math.round(triCountOf(meshes));
    await step(25, 'بنجمّع الأجزاء (' + sourceTris.toLocaleString('en') + ' مثلث)…');
    let parts = mergeByMaterial(meshes);
    if (opts && opts.maxLines) {
      let b = null; // المعالجة الكاملة بتاخد وقتها مهما كان التعقيد، والنسخة الخفيفة آخر حل
      try { b = await buildWithin(name, parts, opts.maxLines, step); }
      catch (e) { if (/اتلغى/.test(e && e.message)) throw e; console.warn('[glb] fallback', e); }
      if (!b) b = await buildLite(name, meshes, step);
      const t = Math.round(triCountOf(b.parts));
      return { name, code: b.code, size: b.size, lines: b.lines, meshCount: b.parts.length, triangles: t,
               sourceTriangles: sourceTris, lite: !!b.lite, simplified: t < sourceTris, codeKB: +(b.code.length / 1024).toFixed(1) };
    }
    const isStatic = !!(opts && opts.isStatic);
    // موديل ضخم جداً بيوقّع المحرك: تبسيط خفيف مش باين لحد سقف آمن
    if (isStatic && triCountOf(parts) > STATIC_MAX_TRIS) {
      await step(40, 'الموديل ضخم — بنخففه من غير ما شكله يبوظ…');
      parts = await smartSimplify(parts, STATIC_MAX_TRIS, f => step(40 + Math.round(f * 25), 'تخفيف ذكي…'));
    }
    // التكستشر: نفس الصورة مرة واحدة، ومحدودة المقاس عشان الذاكرة
    await step(65, 'بنجهّز الخامات…');
    const side = isStatic ? STATIC_TEX : TEX_MAX;
    const done = new Map();
    const lim = async src => { if (!done.has(src)) done.set(src, await limitTexture(src, side)); return done.get(src); };
    const texMap = new Map(), texList = [];
    for (const m of parts) {
      const x = m.extra = Object.assign({}, m.extra);
      if (x.nm) x.nm = await lim(x.nm);
      if (x.em) x.em = await lim(x.em);
      if (!m.tex) continue;
      if (!texMap.has(m.tex)) { texMap.set(m.tex, texList.length); texList.push(await lim(m.tex)); }
      m.texIndex = texMap.get(m.tex);
    }
    await step(85, 'بنبني الكائن…');
    const size = centerMeshes(parts);
    const tris = Math.round(triCountOf(parts));
    let code = buildSobjCode(name, parts, texList, isStatic ? 0 : 2000);
    if (opts && opts.isStatic) code = staticCode(name, tris, size, code);
    return { name, code, size, meshCount: parts.length, triangles: tris, sourceTriangles: sourceTris,
             simplified: tris < sourceTris, codeKB: +(code.length / 1024).toFixed(1) };
  }

  /* كائن ثابت: نفس المثلثات والخامات + كاش مشترك للمجسمات (النسخ والاختبار فوريين) + لمس/اختيار بصندوق خفيف */
  function staticCode(name, tris, size, code) {
    let h = 2166136261 >>> 0; // بصمة المحتوى: موديلين بنفس الحجم وألوان مختلفة مايتلخبطوش
    for (let i = 0; i < code.length; i++) { h ^= code.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const key = 'g' + code.length + '_' + h + '_' + tris + '_' + size.join('x');
    const a = '  for (var k = 0; k < PARTS.length; k++) {', z = '})(typeof Game';
    const head = code.slice(0, code.indexOf('  var textures = {};'));
    const loop = code.slice(code.indexOf('  var textures = {};'), code.indexOf(z));
    const body = [
      '  var CACHE = window.__hawaGeo || (window.__hawaGeo = {}), KEY = ' + JSON.stringify(key) + ';',
      '  function build(root) {', loop, '  }',
      '  var src = CACHE[KEY];',
      '  if (!src) { src = CACHE[KEY] = new THREE.Group(); build(src); }',
      '  root.userData.__staticGlb = 1;',
      '  src.children.forEach(function (s) {',
      '    var m = new THREE.Mesh(s.geometry, s.material.clone());',
      '    m.castShadow = m.receiveShadow = true; m.name = s.name;',
      '    if (!s.geometry.boundingBox) s.geometry.computeBoundingBox();',
      '    m.raycast = function (rc, out) {',
      '      var inv = new THREE.Matrix4().copy(this.matrixWorld).invert();',
      '      var r = rc.ray.clone().applyMatrix4(inv), p = new THREE.Vector3(), b = this.geometry.boundingBox;',
      '      if (!r.intersectBox(b, p)) return;',
      '      var n = new THREE.Vector3(), best = 1e9;',
      '      ["x","y","z"].forEach(function (ax) {',
      '        [[b.min[ax], -1], [b.max[ax], 1]].forEach(function (f) {',
      '          var d = Math.abs(p[ax] - f[0]); if (d < best) { best = d; n.set(0, 0, 0); n[ax] = f[1]; }',
      '        });',
      '      });',
      '      p.applyMatrix4(this.matrixWorld);',
      '      var dist = rc.ray.origin.distanceTo(p);',
      '      if (dist >= rc.near && dist <= rc.far) out.push({ distance: dist, point: p, object: this, face: { normal: n } });',
      '    };',
      '    root.add(m);',
      '  });'
    ].join('\n');
    return '// HAWA_STATIC_GLB name=' + String(name).replace(/[\r\n]/g, ' ') + ' | tris=' + tris + ' | size=' + size.join('x') + '\n' +
      head + body + '\n' + code.slice(code.indexOf(z)) + '\n//HAWA_STATIC_END';
  }

  global.HawaModelConverter = { convertFiles, parseGLB, parseGLTF, parseFBX, buildSobjCode, octEncode, octDecode, weldVerts, loadNamedParts, loadNamedPartsFBX };
})(typeof window !== 'undefined' ? window : globalThis);
