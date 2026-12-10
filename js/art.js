/* NANA GOES FERAL art kit: Dead Weight style scenery at Nana's scale (1 unit = 1 metre).
   Every facet carries its own tone, rocks and foliage are hand-cut (jittered), and static scenery is baked into a few meshes.
   Needs js/kit.js (K) and js/dw/kit.js (DW.K). */
(function () {
'use strict';
const A = K.art = {}, C = new THREE.Color(), C2 = new THREE.Color();
A.vmat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .84, metalness: 0 });
A.vmat2 = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .84, metalness: 0, side: THREE.DoubleSide });
A.ss = function (a, b, v) { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
A.mix = function (a, b, t) { C.set(a); C2.set(b); C.lerp(C2, Math.max(0, Math.min(1, t))); return C.getHex(); };

/* paint each triangle with hex, or with fn(x, y, z) -> hex at its centre; each facet is brightened or darkened by up to vary */
A.paint = function (geo, hex, vary, rnd) {
  if (geo.index) geo = geo.toNonIndexed();
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), fn = typeof hex === 'function';
  for (let i = 0; i < p.count; i += 3) {
    if (fn) C.set(hex((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); else C.set(hex);
    const k = 1 + (rnd() - .5) * 2 * (vary || 0); const r = Math.min(1, C.r * k), g = Math.min(1, C.g * k), b = Math.min(1, C.b * k);
    for (let j = 0; j < 3; j++) { col[(i + j) * 3] = r; col[(i + j) * 3 + 1] = g; col[(i + j) * 3 + 2] = b; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
};
A.jit = function (geo, amt, rnd) { return DW.K.jitter(geo, amt, rnd); };
/* a painted mesh, added to parent */
A.m = function (geo, x, y, z, parent) { const m = new THREE.Mesh(geo, A.vmat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m; };
/* bake a group of meshes into one vertex-coloured mesh */
A.bake = function (g, shadow) { const m = DW.K.bake(g, A.vmat); m.castShadow = shadow !== false; m.receiveShadow = true; return m; };
/* a mesh from raw triangle lists: pos [x,y,z,...], col [r,g,b,...] */
A.tri = function (pos, col, mat) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat || A.vmat); m.receiveShadow = true; return m;
};
/* push one quad (a, b, c, d corners) in colour hex, varied */
A.quad = function (pos, col, a, b, c, d, hex, vary, rnd) {
  C.set(hex); for (const t of [[a, b, c], [a, c, d]]) { const k = 1 + (rnd() - .5) * 2 * vary; for (const p of t) { pos.push(p[0], p[1], p[2]); col.push(Math.min(1, C.r * k), Math.min(1, C.g * k), Math.min(1, C.b * k)); } }
};

/* ---------- nature ---------- */
A.rock = function (rnd, r, hex) { const g = A.paint(A.jit(new THREE.IcosahedronGeometry(r, 1), r * .22, rnd), function (x, y) { return A.mix(hex, 0xffffff, y / r * .12 + .04); }, .09, rnd); return g; };
/* a round tree: a twisty trunk and three or four hand-cut blobs, lighter at the top */
A.tree = function (rnd, s, tones) {
  const g = new THREE.Group(), t = tones || [0x2f9a4a, 0x4fbf58, 0x8fdc5e];
  const tr = A.paint(A.jit(new THREE.CylinderGeometry(.16 * s, .28 * s, 2.2 * s, 6, 2), .05 * s, rnd), 0x8a5a32, .1, rnd); A.m(tr, 0, 1.1 * s, 0, g);
  const n = 3 + (rnd() * 2 | 0);
  for (let i = 0; i < n; i++) {
    const rr = (.85 + rnd() * .55) * s, bx = (rnd() - .5) * 1.4 * s, by = 2.5 * s + rnd() * 1.1 * s, bz = (rnd() - .5) * 1.1 * s;
    const geo = A.paint(A.jit(new THREE.IcosahedronGeometry(rr, 1), rr * .2, rnd), function (x, y) { const k = (y / rr + 1) / 2; return k < .45 ? A.mix(t[0], t[1], k / .45) : A.mix(t[1], t[2], (k - .45) / .55); }, .08, rnd);
    A.m(geo, bx, by, bz, g);
  }
  return g;
};
/* a pine: stacked cones, dark at the skirt and light at the tip */
A.pine = function (rnd, s) {
  const g = new THREE.Group();
  A.m(A.paint(new THREE.CylinderGeometry(.12 * s, .2 * s, 1.4 * s, 5), 0x7a4a2a, .1, rnd), 0, .7 * s, 0, g);
  for (let i = 0; i < 3; i++) { const rr = (1.5 - i * .38) * s, h = (2.1 - i * .3) * s, y = (1.2 + i * 1.15) * s;
    A.m(A.paint(A.jit(new THREE.ConeGeometry(rr, h, 7, 2), .1 * s, rnd), function (x, yy) { return A.mix(0x1f7a52, 0x5cc27a, (yy / h + .5) * .8); }, .08, rnd), 0, y + h / 2, 0, g); }
  return g;
};
A.bush = function (rnd, s, hex) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const rr = (.45 + rnd() * .35) * s; A.m(A.paint(A.jit(new THREE.IcosahedronGeometry(rr, 1), rr * .2, rnd), function (x, y) { return A.mix(hex || 0x3fae5a, 0x9be36b, (y / rr + 1) / 2.4); }, .08, rnd), (i - 1) * .55 * s, rr * .7, (rnd() - .5) * .4 * s, g); }
  return g;
};
/* a little flower: stem and a head of petals */
const PETAL = [0xffffff, 0xffe066, 0xff6f91, 0xff4f5e, 0xb18cff, 0xff9a4d];
A.flower = function (rnd, g, x, y, z, hex) {
  const h = .18 + rnd() * .2; A.m(A.paint(new THREE.CylinderGeometry(.015, .015, h, 3), 0x3f9a3a, 0, rnd), x, y + h / 2, z, g);
  A.m(A.paint(new THREE.IcosahedronGeometry(.07 + rnd() * .04, 0), hex || PETAL[rnd() * PETAL.length | 0], .1, rnd), x, y + h, z, g);
};
A.tuft = function (rnd, g, x, y, z, s) {
  for (let i = 0; i < 3; i++) { const b = A.m(A.paint(new THREE.ConeGeometry(.06 * s, (.3 + rnd() * .35) * s, 3), [0x5fb84a, 0x7fd05a, 0x4a9e3c][i], .1, rnd), x + (i - 1) * .07 * s, y + .15 * s, z + (rnd() - .5) * .1, g); b.rotation.z = (i - 1) * .35 + (rnd() - .5) * .2; b.castShadow = false; }
};
/* Dead Weight's puffy clouds: white and pale-blue blobs, squashed */
A.cloud = function (rnd, s) {
  const c = new THREE.Group(), n = 3 + Math.floor(rnd() * 3), white = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), shade = new THREE.MeshBasicMaterial({ color: 0xe3f3fc, fog: false });
  for (let j = 0; j < n; j++) { const r = (.55 + rnd() * .5) * s, m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), j % 2 ? shade : white); m.position.set((j - n / 2) * r * .9, rnd() * r * .35, rnd() * r * .4); m.scale.y = .55; c.add(m); }
  return c;
};
/* sky gradient + light rig with Dead Weight's environment map */
A.light = function (scene, span, dir, opt) {
  const o = opt || {}, rig = K.sunRig(scene, span, dir);
  scene.environment = DW.K.env(); rig.hemi.color.set(o.sky || 0xdff6ff); rig.hemi.groundColor.set(o.ground || 0x7fae5a); rig.hemi.intensity = o.hemi || 1.1; rig.sun.intensity = o.sun || 2.3; rig.sun.color.set(o.sunCol || 0xfff0cc);
  return rig;
};
/* a fast batch: stamp painted template geometries (non-indexed, with colours) at many places, then make one mesh */
A.batch = function () {
  let P = new Float32Array(1 << 15), Nn = new Float32Array(1 << 15), Cc = new Float32Array(1 << 15), n = 0;
  function grow(k) { if (n + k <= P.length) return; let L = P.length; while (L < n + k) L *= 2; const p = new Float32Array(L), q = new Float32Array(L), c = new Float32Array(L); p.set(P.subarray(0, n)); q.set(Nn.subarray(0, n)); c.set(Cc.subarray(0, n)); P = p; Nn = q; Cc = c; }
  return {
    /* stamp a painted template at (x, y, z), turned ry about y, scaled s */
    add: function (geo, x, y, z, ry, s) {
      const pa = geo.attributes.position.array, ca = geo.attributes.color.array, na = geo.attributes.normal ? geo.attributes.normal.array : null, len = pa.length;
      grow(len); const c = Math.cos(ry || 0), sn = Math.sin(ry || 0), S = s || 1;
      for (let i = 0; i < len; i += 3) {
        const X = pa[i] * S, Y = pa[i + 1] * S, Z = pa[i + 2] * S, j = n + i;
        P[j] = c * X + sn * Z + x; P[j + 1] = Y + y; P[j + 2] = -sn * X + c * Z + z;
        Cc[j] = ca[i]; Cc[j + 1] = ca[i + 1]; Cc[j + 2] = ca[i + 2];
        if (na) { Nn[j] = c * na[i] + sn * na[i + 2]; Nn[j + 1] = na[i + 1]; Nn[j + 2] = -sn * na[i] + c * na[i + 2]; } else Nn[j + 1] = 1;
      }
      n += len;
    },
    mesh: function (mat) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Nn.slice(0, n), 3)); geo.setAttribute('color', new THREE.BufferAttribute(Cc.slice(0, n), 3));
      geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat || A.vmat); m.receiveShadow = true; return m;
    },
    get n() { return n; }
  };
};
/* a painted template: the geometry moved so its base sits at y = 0 */
A.tpl = function (geo, hex, vary, rnd) { geo.computeBoundingBox(); geo.translate(0, -geo.boundingBox.min.y, 0); return A.paint(geo, hex, vary, rnd); };
})();
