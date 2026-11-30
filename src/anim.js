/* Gymax 3D exercise animations. Needs THREE (r149 UMD build) loaded first. */
(function (global) {
  "use strict";
  const T = global.THREE;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const L = (a, b, e) => a + (b - a) * e;
  const LV = (a, b, e) => a.clone().lerp(b, e);
  const R = d => d * Math.PI / 180;
  const N = v => v.clone().normalize();
  const ss = x => x * x * (3 - 2 * x);
  const YAX = V(0, 1, 0), XAX = V(1, 0, 0);
  const dirFwd = a => V(0, Math.cos(R(a)), Math.sin(R(a)));      // lean a deg forward from vertical (+Z)
  const fwdOf = a => V(0, -Math.sin(R(a)), Math.cos(R(a)));      // chest direction for that lean
  const sym = (fn) => [fn(1), fn(-1)];                            // [left(+X), right(-X)]

  /* ---------- timing ---------- */
  // e: 0 = start / contracted, 1 = stretched. Slow lowering, pause in the stretch, faster lift.
  function tempo(t) {
    if (t < 0.10) return 0;
    if (t < 0.50) return ss((t - 0.10) / 0.40);
    if (t < 0.62) return 1;
    if (t < 0.84) return 1 - ss((t - 0.62) / 0.22);
    return 0;
  }
  function alternate(t) {
    const side = t < 0.5 ? 0 : 1, u = (t % 0.5) * 2;
    const e = u < 0.2 ? ss(u / 0.2) : u < 0.55 ? 1 : u < 0.8 ? 1 - ss((u - 0.55) / 0.25) : 0;
    return { e, side };
  }

  /* ---------- materials ---------- */
  const M = {};
  function floorTexture() {
    const c = document.createElement("canvas"); c.width = c.height = 1024;
    const x = c.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = "rgba(0,0,0,0.10)"; x.lineWidth = 3;
    for (let i = 0; i <= 1024; i += 1024 / 6.4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); }
    for (let k = 0; k < 9000; k++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`; x.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
    x.globalCompositeOperation = "destination-in";
    const g = x.createRadialGradient(512, 512, 120, 512, 512, 512);
    g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.62, "rgba(0,0,0,0.9)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function makeMaterials() {
    const std = (c, r = 0.7, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    M.skin = std(0xc8936f, 0.55);
    M.shirt = std(0x3b4552, 0.85);
    M.shorts = std(0x22314b, 0.85);
    M.hair = std(0x2a211b, 0.9);
    M.shoe = std(0x2b3038, 0.55);
    M.sole = std(0xeeeeea, 0.7);
    M.hl = std(0xff3344, 0.42); M.hl.emissive = new T.Color(0xc2101e); M.hl.emissiveIntensity = 0.55;
    M.steel = std(0xb9c0c8, 0.3, 0.85);
    M.chrome = std(0xe4e8ec, 0.16, 0.95);
    M.frame = std(0x444e5a, 0.42, 0.45);
    M.pad = std(0x24282e, 0.72);
    M.red = std(0xc81e32, 0.5); M.blue = std(0x1f57c9, 0.5); M.green = std(0x13804a, 0.5); M.yellow = std(0xd9a100, 0.5);
    M.black = std(0x1d2025, 0.55);
    M.cable = std(0x101215, 0.5);
    M.mat = std(0x2f6f8f, 0.95);
    M.floor = new T.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.95, map: floorTexture(), transparent: true, depthWrite: false });
    M.shadow = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false });
  }

  /* ---------- geometry helpers ---------- */
  const _m4 = new T.Matrix4();
  const geoCache = new Map();
  const cached = (key, make) => { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; };
  function roundedRect(a, b, r) {
    const s = new T.Shape(), x = -a / 2, y = -b / 2; r = Math.min(r, a / 2, b / 2);
    s.moveTo(x + r, y); s.lineTo(x + a - r, y); s.quadraticCurveTo(x + a, y, x + a, y + r);
    s.lineTo(x + a, y + b - r); s.quadraticCurveTo(x + a, y + b, x + a - r, y + b);
    s.lineTo(x + r, y + b); s.quadraticCurveTo(x, y + b, x, y + b - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function roundedBoxGeo(w, h, d, soft) {
    return cached(["rb", w, h, d, soft].join("|"), () => {
      const dims = [w, h, d], thin = dims.indexOf(Math.min(w, h, d)), t = dims[thin];
      const bev = Math.min(t * 0.42, soft ? 0.03 : 0.007);
      const [a, b] = thin === 0 ? [d, h] : thin === 1 ? [w, d] : [w, h];
      const r = Math.min(a, b) * (soft ? 0.2 : 0.1);
      const geo = new T.ExtrudeGeometry(roundedRect(a - 2 * bev, b - 2 * bev, Math.max(0.002, r - bev)),
        { depth: Math.max(0.001, t - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: soft ? 4 : 2, curveSegments: 6 });
      geo.center();
      if (thin === 1) geo.rotateX(-Math.PI / 2);
      if (thin === 0) geo.rotateY(Math.PI / 2);
      return geo;
    });
  }
  function plateGeo(Rr, W) {
    return cached(["pl", Rr, W].join("|"), () => {
      const h = W / 2, pts = [[0.027, -h * 0.55], [Rr * 0.24, -h * 0.55], [Rr * 0.27, -h * 0.8], [Rr * 0.86, -h * 0.8], [Rr * 0.9, -h], [Rr * 0.985, -h], [Rr, -h * 0.75],
        [Rr, h * 0.75], [Rr * 0.985, h], [Rr * 0.9, h], [Rr * 0.86, h * 0.8], [Rr * 0.27, h * 0.8], [Rr * 0.24, h * 0.55], [0.027, h * 0.55], [0.027, -h * 0.55]].map(([r, y]) => new T.Vector2(r, y));
      const g = new T.LatheGeometry(pts, 48); g.rotateZ(Math.PI / 2); return g;
    });
  }
  function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }
  function place(m, A, B, sx = 1, sz = 1, side) {
    const d = B.clone().sub(A); const len = Math.max(d.length(), 1e-4); d.divideScalar(len);
    m.position.copy(A).addScaledVector(d, len / 2);
    if (side) {
      const x = side.clone().addScaledVector(d, -side.dot(d)); if (x.lengthSq() < 1e-8) x.copy(XAX); x.normalize();
      const z = new T.Vector3().crossVectors(x, d);
      m.quaternion.setFromRotationMatrix(_m4.makeBasis(x, d, z));
    } else m.quaternion.setFromUnitVectors(YAX, d);
    m.scale.set(sx, len, sz);
  }
  function ell(m, c, rx, ry, rz, X, Y, Z) {
    m.position.copy(c); m.quaternion.setFromRotationMatrix(_m4.makeBasis(X, Y, Z)); m.scale.set(rx, ry, rz);
  }
  function ellAlong(m, c, axis, side, rx, ry, rz) {
    const y = N(axis); let x = side.clone().addScaledVector(y, -side.dot(y));
    if (x.lengthSq() < 1e-8) x = Math.abs(y.x) < 0.9 ? XAX.clone() : V(0, 0, 1);
    x.normalize(); const z = new T.Vector3().crossVectors(x, y);
    ell(m, c, rx, ry, rz, x, y, z);
  }
  function sph(m, c, r) { m.position.copy(c); m.scale.setScalar(r); }

  function Box(g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const soft = mat === M.pad || mat === M.mat;
    const geo = (soft || mat === M.frame || mat === M.black || mat === M.steel) ? roundedBoxGeo(w, h, d, soft) : new T.BoxGeometry(w, h, d);
    const m = shadowed(new T.Mesh(geo, mat)); m.position.set(x, y, z); m.rotation.set(R(rx), R(ry), R(rz)); g.add(m); return m;
  }
  function Cyl(g, r, len, mat, x, y, z, axis = "y") {
    const geo = mat === M.pad ? cached(["cap", r, len].join("|"), () => new T.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 20)) : new T.CylinderGeometry(r, r, len, 28);
    const m = shadowed(new T.Mesh(geo, mat)); m.position.set(x, y, z);
    if (axis === "x") m.rotation.z = R(90); if (axis === "z") m.rotation.x = R(90); g.add(m); return m;
  }
  function Seg(g, r, mat) { const m = shadowed(new T.Mesh(new T.CylinderGeometry(r, r, 1, 12), mat)); g.add(m); return m; }
  function Rod(g, r, mat, A, B) { const m = Seg(g, r, mat); place(m, A, B); return m; }
  function setAxis(obj, center, axis) { obj.position.copy(center); obj.quaternion.setFromUnitVectors(XAX, N(axis)); }
  function Barbell(g, len, plateR, plateMat, plateW = 0.06) {
    const grp = new T.Group(), sleeve = 0.4, shaft = len - 2 * sleeve;
    grp.add(shadowed(new T.Mesh(new T.CylinderGeometry(0.014, 0.014, shaft, 20), M.chrome)).rotateZ(R(90)));
    for (const s of [1, -1]) {
      const sl = shadowed(new T.Mesh(new T.CylinderGeometry(0.025, 0.025, sleeve, 24), M.steel)); sl.rotation.z = R(90); sl.position.x = s * (shaft / 2 + sleeve / 2); grp.add(sl);
      const col = shadowed(new T.Mesh(new T.CylinderGeometry(0.038, 0.038, 0.025, 24), M.steel)); col.rotation.z = R(90); col.position.x = s * (shaft / 2 + 0.012); grp.add(col);
      const p = shadowed(new T.Mesh(plateGeo(plateR, plateW), plateMat)); p.position.x = s * (shaft / 2 + 0.03 + plateW / 2); grp.add(p);
      const clip = shadowed(new T.Mesh(new T.CylinderGeometry(0.033, 0.033, 0.03, 20), M.black)); clip.rotation.z = R(90); clip.position.x = s * (shaft / 2 + 0.05 + plateW); grp.add(clip);
    }
    g.add(grp); return grp;
  }
  function Dumbbell(g, plateMat = M.black, r = 0.07) {
    const grp = new T.Group();
    grp.add(shadowed(new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.15, 20), M.chrome)).rotateZ(R(90)));
    for (const s of [1, -1]) {
      const h = shadowed(new T.Mesh(cached("hex" + r, () => new T.CylinderGeometry(r, r, 0.06, 6)), plateMat)); h.rotation.z = R(90); h.rotation.x = R(30); h.position.x = s * 0.105; grp.add(h);
      const c = shadowed(new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.02, 16), M.steel)); c.rotation.z = R(90); c.position.x = s * 0.07; grp.add(c);
    }
    g.add(grp); return grp;
  }
  function Mat(g, z = 0, len = 1.9) { Box(g, 0.75, 0.016, len, M.mat, 0, 0.008, z); }
  function Tower(g, x, z, h = 2.2) {
    Box(g, 0.16, h, 0.16, M.frame, x, h / 2, z);
    Box(g, 0.05, h * 0.86, 0.17, M.black, x, h / 2, z);
    Box(g, 0.44, 0.04, 0.44, M.frame, x, 0.02, z);
    Box(g, 0.22, 0.05, 0.22, M.frame, x, h + 0.02, z);
  }
  function Pulley(g, x, y, z, axis = "x") {
    const grp = new T.Group(); grp.position.set(x, y, z);
    const wheel = shadowed(new T.Mesh(new T.TorusGeometry(0.042, 0.011, 10, 28), M.steel));
    const disc = shadowed(new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.012, 20), M.black)); disc.rotation.x = R(90);
    const bracket = shadowed(new T.Mesh(roundedBoxGeo(0.03, 0.11, 0.06, false), M.frame)); bracket.position.y = 0.02;
    grp.add(wheel, disc, bracket); if (axis === "x") grp.rotation.y = R(90);
    g.add(grp); return grp;
  }

  /* ---------- body ---------- */
  function Body(scene) {
    const g = new T.Group(); scene.add(g); this.g = g;
    const S = new T.SphereGeometry(1, 28, 20);
    const cyl = (rTop, rBot) => new T.CylinderGeometry(rTop, rBot, 1, 22, 1);
    const mk = (geo, mat) => { const m = shadowed(new T.Mesh(geo, mat)); g.add(m); return m; };
    const two = f => [f(), f()];
    this.pelvis = mk(S, M.shorts); this.abdomen = mk(S, M.shirt); this.chest = mk(S, M.shirt);
    this.core1 = mk(cyl(0.125, 0.128), M.shirt); this.core2 = mk(cyl(0.155, 0.128), M.shirt);
    this.trap = two(() => mk(cyl(0.06, 0.05), M.shirt));
    this.neck = mk(cyl(0.047, 0.056), M.skin);
    this.head = mk(S, M.skin); this.hair = mk(S, M.hair); this.nose = mk(S, M.skin); this.jaw = mk(S, M.skin);
    this.ear = two(() => mk(S, M.skin));
    this.delt = two(() => mk(S, M.shirt)); this.sleeve = two(() => mk(cyl(0.057, 0.064), M.shirt));
    this.ua = two(() => mk(cyl(0.041, 0.049), M.skin)); this.bic = two(() => mk(S, M.skin)); this.tri = two(() => mk(S, M.skin));
    this.elb = two(() => mk(S, M.skin)); this.fa = two(() => mk(cyl(0.03, 0.042), M.skin)); this.fore = two(() => mk(S, M.skin));
    this.hand = two(() => mk(S, M.skin)); this.thumb = two(() => mk(S, M.skin));
    this.shortLeg = two(() => mk(cyl(0.083, 0.096), M.shorts)); this.th = two(() => mk(cyl(0.055, 0.082), M.skin));
    this.quad = two(() => mk(S, M.skin)); this.ham = two(() => mk(S, M.skin)); this.knee = two(() => mk(S, M.skin));
    this.shin = two(() => mk(cyl(0.035, 0.05), M.skin)); this.calf = two(() => mk(S, M.skin));
    this.shoe = two(() => mk(S, M.shoe)); this.sole = two(() => mk(S, M.sole));
    const ov = () => { const m = new T.Mesh(S, M.hl); m.visible = false; g.add(m); return m; };
    this.ov = { chest: two(ov), abs: [ov()], obl: two(ov), lats: two(ov), back: [ov()], glutes: two(ov) };
    this.blob = new T.Mesh(new T.CircleGeometry(1, 40), M.shadow); this.blob.rotation.x = -Math.PI / 2; scene.add(this.blob);
  }

  function ik(A, Tg, l1, l2, pole) {
    const d = Tg.clone().sub(A); let dist = d.length(); const dir = d.normalize();
    dist = clamp(dist, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4);
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    let p = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (p.lengthSq() < 1e-6) p = (Math.abs(dir.y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1)).addScaledVector(dir, -dir.y);
    p.normalize();
    return [A.clone().addScaledVector(dir, a).addScaledVector(p, h), A.clone().addScaledVector(dir, dist)];
  }

  function solve(p) {
    const U = N(p.U); const F = p.F.clone().addScaledVector(U, -p.F.dot(U)).normalize();
    const U2 = N(p.U2 || U); const F2b = p.F2 || F; const F2 = F2b.clone().addScaledVector(U2, -F2b.dot(U2)).normalize();
    const S = new T.Vector3().crossVectors(U, F).normalize();
    const S2 = new T.Vector3().crossVectors(U2, F2).normalize();
    const P = p.P.clone();
    const Mid = P.clone().addScaledVector(U, 0.24);
    const C = Mid.clone().addScaledVector(U2, 0.26);
    const neckBase = Mid.clone().addScaledVector(U2, 0.29);
    const head = Mid.clone().addScaledVector(U2, 0.42).addScaledVector(F2, 0.02);
    if (head.y < 0.115) head.y = 0.115;
    const J = { P, M: Mid, C, U, F, S, U2, F2, S2, neckBase, head, sh: [], el: [], hand: [], hp: [], kn: [], an: [], heel: [], toe: [], ePole: [], kPole: [], tdir: [] };
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const sh = C.clone().addScaledVector(S2, 0.19 * s);
      const hp = P.clone().addScaledVector(S, 0.1 * s).addScaledVector(U, -0.04);
      J.sh.push(sh); J.hp.push(hp);
      const eP = p.ePole ? p.ePole[i] : F2.clone().negate();
      J.ePole.push(eP);
      if (p.elbows) { J.el.push(p.elbows[i].clone()); J.hand.push(p.hands[i].clone()); }
      else { const r = ik(sh, p.hands[i], 0.30, 0.30, eP); J.el.push(r[0]); J.hand.push(r[1]); }
      const kP = p.kPole ? p.kPole[i] : F.clone();
      J.kPole.push(kP);
      if (p.knees) { J.kn.push(p.knees[i].clone()); J.an.push(p.feet[i].clone()); }
      else { const r = ik(hp, p.feet[i], 0.44, 0.44, kP); J.kn.push(r[0]); J.an.push(r[1]); }
      let td;
      if (p.toe) td = N(p.toe[i]);
      else { const fh = V(F.x, 0, F.z); td = fh.lengthSq() > 0.25 ? fh.normalize() : V(-U.x, 0, -U.z).normalize(); }
      const toe = J.an[i].clone().addScaledVector(td, 0.18);
      if (toe.y < 0.035) toe.y = 0.035;
      J.tdir.push(td);
      J.toe.push(toe); J.heel.push(J.an[i].clone().addScaledVector(td, -0.06));
    }
    return J;
  }

  function flexSide(root, mid, end, pole) {
    const a = N(mid.clone().sub(root)); const f = end.clone().sub(mid);
    const b = f.addScaledVector(a, -f.dot(a));
    if (b.length() > 0.01) return b.normalize();
    const q = pole.clone().negate(); q.addScaledVector(a, -q.dot(a));
    return q.lengthSq() > 1e-6 ? q.normalize() : V(0, 0, 1);
  }
  const perpTo = (v, axis) => { const a = N(axis); const r = v.clone().addScaledVector(a, -v.dot(a)); return r.lengthSq() > 1e-8 ? r.normalize() : V(0, 1, 0); };

  function applyBody(B, J, hl) {
    const { P, C, U, F, S, U2, F2, S2 } = J;
    const on = k => hl.has(k), mat = k => (on(k) ? M.hl : M.skin);
    ell(B.pelvis, P.clone(), 0.165, 0.125, 0.115, S, U, F);
    ell(B.abdomen, P.clone().addScaledVector(U, 0.17), 0.145, 0.15, 0.104, S, U, F);
    ell(B.chest, C.clone().addScaledVector(U2, -0.1).addScaledVector(F2, 0.006), 0.195, 0.168, 0.116, S2, U2, F2);
    place(B.core1, P.clone().addScaledVector(U, 0.03), J.M, 1.16, 0.84, S);
    place(B.core2, J.M, C.clone().addScaledVector(U2, 0.01), 1.12, 0.74, S2);
    const nb = J.neckBase;
    for (let i = 0; i < 2; i++) place(B.trap[i], nb.clone().addScaledVector(U2, -0.035), J.sh[i].clone().addScaledVector(U2, 0.015));
    place(B.neck, nb.clone().addScaledVector(U2, -0.04), J.head.clone().addScaledVector(U2, -0.06).addScaledVector(F2, -0.01));
    ell(B.head, J.head, 0.09, 0.113, 0.103, S2, U2, F2);
    ell(B.hair, J.head.clone().addScaledVector(U2, 0.026).addScaledVector(F2, -0.02), 0.096, 0.098, 0.098, S2, U2, F2);
    ell(B.jaw, J.head.clone().addScaledVector(U2, -0.052).addScaledVector(F2, 0.03), 0.07, 0.05, 0.07, S2, U2, F2);
    ell(B.nose, J.head.clone().addScaledVector(F2, 0.1).addScaledVector(U2, -0.01), 0.016, 0.026, 0.02, S2, U2, F2);
    for (let i = 0; i < 2; i++) ell(B.ear[i], J.head.clone().addScaledVector(S2, (i ? -1 : 1) * 0.09).addScaledVector(F2, -0.008), 0.012, 0.03, 0.021, S2, U2, F2);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, sh = J.sh[i], el = J.el[i], hand = J.hand[i];
      const fdir = N(hand.clone().sub(el)), wrist = el.clone().lerp(hand, 0.84);
      sph(B.delt[i], sh.clone().addScaledVector(S2, 0.016 * s).addScaledVector(U2, 0.004), 0.074);
      B.delt[i].material = on("delt") ? M.hl : M.shirt;
      place(B.sleeve[i], sh, LV(sh, el, 0.42));
      place(B.ua[i], sh, el);
      const bend = flexSide(sh, el, hand, J.ePole[i]), axis = el.clone().sub(sh);
      ellAlong(B.bic[i], LV(sh, el, 0.56).addScaledVector(bend, 0.026), axis, bend, 0.036, 0.1, 0.037); B.bic[i].material = mat("bic");
      ellAlong(B.tri[i], LV(sh, el, 0.46).addScaledVector(bend, -0.028), axis, bend, 0.039, 0.115, 0.042); B.tri[i].material = mat("tri");
      sph(B.elb[i], el, 0.044);
      place(B.fa[i], el, wrist);
      ellAlong(B.fore[i], LV(el, wrist, 0.3).addScaledVector(bend, 0.008), fdir, bend, 0.045, 0.09, 0.046); B.fore[i].material = mat("fore");
      ellAlong(B.hand[i], hand.clone().addScaledVector(fdir, 0.005), fdir, bend, 0.03, 0.058, 0.043);
      ellAlong(B.thumb[i], hand.clone().addScaledVector(bend, 0.028).addScaledVector(fdir, -0.012), fdir, bend, 0.014, 0.03, 0.016);
      const hp = J.hp[i], kn = J.kn[i], an = J.an[i];
      place(B.shortLeg[i], hp, LV(hp, kn, 0.4));
      place(B.th[i], hp, kn);
      const lb = flexSide(hp, kn, an, J.kPole[i]), lax = kn.clone().sub(hp);
      ellAlong(B.quad[i], LV(hp, kn, 0.58).addScaledVector(lb, -0.032), lax, lb, 0.058, 0.165, 0.062); B.quad[i].material = mat("quads");
      ellAlong(B.ham[i], LV(hp, kn, 0.55).addScaledVector(lb, 0.032), lax, lb, 0.055, 0.15, 0.058); B.ham[i].material = mat("ham");
      sph(B.knee[i], kn, 0.052);
      place(B.shin[i], kn, an);
      const sax = an.clone().sub(kn), back = perpTo(J.tdir[i].clone().negate(), sax);
      ellAlong(B.calf[i], LV(kn, an, 0.3).addScaledVector(back, 0.028), sax, back, 0.045, 0.11, 0.05);
      const toe = J.toe[i], heel = J.heel[i], fax = toe.clone().sub(heel), up = perpTo(N(kn.clone().sub(an)), fax);
      const fc = LV(heel, toe, 0.5).addScaledVector(up, -0.012);
      ellAlong(B.shoe[i], fc, fax, up, 0.046, 0.128, 0.05);
      ellAlong(B.sole[i], fc.clone().addScaledVector(up, -0.03), fax, up, 0.016, 0.132, 0.053);
    }
    const ov = B.ov;
    for (const k in ov) for (const m of ov[k]) m.visible = on(k);
    if (on("chest")) [1, -1].forEach((s, i) => ell(ov.chest[i], C.clone().addScaledVector(U2, -0.075).addScaledVector(F2, 0.084).addScaledVector(S2, 0.086 * s), 0.09, 0.07, 0.046, S2, U2, F2));
    if (on("abs")) ell(ov.abs[0], P.clone().addScaledVector(U, 0.17).addScaledVector(F, 0.074), 0.07, 0.14, 0.042, S, U, F);
    if (on("obl")) [1, -1].forEach((s, i) => ell(ov.obl[i], P.clone().addScaledVector(U, 0.17).addScaledVector(S, 0.118 * s).addScaledVector(F, 0.02), 0.042, 0.12, 0.066, S, U, F));
    if (on("lats")) [1, -1].forEach((s, i) => ell(ov.lats[i], C.clone().addScaledVector(U2, -0.16).addScaledVector(S2, 0.13 * s).addScaledVector(F2, -0.06), 0.062, 0.15, 0.05, S2, U2, F2));
    if (on("back")) ell(ov.back[0], C.clone().addScaledVector(U2, -0.06).addScaledVector(F2, -0.088), 0.12, 0.1, 0.045, S2, U2, F2);
    if (on("glutes")) [1, -1].forEach((s, i) => ell(ov.glutes[i], P.clone().addScaledVector(F, -0.08).addScaledVector(S, 0.08 * s).addScaledVector(U, -0.03), 0.09, 0.092, 0.07, S, U, F));
    B.blob.position.set(P.x, 0.004, P.z); B.blob.scale.setScalar(0.5);
  }

  /* ---------- exercises ---------- */
  const EX = {};
  const def = (id, o) => { EX[id] = o; };
  const BENCH_P = V(0, 0.57, 0.25), LY_U = V(0, 0, -1), LY_F = V(0, 1, 0);
  function flatBench(g) {
    Box(g, 0.3, 0.08, 1.15, M.pad, 0, 0.43, -0.02);
    for (const z of [-0.45, 0.42]) { Box(g, 0.06, 0.39, 0.06, M.frame, 0, 0.195, z); Box(g, 0.38, 0.04, 0.06, M.frame, 0, 0.02, z); }
  }
  const benchLegs = { feet: sym(s => V(0.3 * s, 0.08, 0.74)), kPole: sym(s => V(0.3 * s, 1, 0.4)), toe: sym(s => V(0.15 * s, 0, 1)) };
  function seatBench(g, backDeg, seatZ = 0.08, P = V(0, 0.56, 0), U) {
    Box(g, 0.34, 0.08, 0.42, M.pad, 0, 0.44, seatZ);
    const F = V(0, Math.sin(R(90 - backDeg)) * 0 + U.z * -1, U.y); // perpendicular in YZ
    const c = P.clone().addScaledVector(U, 0.36).addScaledVector(N(V(0, -U.z, U.y)), -0.14);
    Box(g, 0.34, 0.07, 0.78, M.pad, c.x, c.y, c.z, backDeg, 0, 0);
    Box(g, 0.06, 0.4, 0.06, M.frame, 0, 0.2, seatZ); Box(g, 0.4, 0.04, 0.5, M.frame, 0, 0.02, seatZ - 0.05);
    return F;
  }
  const seatedLegs = { feet: sym(s => V(0.24 * s, 0.08, 0.55)), kPole: sym(() => V(0, 0.3, 1)), toe: sym(() => V(0, 0, 1)) };

  def("bench", {
    cam: [55, 16, 2.9, 0, 0.75, 0], hl: ["chest", "tri", "delt"],
    build(g) {
      for (const x of [-0.55, 0.55]) { Box(g, 0.06, 1.45, 0.06, M.frame, x, 0.725, -0.32); Box(g, 0.05, 0.05, 0.95, M.steel, x, 0.64, 0.05); Box(g, 0.07, 0.04, 0.09, M.frame, x, 1.2, -0.28); Box(g, 0.1, 0.03, 0.4, M.frame, x, 0.015, -0.32); }
      Box(g, 1.16, 0.05, 0.06, M.frame, 0, 1.42, -0.32);
      flatBench(g);
      const bar = Barbell(g, 1.9, 0.225, M.blue);
      return {
        pose(e) { const z = L(-0.235, -0.12, e), y = L(1.12, 0.7, e); return { P: BENCH_P, U: LY_U, F: LY_F, hands: sym(s => V(0.3 * s, y, z)), ePole: sym(s => V(s, -1.1, 0.35)), ...benchLegs }; },
        props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); }
      };
    }
  });

  def("incline", {
    cam: [55, 16, 2.8, 0, 0.85, 0], hl: ["chest", "delt", "tri"],
    build(g) {
      const a = 25, U = V(0, Math.sin(R(a)), -Math.cos(R(a))), F = V(0, Math.cos(R(a)), Math.sin(R(a)));
      Box(g, 0.32, 0.08, 0.42, M.pad, 0, 0.43, 0.36);
      const pc = V(0, 0.47, 0.15).addScaledVector(U, 0.45).addScaledVector(F, -0.04);
      Box(g, 0.32, 0.08, 0.9, M.pad, pc.x, pc.y, pc.z, a, 0, 0);
      Box(g, 0.06, 0.4, 0.06, M.frame, 0, 0.2, 0.3); Box(g, 0.06, 0.45, 0.06, M.frame, 0, 0.3, -0.35); Box(g, 0.4, 0.04, 1.1, M.frame, 0, 0.02, 0);
      const P = V(0, 0.582, 0.147), C = P.clone().addScaledVector(U, 0.5);
      const db = [Dumbbell(g), Dumbbell(g)];
      return {
        pose(e) {
          const hands = sym(s => {
            const sh = C.clone().addScaledVector(XAX, 0.19 * s);
            const top = sh.clone().addScaledVector(F, 0.57).addScaledVector(XAX, -0.07 * s);
            const bot = sh.clone().addScaledVector(XAX, 0.12 * s).addScaledVector(F, 0.03).addScaledVector(U, -0.07);
            return LV(top, bot, e);
          });
          return { P, U, F, hands, ePole: sym(s => V(0.9 * s, -0.9, -0.3)), feet: sym(s => V(0.3 * s, 0.08, 0.78)), kPole: sym(s => V(0.3 * s, 1, 0.5)), toe: sym(s => V(0.15 * s, 0, 1)) };
        },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], XAX)); }
      };
    }
  });

  def("fly", {
    cam: [22, 22, 3.3, 0, 0.95, 0], hl: ["chest", "delt"],
    build(g) {
      const U = dirFwd(-10), F = fwdOf(-10), P = V(0, 0.56, 0);
      seatBench(g, 80, 0.06, P, U);
      for (const s of [1, -1]) { Tower(g, 1.02 * s, -0.2); Pulley(g, 0.95 * s, 1.05, -0.2, "z"); }
      const cab = [Seg(g, 0.006, M.cable), Seg(g, 0.006, M.cable)], hdl = [Seg(g, 0.016, M.steel), Seg(g, 0.016, M.steel)];
      const C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) {
          const a = L(-12, 92, e);
          const hands = sym(s => C.clone().addScaledVector(XAX, 0.19 * s).addScaledVector(N(V(s * Math.sin(R(a)), -0.09, Math.cos(R(a)))), 0.55));
          return { P, U, F, hands, ePole: sym(s => V(0.3 * s, -1, -0.6)), ...seatedLegs };
        },
        props(J) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; place(cab[i], V(0.95 * s, 1.05, -0.2), J.hand[i]); place(hdl[i], J.hand[i].clone().add(V(0, -0.06, 0)), J.hand[i].clone().add(V(0, 0.06, 0))); } }
      };
    }
  });

  def("dips", {
    cam: [72, 10, 3.3, 0, 1.05, 0], hl: ["chest", "tri", "delt"],
    build(g) {
      for (const s of [1, -1]) { Cyl(g, 0.025, 0.6, M.steel, 0.26 * s, 1.15, 0, "z"); Box(g, 0.06, 1.15, 0.06, M.frame, 0.3 * s, 0.575, -0.28); Box(g, 0.04, 0.04, 0.3, M.frame, 0.28 * s, 1.15, -0.17); }
      Box(g, 0.7, 0.05, 0.7, M.frame, 0, 0.025, -0.3);
      const pad = Box(g, 0.42, 0.06, 0.24, M.pad, 0, 0.5, -0.3); const lever = Seg(g, 0.025, M.frame);
      return {
        pose(e) {
          const a = L(25, 35, e), U = dirFwd(a), F = fwdOf(a);
          const C = LV(V(0, 1.73, -0.02), V(0, 1.42, 0.06), e);
          const P = C.clone().addScaledVector(U, -0.5);
          return { P, U, F, hands: sym(s => V(0.26 * s, 1.15, 0)), ePole: sym(s => V(0.2 * s, 0.1, -1)), feet: sym(s => V(0.1 * s, P.y - 0.6, P.z - 0.32)), kPole: sym(() => V(0, -0.3, 1)), toe: sym(() => V(0, -0.4, -1)) };
        },
        props(J) { const k = LV(J.kn[0], J.kn[1], 0.5); pad.position.set(0, k.y - 0.085, k.z - 0.02); place(lever, pad.position, V(0, 0.2, -0.55)); }
      };
    }
  });

  def("ohext", {
    cam: [80, 10, 3.4, 0, 1.25, 0], hl: ["tri"],
    build(g) {
      Tower(g, 0, -0.85); Pulley(g, 0, 1.22, -0.78, "x");
      const cab = Seg(g, 0.006, M.cable), rope = [Seg(g, 0.014, M.black), Seg(g, 0.014, M.black)];
      const P = V(0, 0.96, 0), U = dirFwd(20), F = fwdOf(20);
      const C = P.clone().addScaledVector(U, 0.5);
      const dua = N(U.clone().multiplyScalar(0.9).addScaledVector(F, 0.42));
      const b = N(F.clone().negate().addScaledVector(dua, F.dot(dua)));
      return {
        pose(e) {
          const th = R(L(5, 140, e));
          const fd = dua.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
          const elbows = sym(s => C.clone().addScaledVector(dua, 0.3).add(V(0.12 * s, 0, 0)));
          const hands = elbows.map((el, i) => el.clone().addScaledVector(fd, 0.3).add(V(-0.06 * (i ? -1 : 1), 0, 0)));
          return { P, U, F, elbows, hands, feet: [V(0.13, 0.08, 0.32), V(-0.13, 0.08, -0.3)], kPole: sym(() => V(0, 0, 1)), toe: [V(0, 0, 1), V(0, -0.25, 1)] };
        },
        props(J) { const k = LV(J.hand[0], J.hand[1], 0.5).add(V(0, -0.02, -0.07)); place(cab, k, V(0, 1.22, -0.78)); place(rope[0], J.hand[0], k); place(rope[1], J.hand[1], k); }
      };
    }
  });

  def("pushdown", {
    cam: [70, 8, 3.0, 0, 1.25, 0.15], hl: ["tri"],
    build(g) {
      Tower(g, 0, 0.62, 2.25); Pulley(g, 0, 2.05, 0.52, "x");
      const cab = Seg(g, 0.006, M.cable), bar = new T.Group(); Cyl(bar, 0.015, 0.45, M.steel, 0, 0, 0, "x"); g.add(bar);
      const P = V(0, 0.99, 0), U = dirFwd(10), F = fwdOf(10), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) {
          const a = R(L(8, 105, e));
          const elbows = sym(s => C.clone().addScaledVector(U, -0.28).addScaledVector(F, 0.04).add(V(0.2 * s, 0, 0)));
          const hands = elbows.map((el, i) => el.clone().add(V(-0.05 * (i ? -1 : 1), -0.296 * Math.cos(a), 0.296 * Math.sin(a))));
          return { P, U, F, elbows, hands, feet: sym(s => V(0.15 * s, 0.08, 0.02)), kPole: sym(() => V(0, 0, 1)) };
        },
        props(J) { const c = LV(J.hand[0], J.hand[1], 0.5); setAxis(bar, c, XAX); place(cab, c, V(0, 2.05, 0.52)); }
      };
    }
  });

  def("skull", {
    cam: [80, 15, 2.7, 0, 0.7, -0.15], hl: ["tri"],
    build(g) {
      flatBench(g);
      const bar = Barbell(g, 1.2, 0.13, M.green, 0.04);
      const C = BENCH_P.clone().addScaledVector(LY_U, 0.5);
      const dua = V(0, Math.cos(R(35)), -Math.sin(R(35))), b = V(0, -Math.sin(R(35)), -Math.cos(R(35)));
      return {
        pose(e) {
          const th = R(L(5, 115, e)); const fd = dua.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
          const elbows = sym(s => C.clone().addScaledVector(dua, 0.3).add(V(0.15 * s, 0, 0)));
          const hands = elbows.map((el, i) => el.clone().addScaledVector(fd, 0.3).add(V(-0.03 * (i ? -1 : 1), 0, 0)));
          return { P: BENCH_P, U: LY_U, F: LY_F, elbows, hands, ...benchLegs };
        },
        props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); }
      };
    }
  });

  function pushPose(e, handX, pole, A0 = V(0, 0.17, -0.92)) {
    const cy = L(0.6, 0.21, e);
    const al = Math.asin(clamp((cy - A0.y) / 1.42, -1, 1));
    const U = V(0, Math.sin(al), Math.cos(al)), F = V(0, -Math.cos(al), Math.sin(al));
    const P = A0.clone().addScaledVector(U, 0.92);
    return { P, U, F, hands: sym(s => V(handX * s, 0.03, 0.45)), ePole: sym(s => V(pole[0] * s, pole[1], pole[2])), feet: sym(s => A0.clone().add(V(0.1 * s, 0, 0))), kPole: sym(() => V(0, -1, 0)), toe: sym(() => V(0, -0.95, 0.3)) };
  }
  def("cgpushup", { cam: [78, 15, 2.8, 0, 0.3, -0.2], hl: ["tri", "chest"], build(g) { Mat(g, -0.2); return { pose: e => pushPose(e, 0.11, [0.15, 0.5, -1]) }; } });
  def("pushup", { cam: [62, 18, 2.8, 0, 0.3, -0.2], hl: ["chest", "tri", "delt"], build(g) { Mat(g, -0.2); return { pose: e => pushPose(e, 0.3, [0.7, 0.6, -0.6]) }; } });

  def("walk", {
    cam: [70, 10, 3.2, 0, 1.0, 0], hl: [], mode: "walk", period: 1.2,
    build(g) {
      Box(g, 0.62, 0.1, 1.7, M.black, 0, 0.05, 0); for (const s of [1, -1]) { Box(g, 0.06, 0.14, 1.7, M.frame, 0.34 * s, 0.07, 0); Box(g, 0.05, 1.1, 0.05, M.frame, 0.32 * s, 0.6, 0.8); }
      Box(g, 0.68, 0.14, 0.22, M.frame, 0, 1.18, 0.82, -20, 0, 0);
      return {
        pose(e, t) {
          const ph = t * Math.PI * 2, U = dirFwd(5), F = fwdOf(5);
          const P = V(0, 1.07 + 0.015 * Math.cos(2 * ph), 0);
          const feet = [0, 1].map(i => { const q = ph + i * Math.PI; return V(i ? -0.11 : 0.11, 0.18 + 0.07 * Math.max(0, Math.cos(q)), 0.3 * Math.sin(q)); });
          const hands = [0, 1].map(i => { const q = ph + i * Math.PI; return V(i ? -0.25 : 0.25, 1.08, 0.05 - 0.22 * Math.sin(q)); });
          return { P, U, F, hands, ePole: sym(() => V(0, 0, -1)), feet, kPole: sym(() => V(0, 0, 1)), toe: sym(() => V(0, 0, 1)) };
        }
      };
    }
  });

  def("deadbug", {
    cam: [62, 28, 2.6, 0, 0.3, 0.15], hl: ["abs"], mode: "alt",
    build(g) {
      Mat(g, 0.1);
      const P = V(0, 0.12, 0.2), C = P.clone().addScaledVector(LY_U, 0.5);
      return {
        pose(e, t, side) {
          const hands = sym(s => { const up = C.clone().add(V(0.19 * s, 0.58, 0.02)), ext = C.clone().add(V(0.19 * s, 0.06, -0.56)); const me = (s === 1) === (side === 0); return me ? LV(up, ext, e) : up; });
          const feet = sym(s => { const bent = V(0.1 * s, 0.56, 0.66), ext = V(0.1 * s, 0.2, 1.1); const me = (s === -1) === (side === 0); return me ? LV(bent, ext, e) : bent; });
          return { P, U: LY_U, F: LY_F, hands, ePole: sym(() => V(0, 0, 1)), feet, kPole: sym(() => V(0, 1, -0.4)), toe: sym(() => V(0, 0.6, 0.8)) };
        }
      };
    }
  });

  def("sideplank", {
    cam: [-62, 15, 3.0, 0, 0.3, -0.1], hl: ["obl", "abs"], mode: "hold",
    build(g) {
      Mat(g, -0.1);
      const b = R(15.3), U = V(0, Math.sin(b), Math.cos(b)), F = V(-1, 0, 0), S = V(0, -Math.cos(b), Math.sin(b));
      return {
        pose(e) {
          const C = V(0, 0.533 + 0.008 * e, 0.55), P = C.clone().addScaledVector(U, -0.5);
          const shL = C.clone().addScaledVector(S, 0.19);
          const elL = V(0, 0.05, shL.z), hpL = P.clone().addScaledVector(S, 0.1).addScaledVector(U, -0.04), hpR = P.clone().addScaledVector(S, -0.1).addScaledVector(U, -0.04);
          const anL = hpL.clone().addScaledVector(U, -0.9);
          const shR = C.clone().addScaledVector(S, -0.19), handR = hpR.clone().addScaledVector(S, -0.07).add(V(-0.03, 0, 0));
          const elR = ik(shR, handR, 0.3, 0.3, V(1, 0.5, 0))[0];
          return { P, U, F, elbows: [elL, elR], hands: [V(-0.28, 0.04, shL.z + 0.02), handR], feet: [anL, anL.clone().addScaledVector(S, -0.1)], kPole: sym(() => V(-1, 0, 0)), toe: sym(() => V(-1, 0, 0.1)) };
        }
      };
    }
  });

  def("birddog", {
    cam: [68, 20, 2.8, 0, 0.35, 0.05], hl: ["abs", "glutes", "back"], mode: "alt",
    build(g) {
      Mat(g, 0.1);
      const U = V(0, Math.sin(R(8)), Math.cos(R(8))), F = V(0, -Math.cos(R(8)), Math.sin(R(8))), P = V(0, 0.495, 0.02), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e, t, side) {
          const hands = sym(s => { const sh = C.clone().add(V(0.19 * s, 0, 0)), base = V(0.19 * s, 0.02, sh.z + 0.02), ext = sh.clone().add(V(0, 0.03, 0.58)); const me = (s === 1) === (side === 0); return me ? LV(base, ext, e) : base; });
          const feet = sym(s => { const hp = P.clone().add(V(0.1 * s, 0, 0)).addScaledVector(U, -0.04), base = V(0.1 * s, 0.06, -0.45), ext = hp.clone().add(V(0, 0.03, -0.87)); const me = (s === -1) === (side === 0); return me ? LV(base, ext, e) : base; });
          return { P, U, F, hands, ePole: sym(() => V(0, 0, -1)), feet, kPole: sym(() => V(0, -1, 0.15)), toe: sym(() => V(0, -0.2, -1)) };
        }
      };
    }
  });

  def("legpress", {
    cam: [80, 15, 3.1, 0, 0.75, 0.35], hl: ["quads", "glutes"],
    build(g) {
      const U = V(0, Math.sin(R(40)), -Math.cos(R(40))), F = V(0, Math.cos(R(40)), Math.sin(R(40))), P = V(0, 0.55, 0), D = V(0, Math.SQRT1_2, Math.SQRT1_2), W = V(0, Math.SQRT1_2, -Math.SQRT1_2);
      Box(g, 0.9, 0.06, 1.75, M.frame, 0, 0.03, 0.35);
      for (const s of [1, -1]) {
        const a = V(0.36 * s, 0.32, 0.05), b = a.clone().addScaledVector(D, 1.35);
        Rod(g, 0.032, M.frame, a, b); Rod(g, 0.03, M.frame, b, V(b.x, 0.06, b.z)); Rod(g, 0.03, M.frame, a, V(a.x, 0.06, a.z));
      }
      const bc = P.clone().addScaledVector(U, 0.3).addScaledVector(F, -0.135); Box(g, 0.42, 0.07, 0.8, M.pad, bc.x, bc.y, bc.z, 40, 0, 0);
      Box(g, 0.42, 0.07, 0.4, M.pad, 0, 0.43, 0.06, 15, 0, 0); Box(g, 0.08, 0.4, 0.08, M.frame, 0, 0.2, 0);
      const sled = new T.Group(); g.add(sled);
      Box(sled, 0.66, 0.52, 0.035, M.steel, 0, 0, 0, -45, 0, 0);
      Box(sled, 0.8, 0.06, 0.1, M.frame, 0, -0.035, -0.035, -45, 0, 0);
      for (const s of [1, -1]) {
        const horn = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.22, 16), M.steel); horn.rotation.z = R(90); horn.position.set(0.5 * s, -0.06, -0.06); sled.add(horn);
        const pl = new T.Mesh(plateGeo(0.17, 0.05), M.black); pl.position.set(0.5 * s, -0.06, -0.06); sled.add(pl);
      }
      for (const s of [1, -1]) Cyl(g, 0.03, 0.08, M.steel, 0.3 * s, 0.5, 0.02, "z");
      return {
        pose(e) {
          const d = L(0.82, 0.4, e);
          const feet = sym(s => P.clone().add(V(0.16 * s, 0, 0)).addScaledVector(U, -0.04).addScaledVector(D, d));
          return { P, U, F, hands: sym(s => V(0.3 * s, 0.5, 0.06)), ePole: sym(() => V(0, -1, 0)), feet, kPole: sym(s => V(0.3 * s, 0.77, 0.64)), toe: sym(() => W) };
        },
        props(J) { sled.position.copy(LV(J.an[0], J.an[1], 0.5).addScaledVector(D, 0.07).addScaledVector(W, 0.06)); }
      };
    }
  });

  def("rdl", {
    cam: [85, 10, 3.0, 0, 0.85, 0], hl: ["ham", "glutes"],
    build(g) {
      const db = [Dumbbell(g), Dumbbell(g)];
      return {
        pose(e) {
          const a = L(0, 55, e), U = dirFwd(a), F = fwdOf(a), P = LV(V(0, 0.99, 0), V(0, 0.9, -0.17), e), C = P.clone().addScaledVector(U, 0.5);
          return { P, U, F, hands: sym(s => C.clone().add(V(0.2 * s, -0.575, 0.03))), ePole: sym(() => V(0, 0, -1)), feet: sym(s => V(0.13 * s, 0.08, 0.02)), kPole: sym(() => V(0, 0, 1)), toe: sym(() => V(0, 0, 1)) };
        },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], XAX)); }
      };
    }
  });

  /* Seated leg curl / leg extension machine: seat, back pad the torso rests on, knee-axis cam,
     lever with an ankle roller, thigh hold-down roller on a post, weight stack behind. */
  const LM = { P: V(0, 0.6, 0.02), knee: 0.44, hipY: 0.56, pivot: V(0.3, 0.56, 0.44) };
  function legMachine(g, lean, thighRoller) {
    const U = dirFwd(lean), F = fwdOf(lean);
    Box(g, 0.62, 0.04, 1.25, M.frame, 0, 0.02, -0.05);
    Box(g, 0.42, 0.08, 0.46, M.pad, 0, 0.46, 0.17);
    Box(g, 0.08, 0.42, 0.08, M.frame, 0, 0.23, 0.12);
    const bc = LM.P.clone().addScaledVector(U, 0.34).addScaledVector(F, -0.152);
    Box(g, 0.42, 0.64, 0.07, M.pad, 0, bc.y, bc.z, lean, 0, 0);
    Rod(g, 0.025, M.frame, V(0, 0.3, 0.12), V(0, bc.y - 0.1, bc.z - 0.06));
    Tower(g, 0, -0.62, 1.3);
    Rod(g, 0.03, M.frame, V(0.3, 0.06, -0.55), V(0.3, 0.06, 0.44)); Rod(g, 0.03, M.frame, V(0.3, 0.06, 0.44), LM.pivot);
    const cam = Cyl(g, 0.075, 0.05, M.steel, LM.pivot.x + 0.02, LM.pivot.y, LM.pivot.z, "x"); cam.material = M.frame;
    Cyl(g, 0.02, 0.07, M.steel, LM.pivot.x + 0.06, LM.pivot.y, LM.pivot.z, "x");
    for (const s of [1, -1]) { Rod(g, 0.02, M.frame, V(0.24 * s, 0.46, 0.05), V(0.27 * s, 0.52, 0.06)); Cyl(g, 0.022, 0.12, M.pad, 0.27 * s, 0.57, 0.06, "y"); }
    if (thighRoller) { Rod(g, 0.025, M.frame, V(0.3, 0.06, 0.34), V(0.3, 0.69, 0.34)); Rod(g, 0.022, M.frame, V(0.3, 0.69, 0.34), V(0.22, 0.69, 0.34)); Cyl(g, 0.055, 0.42, M.pad, 0, 0.69, 0.34, "x"); }
    const roller = Cyl(g, 0.055, 0.44, M.pad, 0, 0, 0, "x");
    const lever = Seg(g, 0.022, M.frame), cross = Seg(g, 0.018, M.steel);
    return { U, F, roller, lever, cross };
  }
  function legMachinePose(m, th, side) {
    const d = V(0, -Math.sin(th), Math.cos(th)), ant = V(0, Math.cos(th), Math.sin(th));
    const knees = sym(s => V(0.1 * s, LM.hipY, LM.knee));
    const feet = knees.map(k => k.clone().addScaledVector(d, 0.44));
    const off = d.clone().multiplyScalar(-0.03).addScaledVector(side === "back" ? ant.clone().negate() : ant, 0.072);
    const shY = LM.P.clone().addScaledVector(m.U, 0.5);
    return { pose: { P: LM.P, U: m.U, F: m.F, hands: sym(s => V(0.27 * s, 0.57, 0.06)), ePole: sym(s => V(0.4 * s, 0, -1)), knees, feet, toe: sym(() => ant) }, off, shY };
  }
  function legMachineProps(m, J, off) {
    const c = LV(J.an[0], J.an[1], 0.5).add(off); m.roller.position.copy(c);
    const end = V(LM.pivot.x, c.y, c.z); place(m.lever, LM.pivot, end); place(m.cross, end, V(0.22, c.y, c.z));
  }
  def("legcurl", {
    cam: [90, 10, 3.1, 0, 0.6, 0.2], hl: ["ham"],
    build(g) {
      const m = legMachine(g, 4, true); let off = V(0, 0, 0);
      return {
        pose(e) { const r = legMachinePose(m, R(L(105, 15, e)), "back"); off = r.off; return r.pose; },
        props(J) { legMachineProps(m, J, off); }
      };
    }
  });
  def("legext", {
    cam: [90, 10, 3.1, 0, 0.6, 0.2], hl: ["quads"],
    build(g) {
      const m = legMachine(g, -8, false); let off = V(0, 0, 0);
      return {
        pose(e) { const r = legMachinePose(m, R(L(5, 95, e)), "front"); off = r.off; return r.pose; },
        props(J) { legMachineProps(m, J, off); }
      };
    }
  });

  def("ohpress", {
    cam: [30, 10, 3.0, 0, 1.05, 0], hl: ["delt", "tri"],
    build(g) {
      const P = V(0, 0.56, 0), U = dirFwd(-10), F = fwdOf(-10); seatBench(g, 80, 0.08, P, U);
      const C = P.clone().addScaledVector(U, 0.5); const db = [Dumbbell(g), Dumbbell(g)];
      return {
        pose(e) { return { P, U, F, hands: sym(s => LV(C.clone().add(V(0.16 * s, 0.573, 0.027)), C.clone().add(V(0.33 * s, 0.088, 0.067)), e)), ePole: sym(s => V(0.6 * s, -1, 0.25)), ...seatedLegs }; },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], XAX)); }
      };
    }
  });

  def("latraise", {
    cam: [0, 8, 3.3, 0, 1.15, 0], hl: ["delt"],
    build(g) {
      Tower(g, 0.66, 0.12); Pulley(g, 0.58, 0.2, 0.12, "z");
      const cab = Seg(g, 0.006, M.cable), hdl = Seg(g, 0.016, M.steel);
      const P = V(0, 0.99, 0), U = V(0, 1, 0), F = V(0, 0, 1), shR = V(-0.19, 1.49, 0);
      return {
        pose(e) {
          const a = R(L(92, -10, e)); const hR = shR.clone().addScaledVector(N(V(-Math.sin(a), -Math.cos(a), 0.42)), 0.57);
          return { P, U, F, hands: [V(0.55, 1.2, 0.1), hR], ePole: [V(0, -1, -0.5), V(-1, 0.25, -0.35)], feet: sym(s => V(0.14 * s, 0.08, 0)), kPole: sym(() => V(0, 0, 1)) };
        },
        props(J) { place(cab, V(0.58, 0.2, 0.12), J.hand[1]); place(hdl, J.hand[1].clone().add(V(0, -0.06, 0)), J.hand[1].clone().add(V(0, 0.06, 0))); }
      };
    }
  });

  def("cablecrunch", {
    cam: [80, 10, 3.0, 0, 0.8, 0.2], hl: ["abs"],
    build(g) {
      Tower(g, 0, 0.72, 2.3); Pulley(g, 0, 2.15, 0.62, "x"); Box(g, 0.5, 0.03, 0.6, M.mat, 0, 0.015, -0.2);
      const cab = Seg(g, 0.006, M.cable), rope = [Seg(g, 0.014, M.black), Seg(g, 0.014, M.black)];
      const P = V(0, 0.5, -0.02);
      return {
        pose(e) {
          const a1 = L(40, 15, e), a2 = L(100, 25, e), U = dirFwd(a1), F = fwdOf(a1), U2 = dirFwd(a2), F2 = fwdOf(a2);
          const Mid = P.clone().addScaledVector(U, 0.24), head = Mid.clone().addScaledVector(U2, 0.42);
          const S2 = new T.Vector3().crossVectors(U2, F2).normalize();
          const hands = sym(s => head.clone().addScaledVector(S2, 0.12 * s).addScaledVector(F2, 0.07));
          return { P, U, F, U2, F2, hands, ePole: sym(s => V(0.3 * s, -1, 0.4)), feet: sym(s => V(0.12 * s, 0.06, -0.44)), kPole: sym(() => V(0, -1, 0.6)), toe: sym(() => V(0, -0.2, -1)) };
        },
        props(J) { const k = LV(J.hand[0], J.hand[1], 0.5).addScaledVector(J.F2, 0.05); place(cab, k, V(0, 2.15, 0.62)); place(rope[0], J.hand[0], k); place(rope[1], J.hand[1], k); }
      };
    }
  });

  def("pulldown", {
    cam: [150, 12, 3.3, 0, 1.15, 0], hl: ["lats", "back", "bic"],
    build(g) {
      Box(g, 0.14, 2.4, 0.14, M.frame, 0, 1.2, 0.55); Box(g, 0.1, 0.1, 0.6, M.frame, 0, 2.3, 0.27); Cyl(g, 0.06, 0.5, M.pad, 0, 0.74, 0.32, "x");
      Box(g, 0.4, 0.08, 0.4, M.pad, 0, 0.45, 0.05); Box(g, 0.08, 0.42, 0.08, M.frame, 0, 0.21, 0.2);
      const cab = Seg(g, 0.006, M.cable), bar = new T.Group(); Cyl(bar, 0.016, 1.0, M.steel, 0, 0, 0, "x");
      for (const s of [1, -1]) { const m = Seg(bar, 0.016, M.steel); place(m, V(0.5 * s, 0, 0), V(0.6 * s, -0.07, 0)); } g.add(bar);
      const P = V(0, 0.56, 0), U = dirFwd(-15), F = fwdOf(-15);
      return {
        pose(e) { return { P, U, F, hands: sym(s => LV(V(0.38 * s, 1.12, 0.06), V(0.38 * s, 1.57, -0.02), e)), ePole: sym(s => V(0.6 * s, -1, -0.5)), feet: sym(s => V(0.2 * s, 0.08, 0.45)), kPole: sym(() => V(0, 0.4, 1)) }; },
        props(J) { const c = LV(J.hand[0], J.hand[1], 0.5); setAxis(bar, c, XAX); place(cab, c, V(0, 2.25, 0.02)); }
      };
    }
  });

  def("csrow", {
    cam: [105, 15, 3.0, 0, 0.8, 0.2], hl: ["back", "lats"],
    build(g) {
      const U = dirFwd(45), F = fwdOf(45), P = V(0, 0.66, -0.05), C = P.clone().addScaledVector(U, 0.5);
      const pc = C.clone().addScaledVector(F, 0.15).addScaledVector(U, -0.08); Box(g, 0.36, 0.5, 0.07, M.pad, pc.x, pc.y, pc.z, 45, 0, 0);
      Box(g, 0.36, 0.07, 0.35, M.pad, 0, 0.56, -0.1); Box(g, 0.08, 0.52, 0.08, M.frame, 0, 0.26, -0.1); Box(g, 0.08, 0.9, 0.08, M.frame, 0, 0.45, 0.55);
      Box(g, 0.5, 0.04, 1.0, M.frame, 0, 0.02, 0.2);
      const lev = [Seg(g, 0.022, M.frame), Seg(g, 0.022, M.frame)], hdl = [Seg(g, 0.018, M.steel), Seg(g, 0.018, M.steel)];
      return {
        pose(e) {
          const hands = sym(s => LV(V(0.23 * s, 0.74, 0.2), C.clone().add(V(0.2 * s, -0.497, 0.298)), e));
          return { P, U, F, hands, ePole: sym(s => V(0.3 * s, 0.6, -1)), feet: sym(s => V(0.15 * s, 0.08, 0.32)), kPole: sym(() => V(0, 0.2, 1)) };
        },
        props(J) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; place(lev[i], V(0.3 * s, 1.35, 0.85), J.hand[i]); place(hdl[i], J.hand[i].clone().add(V(0, -0.07, 0)), J.hand[i].clone().add(V(0, 0.07, 0))); } }
      };
    }
  });

  def("cablerow", {
    cam: [90, 12, 3.1, 0, 0.65, 0.35], hl: ["lats", "back", "bic"],
    build(g) {
      Box(g, 0.36, 0.08, 1.3, M.pad, 0, 0.38, 0.05); Box(g, 0.5, 0.3, 0.05, M.frame, 0, 0.25, 0.82, 20, 0, 0); Box(g, 0.14, 1.0, 0.14, M.frame, 0, 0.5, 1.22); Pulley(g, 0, 0.32, 1.12, "x");
      Box(g, 0.06, 0.34, 0.06, M.frame, 0, 0.17, -0.4); Box(g, 0.06, 0.34, 0.06, M.frame, 0, 0.17, 0.5);
      const cab = Seg(g, 0.006, M.cable), v = [Seg(g, 0.014, M.steel), Seg(g, 0.014, M.steel), Seg(g, 0.014, M.steel)];
      const P = V(0, 0.5, 0);
      return {
        pose(e) {
          const a = L(-8, 25, e), U = dirFwd(a), F = fwdOf(a);
          return { P, U, F, hands: sym(s => LV(V(0.08 * s, 0.8, 0.16), V(0.08 * s, 0.81, 0.75), e)), ePole: sym(s => V(0.3 * s, 0, -1)), feet: sym(s => V(0.13 * s, 0.32, 0.74)), kPole: sym(() => V(0, 1, 0.2)), toe: sym(() => V(0, 0.6, 0.8)) };
        },
        props(J) { const tip = LV(J.hand[0], J.hand[1], 0.5).add(V(0, 0, 0.09)); place(v[0], J.hand[0], J.hand[1]); place(v[1], J.hand[0], tip); place(v[2], J.hand[1], tip); place(cab, tip, V(0, 0.32, 1.12)); }
      };
    }
  });

  def("revfly", {
    cam: [165, 18, 3.0, 0, 1.05, 0], hl: ["delt", "back"],
    build(g) {
      Box(g, 0.32, 0.5, 0.08, M.pad, 0, 1.0, 0.17); Box(g, 0.38, 0.08, 0.38, M.pad, 0, 0.45, 0); Box(g, 0.1, 1.9, 0.1, M.frame, 0, 0.95, 0.75); Box(g, 0.08, 0.42, 0.08, M.frame, 0, 0.21, 0.05);
      Box(g, 0.06, 0.06, 0.6, M.frame, 0, 1.0, 0.45);
      const hdl = [Seg(g, 0.018, M.steel), Seg(g, 0.018, M.steel)];
      const P = V(0, 0.56, 0), U = V(0, 1, 0), F = V(0, 0, 1), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) { const a = R(L(95, -8, e)); return { P, U, F, hands: sym(s => C.clone().add(V(0.19 * s, 0, 0)).addScaledVector(N(V(s * Math.sin(a), -0.06, Math.cos(a))), 0.56)), ePole: sym(s => V(0.4 * s, -1, 0)), feet: sym(s => V(0.2 * s, 0.08, 0.42)), kPole: sym(() => V(0, 0.3, 1)) }; },
        props(J) { hdl.forEach((h, i) => place(h, J.hand[i].clone().add(V(0, -0.07, 0)), J.hand[i].clone().add(V(0, 0.07, 0)))); }
      };
    }
  });

  def("inclinecurl", {
    cam: [75, 10, 2.8, 0, 0.72, -0.1], hl: ["bic"],
    build(g) {
      const U = dirFwd(-35), F = fwdOf(-35), P = V(0, 0.56, 0), C = P.clone().addScaledVector(U, 0.5);
      Box(g, 0.32, 0.08, 0.4, M.pad, 0, 0.45, 0.1); const bc = P.clone().addScaledVector(U, 0.32).addScaledVector(F, -0.14); Box(g, 0.32, 0.07, 0.85, M.pad, bc.x, bc.y, bc.z, 55, 0, 0);
      Box(g, 0.06, 0.42, 0.06, M.frame, 0, 0.21, 0.1); Box(g, 0.06, 0.6, 0.06, M.frame, 0, 0.3, -0.45); Box(g, 0.4, 0.04, 1.0, M.frame, 0, 0.02, -0.1);
      const db = [Dumbbell(g), Dumbbell(g)];
      return {
        pose(e) {
          const a = R(L(128, 5, e)); const elbows = sym(s => C.clone().add(V(0.21 * s, -0.3, 0)));
          return { P, U, F, elbows, hands: elbows.map(el => el.clone().add(V(0, -0.3 * Math.cos(a), 0.3 * Math.sin(a)))), ...seatedLegs };
        },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], XAX)); }
      };
    }
  });

  def("preacher", {
    cam: [80, 10, 2.6, 0, 0.9, 0.25], hl: ["bic"],
    build(g) {
      const U = dirFwd(15), F = fwdOf(15), P = V(0, 0.62, 0), C = P.clone().addScaledVector(U, 0.5);
      const ua = V(0, -Math.SQRT1_2, Math.SQRT1_2), nrm = V(0, Math.SQRT1_2, Math.SQRT1_2);
      const elbows = sym(s => C.clone().add(V(0.17 * s, 0, 0)).addScaledVector(ua, 0.3));
      const pc = LV(C, elbows[0].clone().setX(0), 0.5).addScaledVector(nrm, -0.085); Box(g, 0.5, 0.42, 0.07, M.pad, pc.x, pc.y, pc.z, -45, 0, 0);
      Box(g, 0.06, 0.9, 0.06, M.frame, 0, 0.45, 0.3); Box(g, 0.38, 0.08, 0.35, M.pad, 0, 0.52, -0.02); Box(g, 0.08, 0.48, 0.08, M.frame, 0, 0.24, -0.02); Box(g, 0.5, 0.04, 0.8, M.frame, 0, 0.02, 0.1);
      const bar = Barbell(g, 0.95, 0.11, M.green, 0.04);
      return {
        pose(e) { const b = R(L(-78, 32, e)); const fd = V(0, -Math.sin(b), Math.cos(b)); return { P, U, F, elbows, hands: elbows.map((el, i) => el.clone().addScaledVector(fd, 0.3).add(V(-0.02 * (i ? -1 : 1), 0, 0))), feet: sym(s => V(0.2 * s, 0.08, 0.4)), kPole: sym(() => V(0, 0.3, 1)) }; },
        props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); }
      };
    }
  });

  def("hammer", {
    cam: [50, 8, 3.0, 0, 1.15, 0], hl: ["bic", "fore"],
    build(g) {
      const db = [Dumbbell(g), Dumbbell(g)]; let ax = V(0, 0, 1);
      const P = V(0, 0.99, 0), U = V(0, 1, 0), F = V(0, 0, 1);
      return {
        pose(e) {
          const a = R(L(130, 5, e)); ax = V(0, Math.sin(a), Math.cos(a));
          const elbows = sym(s => V(0.21 * s, 1.19, 0.02));
          return { P, U, F, elbows, hands: elbows.map(el => el.clone().add(V(0, -0.3 * Math.cos(a), 0.3 * Math.sin(a)))), feet: sym(s => V(0.14 * s, 0.08, 0)), kPole: sym(() => V(0, 0, 1)) };
        },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], ax)); }
      };
    }
  });

  def("kneeraise", {
    cam: [80, 8, 3.2, 0, 1.0, 0.1], hl: ["abs"],
    build(g) {
      Box(g, 0.4, 0.7, 0.07, M.pad, 0, 1.15, -0.2);
      for (const s of [1, -1]) { Box(g, 0.12, 0.06, 0.42, M.pad, 0.25 * s, 1.24, 0.08); Box(g, 0.06, 1.6, 0.06, M.frame, 0.32 * s, 0.8, -0.24); Cyl(g, 0.02, 0.12, M.steel, 0.25 * s, 1.33, 0.27, "y"); Box(g, 0.06, 0.06, 0.6, M.frame, 0.32 * s, 0.03, -0.05); }
      const P = V(0, 1.1, -0.06), U = V(0, 1, 0), F = V(0, 0, 1);
      return { pose(e) { return { P, U, F, elbows: sym(s => V(0.25 * s, 1.3, -0.05)), hands: sym(s => V(0.25 * s, 1.31, 0.25)), feet: sym(s => LV(V(0.1 * s, 0.7, 0.46), V(0.1 * s, 0.22, -0.02), e)), kPole: sym(() => V(0, 0.3, 1)), toe: sym(() => V(0, -0.3, 1)) }; } };
    }
  });

  def("splitsquat", {
    cam: [85, 10, 3.0, 0, 0.6, 0], hl: ["quads", "glutes"],
    build(g) {
      return {
        pose(e) {
          const P = LV(V(0, 0.88, 0), V(0, 0.52, -0.05), e);
          return { P, U: V(0, 1, 0), F: V(0, 0, 1), hands: sym(s => V(0.2 * s, P.y + 0.04, P.z + 0.02)), ePole: sym(s => V(s, 0, -0.6)), feet: [V(0.12, 0.08, 0.4), V(-0.12, 0.16, -0.5)], kPole: [V(0, 0, 1), V(0, -1, 0.6)], toe: [V(0, 0, 1), V(0, -0.75, 0.66)] };
        }
      };
    }
  });

  def("bridge", {
    cam: [75, 12, 2.7, 0, 0.2, 0], hl: ["glutes", "ham"],
    build(g) {
      Mat(g, 0);
      const C0 = V(0, 0.125, -0.36);
      return {
        pose(e) {
          const P = LV(V(0, 0.36, 0.1), V(0, 0.12, 0.15), e);
          const U2 = N(LV(V(0, -0.3, -1), V(0, 0, -1), e)); const Mt = C0.clone().addScaledVector(U2, -0.26);
          const U = N(Mt.clone().sub(P)); const F = V(0, -U.z, U.y), F2 = V(0, -U2.z, U2.y);
          return { P, U, F, U2, F2, hands: sym(s => V(0.3 * s, 0.04, 0.05)), ePole: sym(s => V(s, 0.2, 0)), feet: sym(s => V(0.14 * s, 0.08, 0.44)), kPole: sym(() => V(0, 1, 0.3)), toe: sym(() => V(0, 0, 1)) };
        }
      };
    }
  });

  def("plank", {
    cam: [75, 14, 2.8, 0, 0.25, 0], hl: ["abs"], mode: "hold",
    build(g) {
      Mat(g, 0);
      const al = R(9), U = V(0, Math.sin(al), Math.cos(al)), F = V(0, -Math.cos(al), Math.sin(al)), A0 = V(0, 0.15, -0.8);
      return {
        pose(e) {
          const P = A0.clone().addScaledVector(U, 0.92).add(V(0, 0.006 * e, 0));
          return { P, U, F, elbows: sym(s => V(0.19 * s, 0.05, 0.6)), hands: sym(s => V(0.11 * s, 0.04, 0.88)), feet: sym(s => A0.clone().add(V(0.1 * s, 0, 0))), kPole: sym(() => V(0, -1, 0)), toe: sym(() => V(0, -0.95, 0.3)) };
        }
      };
    }
  });

  def("march", {
    cam: [35, 8, 3.8, 0, 1.0, 0], hl: [], mode: "walk", period: 1.0,
    build(g) {
      Mat(g, 0, 1.2);
      return {
        pose(e, t) {
          const ph = t * Math.PI * 2, P = V(0, 1.0 + 0.012 * Math.cos(2 * ph), 0);
          const feet = [0, 1].map(i => { const l = Math.max(0, Math.sin(ph + i * Math.PI)); return LV(V(i ? -0.11 : 0.11, 0.08, 0), V(i ? -0.11 : 0.11, 0.5, 0.2), ss(l)); });
          const hands = [0, 1].map(i => { const q = Math.sin(ph + i * Math.PI); return V(i ? -0.25 : 0.25, 1.1 + 0.12 * Math.max(0, -q), 0.08 - 0.2 * q); });
          return { P, U: V(0, 1, 0), F: V(0, 0, 1), hands, ePole: sym(() => V(0, -0.4, -1)), feet, kPole: sym(() => V(0, 0.3, 1)), toe: sym(() => V(0, -0.2, 1)) };
        }
      };
    }
  });

  def("jacks", {
    cam: [0, 8, 4.0, 0, 1.05, 0], hl: [], mode: "walk", period: 1.8,
    build(g) {
      Mat(g, 0, 1.2);
      return {
        pose(e, t) {
          const side = t < 0.5 ? 0 : 1, u = Math.sin(Math.PI * ((t % 0.5) * 2)), P = V(0, 1.0 - 0.03 * u, 0);
          const feet = [0, 1].map(i => V(i ? -0.11 : 0.11, 0.08, 0).add(V(i === side ? (i ? -0.32 : 0.32) * u : 0, 0, 0)));
          const hands = sym(s => LV(V(0.27 * s, 0.93, 0.03), V(0.3 * s, 2.05, 0.02), u));
          return { P, U: V(0, 1, 0), F: V(0, 0, 1), hands, ePole: sym(s => V(s, 0, -0.3)), feet, kPole: sym(() => V(0, 0, 1)), toe: sym(s => V(0.15 * s, 0, 1)) };
        }
      };
    }
  });

  /* ---------- substitutes (when equipment is busy or missing) ---------- */
  const NZ = V(0, 0, 1);
  function dbPair(g) { return [Dumbbell(g), Dumbbell(g)]; }
  function curlArms(e, x, elY = 1.19) {
    const a = R(L(130, 5, e)); const elbows = sym(s => V(0.21 * s, elY, 0.02));
    return { a, elbows, hands: elbows.map((el, i) => el.clone().add(V((i ? 1 : -1) * (0.21 - x), -0.3 * Math.cos(a), 0.3 * Math.sin(a)))) };
  }
  const standLegs = { feet: sym(s => V(0.14 * s, 0.08, 0)), kPole: sym(() => V(0, 0, 1)) };
  const STAND = { P: V(0, 0.99, 0), U: V(0, 1, 0), F: V(0, 0, 1) };

  // Chest
  def("dbbench", {
    cam: [55, 16, 3.1, 0, 0.65, 0], hl: ["chest", "tri", "delt"],
    build(g) {
      flatBench(g); const db = dbPair(g);
      return {
        pose(e) { const z = L(-0.24, -0.15, e), y = L(1.12, 0.68, e), x = L(0.15, 0.33, e); return { P: BENCH_P, U: LY_U, F: LY_F, hands: sym(s => V(x * s, y, z)), ePole: sym(s => V(s, -1.1, 0.35)), ...benchLegs }; },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], XAX)); }
      };
    }
  });

  function machinePress(id, incline) {
    def(id, {
      cam: [40, 12, 3.5, 0, 1.0, 0.1], hl: incline ? ["chest", "delt", "tri"] : ["chest", "tri", "delt"],
      build(g) {
        const P = V(0, 0.56, 0), U = dirFwd(-10), F = fwdOf(-10); seatBench(g, 80, 0.06, P, U);
        const C = P.clone().addScaledVector(U, 0.5), dir = N(F.clone().multiplyScalar(Math.cos(R(incline))).addScaledVector(U, Math.sin(R(incline))));
        for (const s of [1, -1]) { Box(g, 0.07, 1.65, 0.07, M.frame, 0.4 * s, 0.825, -0.34); }
        Box(g, 0.87, 0.07, 0.07, M.frame, 0, 1.66, -0.34); Box(g, 0.9, 0.04, 0.7, M.frame, 0, 0.02, -0.1);
        const lev = [Seg(g, 0.026, M.frame), Seg(g, 0.026, M.frame)], hdl = [Seg(g, 0.02, M.pad), Seg(g, 0.02, M.pad)];
        return {
          pose(e) {
            const hands = sym(s => { const sh = C.clone().add(V(0.19 * s, 0, 0)); return LV(sh.clone().addScaledVector(dir, 0.55).add(V(-0.04 * s, 0, 0)), sh.clone().add(V(0.13 * s, 0, 0)).addScaledVector(dir, 0.03).addScaledVector(U, -0.06), e); });
            return { P, U, F, hands, ePole: sym(s => V(0.8 * s, -0.8, -0.4)), ...seatedLegs };
          },
          props(J) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; place(lev[i], V(0.4 * s, 1.6, -0.34), J.hand[i].clone().add(V(0.04 * s, 0.07, 0))); place(hdl[i], J.hand[i].clone().add(V(0, -0.07, 0)), J.hand[i].clone().add(V(0, 0.07, 0))); } }
        };
      }
    });
  }
  machinePress("machinepress", 0);
  machinePress("inclinemachine", 28);

  def("inclinebb", {
    cam: [55, 16, 3.4, 0, 0.9, -0.05], hl: ["chest", "delt", "tri"],
    build(g) {
      const a = 25, U = V(0, Math.sin(R(a)), -Math.cos(R(a))), F = V(0, Math.cos(R(a)), Math.sin(R(a)));
      Box(g, 0.32, 0.08, 0.42, M.pad, 0, 0.43, 0.36);
      const pc = V(0, 0.47, 0.15).addScaledVector(U, 0.45).addScaledVector(F, -0.04); Box(g, 0.32, 0.08, 0.9, M.pad, pc.x, pc.y, pc.z, a, 0, 0);
      Box(g, 0.4, 0.04, 1.1, M.frame, 0, 0.02, 0); Box(g, 0.06, 0.4, 0.06, M.frame, 0, 0.2, 0.3);
      for (const s of [1, -1]) { Box(g, 0.06, 1.55, 0.06, M.frame, 0.56 * s, 0.775, -0.5); Box(g, 0.07, 0.04, 0.1, M.frame, 0.56 * s, 1.32, -0.45); }
      const P = V(0, 0.582, 0.147), C = P.clone().addScaledVector(U, 0.5); const bar = Barbell(g, 1.9, 0.2, M.blue);
      return {
        pose(e) { const hands = sym(s => LV(C.clone().add(V(0.3 * s, 0, 0)).addScaledVector(F, 0.55), C.clone().add(V(0.3 * s, 0, 0)).addScaledVector(F, 0.17).addScaledVector(U, -0.04), e)); return { P, U, F, hands, ePole: sym(s => V(0.9 * s, -0.9, -0.3)), feet: sym(s => V(0.3 * s, 0.08, 0.78)), kPole: sym(s => V(0.3 * s, 1, 0.5)), toe: sym(s => V(0.15 * s, 0, 1)) }; },
        props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); }
      };
    }
  });

  def("feetuppushup", {
    cam: [62, 16, 3.4, 0, 0.35, -0.3], hl: ["chest", "tri", "delt"],
    build(g) { Mat(g, -0.2); Box(g, 0.45, 0.4, 0.4, M.pad, 0, 0.2, -1.0); return { pose: e => pushPose(e, 0.3, [0.7, 0.6, -0.6], V(0, 0.57, -0.98)) }; }
  });

  def("pecdeck", {
    cam: [25, 18, 3.7, 0, 0.95, 0], hl: ["chest", "delt"],
    build(g) {
      const P = V(0, 0.56, 0), U = dirFwd(-5), F = fwdOf(-5); seatBench(g, 85, 0.06, P, U);
      const C = P.clone().addScaledVector(U, 0.5);
      Box(g, 0.2, 1.9, 0.16, M.frame, 0, 0.95, -0.42); Box(g, 0.9, 0.07, 0.12, M.frame, 0, 1.42, -0.32);
      const lev = [Seg(g, 0.024, M.frame), Seg(g, 0.024, M.frame)], hdl = [Seg(g, 0.02, M.pad), Seg(g, 0.02, M.pad)];
      return {
        pose(e) { const a = R(L(-10, 85, e)); return { P, U, F, hands: sym(s => C.clone().add(V(0.19 * s, 0, 0)).addScaledVector(N(V(s * Math.sin(a), -0.05, Math.cos(a))), 0.52)), ePole: sym(s => V(0.3 * s, -1, -0.5)), ...seatedLegs }; },
        props(J) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; const top = J.hand[i].clone().add(V(0, 0.08, 0)); place(lev[i], V(0.2 * s, 1.42, -0.3), top); place(hdl[i], J.hand[i].clone().add(V(0, -0.08, 0)), top); } }
      };
    }
  });

  def("dbfly", {
    cam: [55, 22, 3.2, 0, 0.65, 0], hl: ["chest"],
    build(g) {
      flatBench(g); const db = dbPair(g); const C = BENCH_P.clone().addScaledVector(LY_U, 0.5);
      return {
        pose(e) { const a = R(L(-14, 78, e)); return { P: BENCH_P, U: LY_U, F: LY_F, hands: sym(s => C.clone().add(V(0.19 * s, 0, 0)).addScaledVector(N(V(s * Math.sin(a), Math.cos(a), 0.06)), 0.55)), ePole: sym(s => V(0.3 * s, -1, 0.2)), ...benchLegs }; },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], NZ)); }
      };
    }
  });

  def("standfly", {
    cam: [20, 12, 4.4, 0, 1.1, 0], hl: ["chest", "delt"],
    build(g) {
      for (const s of [1, -1]) { Tower(g, 1.02 * s, -0.3, 2.3); Pulley(g, 0.95 * s, 1.9, -0.3, "z"); }
      const cab = [Seg(g, 0.006, M.cable), Seg(g, 0.006, M.cable)], hdl = [Seg(g, 0.016, M.steel), Seg(g, 0.016, M.steel)];
      const P = V(0, 0.98, 0), U = dirFwd(15), F = fwdOf(15), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) { const hands = sym(s => LV(V(0.06 * s, 1.18, 0.5), C.clone().add(V(0.19 * s, 0, 0)).addScaledVector(N(V(s, 0.3, -0.2)), 0.54), e)); return { P, U, F, hands, ePole: sym(s => V(0.3 * s, -1, -0.5)), feet: [V(0.13, 0.08, 0.26), V(-0.13, 0.08, -0.22)], kPole: sym(() => NZ) }; },
        props(J) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; place(cab[i], V(0.95 * s, 1.9, -0.3), J.hand[i]); place(hdl[i], J.hand[i].clone().add(V(0, -0.06, 0)), J.hand[i].clone().add(V(0, 0.06, 0))); } }
      };
    }
  });

  def("dipsbw", {
    cam: [72, 8, 4.1, 0, 0.95, 0], hl: ["chest", "tri", "delt"],
    build(g) {
      for (const s of [1, -1]) { Cyl(g, 0.025, 0.6, M.steel, 0.26 * s, 1.15, 0, "z"); Box(g, 0.06, 1.15, 0.06, M.frame, 0.3 * s, 0.575, -0.28); Box(g, 0.04, 0.04, 0.3, M.frame, 0.28 * s, 1.15, -0.17); }
      Box(g, 0.7, 0.05, 0.7, M.frame, 0, 0.025, -0.3);
      return {
        pose(e) {
          const a = L(25, 35, e), U = dirFwd(a), F = fwdOf(a), C = LV(V(0, 1.73, -0.02), V(0, 1.42, 0.06), e), P = C.clone().addScaledVector(U, -0.5);
          return { P, U, F, hands: sym(s => V(0.26 * s, 1.15, 0)), ePole: sym(s => V(0.2 * s, 0.1, -1)), feet: sym(s => V(0.1 * s, P.y - 0.62, P.z - 0.3)), kPole: sym(() => V(0, -0.3, 1)), toe: sym(() => V(0, -0.4, -1)) };
        }
      };
    }
  });

  // Triceps
  def("dbohext", {
    cam: [70, 10, 3.4, 0, 1.15, 0], hl: ["tri"],
    build(g) {
      const P = V(0, 0.56, 0), U = dirFwd(-5), F = fwdOf(-5); seatBench(g, 85, 0.06, P, U);
      const C = P.clone().addScaledVector(U, 0.5), dua = N(U.clone().multiplyScalar(0.97).addScaledVector(F, 0.22)), b = N(F.clone().negate().addScaledVector(dua, F.dot(dua)));
      const db = Dumbbell(g, M.black, 0.075); let ax = YAX;
      return {
        pose(e) {
          const th = R(L(5, 140, e)), fd = dua.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th)); ax = fd;
          const elbows = sym(s => C.clone().addScaledVector(dua, 0.3).add(V(0.1 * s, 0, 0)));
          return { P, U, F, elbows, hands: elbows.map((el, i) => el.clone().addScaledVector(fd, 0.3).add(V((i ? 1 : -1) * 0.065, 0, 0))), ...seatedLegs };
        },
        props(J) { setAxis(db, LV(J.hand[0], J.hand[1], 0.5).addScaledVector(ax, 0.08), ax); }
      };
    }
  });

  def("ropepushdown", {
    cam: [62, 8, 4.0, 0, 1.0, 0.15], hl: ["tri"],
    build(g) {
      Tower(g, 0, 0.62, 2.25); Pulley(g, 0, 2.05, 0.52, "x");
      const cab = Seg(g, 0.006, M.cable), rope = [Seg(g, 0.014, M.black), Seg(g, 0.014, M.black)];
      const P = V(0, 0.99, 0), U = dirFwd(10), F = fwdOf(10), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) {
          const a = R(L(8, 105, e)), spread = L(0.13, 0.06, e);
          const elbows = sym(s => C.clone().addScaledVector(U, -0.28).addScaledVector(F, 0.04).add(V(0.2 * s, 0, 0)));
          return { P, U, F, elbows, hands: elbows.map((el, i) => V((i ? -1 : 1) * spread, el.y - 0.296 * Math.cos(a), el.z + 0.296 * Math.sin(a))), feet: sym(s => V(0.15 * s, 0.08, 0.02)), kPole: sym(() => NZ) };
        },
        props(J) { const k = LV(J.hand[0], J.hand[1], 0.5).add(V(0, 0.09, 0.02)); place(cab, k, V(0, 2.05, 0.52)); place(rope[0], J.hand[0], k); place(rope[1], J.hand[1], k); }
      };
    }
  });

  def("benchdips", {
    cam: [75, 10, 3.3, 0, 0.55, 0], hl: ["tri", "chest"],
    build(g) {
      Box(g, 1.1, 0.08, 0.32, M.pad, 0, 0.41, -0.34); for (const s of [1, -1]) Box(g, 0.06, 0.37, 0.06, M.frame, 0.45 * s, 0.185, -0.34);
      return {
        pose(e) { const C = LV(V(0, 1.04, -0.17), V(0, 0.8, -0.13), e), P = C.clone().add(V(0, -0.5, 0)); return { P, U: V(0, 1, 0), F: NZ, hands: sym(s => V(0.2 * s, 0.47, -0.22)), ePole: sym(s => V(0.2 * s, 0, -1)), feet: sym(s => V(0.15 * s, 0.08, 0.36)), kPole: sym(() => V(0, 1, 1)), toe: sym(() => V(0, 0.1, 1)) }; }
      };
    }
  });

  def("dbskull", {
    cam: [80, 15, 2.8, 0, 0.7, -0.15], hl: ["tri"],
    build(g) {
      flatBench(g); const db = dbPair(g);
      const C = BENCH_P.clone().addScaledVector(LY_U, 0.5), dua = V(0, Math.cos(R(30)), -Math.sin(R(30))), b = V(0, -Math.sin(R(30)), -Math.cos(R(30)));
      return {
        pose(e) {
          const th = R(L(5, 110, e)), fd = dua.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
          const elbows = sym(s => C.clone().addScaledVector(dua, 0.3).add(V(0.16 * s, 0, 0)));
          return { P: BENCH_P, U: LY_U, F: LY_F, elbows, hands: elbows.map(el => el.clone().addScaledVector(fd, 0.3)), ...benchLegs };
        },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], NZ)); }
      };
    }
  });

  // Legs
  def("hacksquat", {
    cam: [80, 10, 3.6, 0, 0.75, 0.1], hl: ["quads", "glutes"],
    build(g) {
      const U = dirFwd(-25), F = fwdOf(-25), PA = V(0, 0.95, -0.06);
      Box(g, 0.9, 0.05, 1.5, M.frame, 0, 0.025, -0.1);
      Box(g, 0.62, 0.05, 0.42, M.steel, 0, 0.1, 0.32, 18, 0, 0);
      for (const s of [1, -1]) Rod(g, 0.03, M.frame, V(0.32 * s, 0.06, 0.04), V(0.32 * s, 0.06, 0.04).addScaledVector(U, 2.05));
      const back = Box(g, 0.42, 0.75, 0.08, M.pad, 0, 0, 0, -25, 0, 0);
      const spad = sym(() => { const m = Cyl(g, 0.055, 0.2, M.pad, 0, 0, 0, "z"); m.rotation.set(R(90 - 25), 0, 0); return m; });
      const hdl = sym(() => Cyl(g, 0.02, 0.16, M.pad, 0, 0, 0, "y"));
      return {
        pose(e) {
          const P = PA.clone().addScaledVector(U, -0.42 * e), C = P.clone().addScaledVector(U, 0.5);
          return { P, U, F, hands: sym(s => C.clone().add(V(0.3 * s, 0, 0)).addScaledVector(U, 0.02).addScaledVector(F, 0.12)), ePole: sym(s => V(0.3 * s, -1, 0)), feet: sym(s => V(0.15 * s, 0.17, 0.34)), kPole: sym(s => V(0.2 * s, 0.2, 1)), toe: sym(s => V(0.2 * s, 0.3, 1)) };
        },
        props(J) { back.position.copy(J.P.clone().addScaledVector(J.U, 0.3).addScaledVector(J.F, -0.155)); for (let i = 0; i < 2; i++) { spad[i].position.copy(J.sh[i].clone().addScaledVector(J.U, 0.08).addScaledVector(J.F, 0.02)); hdl[i].position.copy(J.hand[i]); } }
      };
    }
  });

  def("goblet", {
    cam: [55, 10, 3.5, 0, 0.75, 0], hl: ["quads", "glutes"],
    build(g) {
      const db = Dumbbell(g, M.black, 0.08); let ax = YAX;
      return {
        pose(e) {
          const a = L(0, 22, e), U = dirFwd(a), F = fwdOf(a), P = LV(V(0, 0.99, 0), V(0, 0.55, -0.13), e), C = P.clone().addScaledVector(U, 0.5); ax = U;
          const S = V(1, 0, 0);
          return { P, U, F, hands: sym(s => C.clone().addScaledVector(F, 0.17).addScaledVector(U, -0.13).addScaledVector(S, 0.05 * s)), ePole: sym(s => V(0.3 * s, -1, 0)), feet: sym(s => V(0.17 * s, 0.08, 0.03)), kPole: sym(s => V(0.4 * s, 0, 1)), toe: sym(s => V(0.3 * s, 0, 1)) };
        },
        props(J) { setAxis(db, LV(J.hand[0], J.hand[1], 0.5).addScaledVector(ax, -0.06), ax); }
      };
    }
  });

  def("smithsquat", {
    cam: [50, 10, 3.9, 0, 0.95, 0], hl: ["quads", "glutes"],
    build(g) {
      for (const s of [1, -1]) Rod(g, 0.03, M.steel, V(0.62 * s, 0.05, -0.06), V(0.62 * s, 2.15, -0.06));
      Box(g, 1.4, 0.07, 0.1, M.frame, 0, 2.15, -0.06); Box(g, 1.5, 0.05, 0.9, M.frame, 0, 0.025, 0);
      const bar = Barbell(g, 1.9, 0.2, M.blue); const pad = Cyl(g, 0.045, 0.3, M.pad, 0, 0, 0, "x");
      let barPos = V(0, 0, 0);
      return {
        pose(e) {
          const a = R(L(0, 25, e)), U = V(0, Math.cos(a), Math.sin(a)), F = V(0, -Math.sin(a), Math.cos(a));
          const py = L(0.99, 0.57, e), pz = -0.06 - 0.56 * Math.sin(a) + 0.05 * Math.cos(a), P = V(0, py, pz);
          barPos = V(0, py + 0.56 * Math.cos(a) + 0.05 * Math.sin(a), -0.06);
          return { P, U, F, hands: sym(s => barPos.clone().add(V(0.38 * s, 0, 0))), ePole: sym(s => V(0.3 * s, -1, -0.3)), feet: sym(s => V(0.17 * s, 0.08, 0.14)), kPole: sym(s => V(0.3 * s, 0, 1)), toe: sym(s => V(0.25 * s, 0, 1)) };
        },
        props() { setAxis(bar, barPos, XAX); pad.position.copy(barPos); }
      };
    }
  });

  def("rdlbb", {
    cam: [85, 8, 3.7, 0, 0.8, 0], hl: ["ham", "glutes"],
    build(g) {
      const bar = Barbell(g, 1.9, 0.225, M.blue);
      return {
        pose(e) { const a = L(0, 55, e), U = dirFwd(a), F = fwdOf(a), P = LV(V(0, 0.99, 0), V(0, 0.9, -0.17), e), C = P.clone().addScaledVector(U, 0.5); return { P, U, F, hands: sym(s => C.clone().add(V(0.24 * s, -0.57, 0.06))), ePole: sym(() => V(0, 0, -1)), feet: sym(s => V(0.13 * s, 0.08, 0.02)), kPole: sym(() => NZ), toe: sym(() => NZ) }; },
        props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); }
      };
    }
  });

  def("backext", {
    cam: [85, 10, 3.7, 0, 0.75, 0], hl: ["glutes", "ham", "back"],
    build(g) {
      const D = V(0, Math.SQRT1_2, Math.SQRT1_2), hipC = V(0, 0.92, 0.17);
      Box(g, 0.5, 0.05, 1.3, M.frame, 0, 0.025, -0.1);
      Rod(g, 0.045, M.frame, V(0, 0.05, -0.72), V(0, 0.7, 0.14)); Rod(g, 0.04, M.frame, V(0, 0.05, 0.42), V(0, 0.7, 0.14));
      Box(g, 0.46, 0.08, 0.36, M.pad, 0, 0.75, 0.17, -45, 0, 0);
      Box(g, 0.4, 0.05, 0.24, M.steel, 0, 0.21, -0.56, 45, 0, 0); Cyl(g, 0.045, 0.36, M.pad, 0, 0.36, -0.36, "x");
      Rod(g, 0.03, M.frame, V(0, 0.21, -0.56), V(0, 0.36, -0.36));
      return {
        pose(e) {
          const ph = R(L(45, -60, e)), U = V(0, Math.sin(ph), Math.cos(ph)), F = V(0, -Math.cos(ph), Math.sin(ph)), P = hipC.clone().addScaledVector(U, 0.04);
          const C = P.clone().addScaledVector(U, 0.5), S = V(1, 0, 0);
          return { P, U, F, hands: sym(s => C.clone().addScaledVector(F, 0.13).addScaledVector(U, -0.06).addScaledVector(S, -0.08 * s)), ePole: sym(s => V(s, 0, 0)), feet: sym(s => V(0.1 * s, 0.3, -0.45)), kPole: sym(() => V(0, -1, 0)), toe: sym(() => V(0, -0.7, 0.7)) };
        }
      };
    }
  });

  def("hipthrust", {
    cam: [70, 14, 3.4, 0, 0.4, 0], hl: ["glutes", "ham"],
    build(g) {
      Box(g, 1.1, 0.08, 0.32, M.pad, 0, 0.38, -0.5); for (const s of [1, -1]) Box(g, 0.06, 0.34, 0.06, M.frame, 0.45 * s, 0.17, -0.5);
      Mat(g, 0.1, 1.2);
      const bar = Barbell(g, 1.9, 0.225, M.blue), pad = Cyl(g, 0.05, 0.34, M.pad, 0, 0, 0, "x");
      const C0 = V(0, 0.47, -0.38); let bc = V(0, 0, 0);
      return {
        pose(e) {
          const P = LV(V(0, 0.47, 0.12), V(0, 0.22, 0.02), e), U = N(C0.clone().sub(P)), F = V(0, -U.z, U.y);
          bc = P.clone().addScaledVector(F, 0.15);
          return { P, U, F, hands: sym(s => bc.clone().add(V(0.3 * s, 0, 0))), ePole: sym(s => V(s, 0.5, 0)), feet: sym(s => V(0.16 * s, 0.08, 0.47)), kPole: sym(() => V(0, 1, 0.3)), toe: sym(() => NZ) };
        },
        props() { setAxis(bar, bc, XAX); pad.position.copy(bc); }
      };
    }
  });

  def("lyingcurl", {
    cam: [90, 14, 3.5, 0, 0.7, 0], hl: ["ham"],
    build(g) {
      Box(g, 0.38, 0.08, 1.15, M.pad, 0, 0.58, -0.18); Box(g, 0.38, 0.08, 0.3, M.pad, 0, 0.62, 0.42, -12, 0, 0);
      Box(g, 0.08, 0.54, 0.08, M.frame, 0, 0.27, -0.55); Box(g, 0.08, 0.54, 0.08, M.frame, 0, 0.27, 0.45); Box(g, 0.5, 0.04, 1.5, M.frame, 0, 0.02, 0);
      for (const s of [1, -1]) Cyl(g, 0.02, 0.12, M.pad, 0.25 * s, 0.55, -0.62, "y");
      Cyl(g, 0.07, 0.05, M.frame, 0.3, 0.7, 0.62, "x");
      const roller = Cyl(g, 0.055, 0.44, M.pad, 0, 0, 0, "x"), lever = Seg(g, 0.022, M.frame), cross = Seg(g, 0.018, M.steel);
      const U = V(0, 0, -1), F = V(0, -1, 0), P = V(0, 0.73, 0.15); let off = V(0, 0, 0);
      return {
        pose(e) {
          const th = R(L(115, -5, e)), d = V(0, Math.sin(th), Math.cos(th)), perp = V(0, Math.cos(th), -Math.sin(th));
          const knees = sym(s => V(-0.1 * s, 0.7, 0.62)), feet = knees.map(k => k.clone().addScaledVector(d, 0.44));
          off = d.clone().multiplyScalar(-0.03).addScaledVector(perp, 0.07);
          return { P, U, F, hands: sym(s => V(-0.25 * s, 0.6, -0.62)), ePole: sym(s => V(-s, 0, 0)), knees, feet, toe: sym(() => perp.clone().negate()) };
        },
        props(J) { const c = LV(J.an[0], J.an[1], 0.5).add(off); roller.position.copy(c); const end = V(0.3, c.y, c.z); place(lever, V(0.3, 0.7, 0.62), end); place(cross, end, V(0.22, c.y, c.z)); }
      };
    }
  });

  // Shoulders
  def("machineohp", {
    cam: [35, 10, 3.8, 0, 1.0, -0.05], hl: ["delt", "tri"],
    build(g) {
      const P = V(0, 0.56, 0), U = dirFwd(-10), F = fwdOf(-10); seatBench(g, 80, 0.08, P, U);
      const C = P.clone().addScaledVector(U, 0.5);
      for (const s of [1, -1]) Box(g, 0.07, 0.7, 0.07, M.frame, 0.42 * s, 0.35, -0.45);
      Box(g, 0.91, 0.06, 0.07, M.frame, 0, 0.7, -0.45);
      const lev = [Seg(g, 0.026, M.frame), Seg(g, 0.026, M.frame)], hdl = [Seg(g, 0.02, M.pad), Seg(g, 0.02, M.pad)];
      return {
        pose(e) { return { P, U, F, hands: sym(s => LV(C.clone().add(V(0.17 * s, 0.57, 0.04)), C.clone().add(V(0.33 * s, 0.09, 0.07)), e)), ePole: sym(s => V(0.6 * s, -1, 0.25)), ...seatedLegs }; },
        props(J) { for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; place(lev[i], V(0.42 * s, 0.7, -0.45), J.hand[i].clone().add(V(0.05 * s, 0, -0.06))); place(hdl[i], J.hand[i].clone().add(V(0, 0, -0.07)), J.hand[i].clone().add(V(0, 0, 0.07))); } }
      };
    }
  });

  def("ohpbb", {
    cam: [40, 8, 4.0, 0, 1.3, 0], hl: ["delt", "tri"],
    build(g) {
      const bar = Barbell(g, 1.9, 0.2, M.blue);
      return {
        pose(e) {
          const a = L(0, -8, e), U = dirFwd(a), F = fwdOf(a);
          return { P: V(0, 0.99, 0), U, F, hands: sym(s => LV(V(0.27 * s, 2.05, 0.02), V(0.27 * s, 1.47, 0.16), e)), ePole: sym(s => V(0.3 * s, -1, 0.7)), ...standLegs, feet: sym(s => V(0.15 * s, 0.08, 0)) };
        },
        props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); }
      };
    }
  });

  function latRaise(id, seated) {
    def(id, {
      cam: seated ? [0, 8, 3.7, 0, 0.95, 0] : [0, 8, 3.9, 0, 1.2, 0], hl: ["delt"],
      build(g) {
        if (seated) flatBench(g);
        const db = dbPair(g), P = seated ? V(0, 0.57, 0) : STAND.P, C = P.clone().add(V(0, 0.5, 0));
        return {
          pose(e) {
            const a = R(L(85, 8, e));
            const hands = sym(s => C.clone().add(V(0.19 * s, 0, 0)).addScaledVector(N(V(s * Math.sin(a), -Math.cos(a), 0.12)), 0.56));
            return Object.assign({ P, U: V(0, 1, 0), F: NZ, hands, ePole: sym(() => V(0, 0.4, -1)) }, seated ? seatedLegs : standLegs);
          },
          props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], NZ)); }
        };
      }
    });
  }
  latRaise("dblatraise", false);
  latRaise("seatlatraise", true);

  // Abs
  def("crunch", {
    cam: [70, 14, 3.0, 0, 0.25, 0], hl: ["abs"],
    build(g) {
      Mat(g, 0);
      return {
        pose(e) {
          const ph = R(L(40, 0, e)), U2 = V(0, Math.sin(ph), -Math.cos(ph)), F2 = V(0, Math.cos(ph), Math.sin(ph));
          const P = V(0, 0.12, 0.15), Mid = P.clone().addScaledVector(LY_U, 0.24), C = Mid.clone().addScaledVector(U2, 0.26), S2 = new T.Vector3().crossVectors(U2, F2).normalize();
          return { P, U: LY_U, F: LY_F, U2, F2, hands: sym(s => C.clone().addScaledVector(F2, 0.13).addScaledVector(S2, -0.06 * s).addScaledVector(U2, -0.05)), ePole: sym(s => V(s, -0.2, 0)), feet: sym(s => V(0.14 * s, 0.08, 0.5)), kPole: sym(() => V(0, 1, 0.3)), toe: sym(() => NZ) };
        }
      };
    }
  });

  def("revcrunch", {
    cam: [70, 14, 3.0, 0, 0.3, 0], hl: ["abs"],
    build(g) {
      Mat(g, 0);
      const Mid = V(0, 0.12, -0.1);
      return {
        pose(e) {
          const ph = R(L(25, 0, e)), U = V(0, -Math.sin(ph), -Math.cos(ph)), F = V(0, -U.z, U.y), P = Mid.clone().addScaledVector(U, -0.24);
          const td = N(V(0, 1, L(-0.85, 0.1, e)));
          const hips = sym(s => P.clone().add(V(0.1 * s, 0, 0)).addScaledVector(U, -0.04));
          const knees = hips.map(h => h.clone().addScaledVector(td, 0.44)), feet = knees.map(k => k.clone().add(V(0, -0.05, 0.43)));
          return { P, U, F, U2: LY_U, F2: LY_F, hands: sym(s => V(0.28 * s, 0.04, 0.02)), ePole: sym(s => V(s, 0.2, 0)), knees, feet, toe: sym(() => V(0, 0.3, 1)) };
        }
      };
    }
  });

  def("hangingraise", {
    cam: [58, 6, 4.6, 0, 1.25, 0.1], hl: ["abs"],
    build(g) {
      for (const s of [1, -1]) { Box(g, 0.07, 2.4, 0.07, M.frame, 0.55 * s, 1.2, -0.3); Box(g, 0.07, 0.07, 0.34, M.frame, 0.55 * s, 2.25, -0.15); }
      Cyl(g, 0.018, 1.15, M.steel, 0, 2.25, 0.0, "x"); Box(g, 1.2, 0.05, 0.6, M.frame, 0, 0.025, -0.25);
      const P = V(0, 1.19, -0.02);
      return { pose(e) { return { P, U: V(0, 1, 0), F: NZ, hands: sym(s => V(0.3 * s, 2.25, 0)), ePole: sym(s => V(s, 0, 0)), feet: sym(s => LV(V(0.1 * s, 0.8, 0.46), V(0.1 * s, 0.32, 0.0), e)), kPole: sym(() => V(0, 0.3, 1)), toe: sym(() => V(0, -0.3, 1)) }; } };
    }
  });

  // Cardio machines
  def("bike", {
    cam: [70, 8, 3.7, 0, 0.85, 0.05], hl: [], mode: "walk", period: 1.1,
    build(g) {
      Box(g, 0.5, 0.06, 1.2, M.frame, 0, 0.03, 0.05);
      Rod(g, 0.035, M.frame, V(0, 0.06, -0.15), V(0, 0.92, -0.27)); Box(g, 0.2, 0.05, 0.28, M.pad, 0, 0.95, -0.28);
      Rod(g, 0.035, M.frame, V(0, 0.06, 0.4), V(0, 1.02, 0.36)); Cyl(g, 0.018, 0.5, M.pad, 0, 1.05, 0.38, "x");
      Cyl(g, 0.26, 0.05, M.black, 0, 0.38, 0.45, "x"); Cyl(g, 0.05, 0.12, M.steel, 0, 0.35, 0.12, "x");
      const crank = [Seg(g, 0.015, M.steel), Seg(g, 0.015, M.steel)], ped = [Seg(g, 0.02, M.black), Seg(g, 0.02, M.black)];
      const U = dirFwd(30), F = fwdOf(30), P = V(0, 1.03, -0.25), cc = V(0, 0.35, 0.12);
      return {
        pose(e, t) {
          const ph = t * Math.PI * 2;
          const feet = [0, 1].map(i => { const q = ph + i * Math.PI; return cc.clone().add(V(i ? -0.12 : 0.12, 0.17 * Math.sin(q) + 0.06, 0.17 * Math.cos(q))); });
          return { P, U, F, hands: sym(s => V(0.22 * s, 1.05, 0.38)), ePole: sym(s => V(0.3 * s, -0.4, -1)), feet, kPole: sym(() => V(0, 0.2, 1)), toe: sym(() => V(0, -0.2, 1)) };
        },
        props(J) { for (let i = 0; i < 2; i++) { const pd = J.an[i].clone().add(V(0, -0.06, 0)); place(crank[i], V(pd.x, cc.y, cc.z), pd); place(ped[i], pd.clone().add(V(0, 0, -0.06)), pd.clone().add(V(0, 0, 0.08))); } }
      };
    }
  });

  def("rower", {
    cam: [80, 10, 3.9, 0, 0.6, 0.35], hl: [], mode: "walk", period: 2.6,
    build(g) {
      Box(g, 0.14, 0.08, 1.9, M.frame, 0, 0.2, 0.15); Cyl(g, 0.28, 0.14, M.black, 0, 0.45, 1.15, "x");
      Box(g, 0.44, 0.3, 0.05, M.steel, 0, 0.3, 0.84, 25, 0, 0);
      const seat = Box(g, 0.28, 0.06, 0.3, M.pad, 0, 0.32, 0), cab = Seg(g, 0.006, M.cable), handle = Seg(g, 0.018, M.black);
      let hc = V(0, 0, 0);
      return {
        pose(e, t) {
          const k = t < 0.4 ? ss(t / 0.4) : 1 - ss((t - 0.4) / 0.6), armK = ss(clamp((k - 0.55) / 0.45, 0, 1));
          const a = L(25, -15, k), U = dirFwd(a), F = fwdOf(a), P = V(0, 0.43, L(0.35, -0.08, k)), C = P.clone().addScaledVector(U, 0.5);
          hc = LV(C.clone().add(V(0, -0.25, 0.42)), C.clone().addScaledVector(F, 0.16).addScaledVector(U, -0.2), armK);
          return { P, U, F, hands: sym(s => hc.clone().add(V(0.1 * s, 0, 0))), ePole: sym(s => V(0.4 * s, 0, -1)), feet: sym(s => V(0.12 * s, 0.3, 0.8)), kPole: sym(() => V(0, 1, 0.3)), toe: sym(() => V(0, 0.6, 0.8)) };
        },
        props(J) { seat.position.set(0, 0.32, J.P.z); place(handle, hc.clone().add(V(-0.16, 0, 0)), hc.clone().add(V(0.16, 0, 0))); place(cab, hc, V(0, 0.48, 1.12)); }
      };
    }
  });

  // Back
  def("assistpullup", {
    cam: [150, 8, 4.3, 0, 1.4, 0], hl: ["lats", "back", "bic"],
    build(g) {
      for (const s of [1, -1]) Box(g, 0.07, 2.35, 0.07, M.frame, 0.55 * s, 1.175, -0.3);
      Cyl(g, 0.018, 1.15, M.steel, 0, 2.15, 0.05, "x"); Box(g, 1.2, 0.05, 0.8, M.frame, 0, 0.025, -0.2);
      const pad = Box(g, 0.42, 0.06, 0.24, M.pad, 0, 0.9, -0.3), lever = Seg(g, 0.025, M.frame);
      return {
        pose(e) {
          const U = dirFwd(-8), F = fwdOf(-8), C = LV(V(0, 1.92, 0.0), V(0, 1.6, 0.0), e), P = C.clone().addScaledVector(U, -0.5);
          return { P, U, F, hands: sym(s => V(0.4 * s, 2.15, 0.05)), ePole: sym(s => V(0.6 * s, -1, -0.2)), feet: sym(s => V(0.1 * s, P.y - 0.62, P.z - 0.3)), kPole: sym(() => V(0, -0.3, 1)), toe: sym(() => V(0, -0.4, -1)) };
        },
        props(J) { const k = LV(J.kn[0], J.kn[1], 0.5); pad.position.set(0, k.y - 0.085, k.z - 0.02); place(lever, pad.position, V(0, 0.3, -0.55)); }
      };
    }
  });

  def("pulldownclose", {
    cam: [150, 10, 4.0, 0, 1.1, 0.05], hl: ["lats", "back", "bic"],
    build(g) {
      Box(g, 0.14, 2.4, 0.14, M.frame, 0, 1.2, 0.55); Box(g, 0.1, 0.1, 0.6, M.frame, 0, 2.3, 0.27); Cyl(g, 0.06, 0.5, M.pad, 0, 0.74, 0.32, "x");
      Box(g, 0.4, 0.08, 0.4, M.pad, 0, 0.45, 0.05); Box(g, 0.08, 0.42, 0.08, M.frame, 0, 0.21, 0.2);
      const cab = Seg(g, 0.006, M.cable), v = [Seg(g, 0.014, M.steel), Seg(g, 0.014, M.steel), Seg(g, 0.014, M.steel)];
      const P = V(0, 0.56, 0), U = dirFwd(-15), F = fwdOf(-15);
      return {
        pose(e) { return { P, U, F, hands: sym(s => LV(V(0.07 * s, 1.15, 0.12), V(0.07 * s, 1.6, 0.02), e)), ePole: sym(s => V(0.25 * s, -1, -0.6)), feet: sym(s => V(0.2 * s, 0.08, 0.45)), kPole: sym(() => V(0, 0.4, 1)) }; },
        props(J) { const tip = LV(J.hand[0], J.hand[1], 0.5).add(V(0, 0.09, 0)); place(v[0], J.hand[0], J.hand[1]); place(v[1], J.hand[0], tip); place(v[2], J.hand[1], tip); place(cab, tip, V(0, 2.25, 0.02)); }
      };
    }
  });

  def("pullover", {
    cam: [75, 8, 4.1, 0, 1.2, 0.2], hl: ["lats"],
    build(g) {
      Tower(g, 0, 0.9, 2.3); Pulley(g, 0, 2.1, 0.8, "x");
      const cab = Seg(g, 0.006, M.cable), bar = new T.Group(); Cyl(bar, 0.015, 0.5, M.steel, 0, 0, 0, "x"); g.add(bar);
      const P = V(0, 0.97, 0), U = dirFwd(20), F = fwdOf(20), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) { const a = R(L(22, 155, e)); return { P, U, F, hands: sym(s => C.clone().add(V(0.13 * s, 0, 0)).addScaledVector(N(V(0, -Math.cos(a), Math.sin(a))), 0.57)), ePole: sym(() => V(0, 0.2, -1)), feet: sym(s => V(0.15 * s, 0.08, 0.05)), kPole: sym(() => NZ) }; },
        props(J) { const c = LV(J.hand[0], J.hand[1], 0.5); setAxis(bar, c, XAX); place(cab, c, V(0, 2.1, 0.8)); }
      };
    }
  });

  def("dbrow", {
    cam: [-70, 15, 3.6, 0, 0.8, 0.2], hl: ["lats", "back", "bic"],
    build(g) {
      Box(g, 0.32, 0.08, 1.15, M.pad, 0.13, 0.43, 0.1); for (const z of [-0.35, 0.55]) Box(g, 0.06, 0.39, 0.06, M.frame, 0.13, 0.195, z);
      const db = Dumbbell(g);
      const U = N(V(0, 0.21, 0.98)), F = N(V(0, -0.98, 0.21)), P = V(0, 0.96, -0.05);
      return {
        pose(e) { return { P, U, F, hands: [V(0.2, 0.49, 0.46), LV(V(-0.2, 0.92, 0.1), V(-0.19, 0.5, 0.47), e)], ePole: [V(0, 0, -1), V(-0.3, 1, -0.5)], feet: [V(0.12, 0.57, -0.5), V(-0.28, 0.08, 0.05)], kPole: [V(0, -1, 0), V(-0.3, 0, 1)], toe: [V(0, -0.3, -1), V(-0.2, 0, 1)] }; },
        props(J) { setAxis(db, J.hand[1], NZ); }
      };
    }
  });

  def("inclinerow", {
    cam: [100, 12, 3.7, 0, 0.8, 0.1], hl: ["back", "lats", "delt"],
    build(g) {
      const U = V(0, Math.sin(R(35)), Math.cos(R(35))), F = V(0, -Math.cos(R(35)), Math.sin(R(35))), P = V(0, 0.78, -0.2), C = P.clone().addScaledVector(U, 0.5);
      const pc = C.clone().addScaledVector(F, 0.15).addScaledVector(U, -0.12); Box(g, 0.32, 0.07, 0.95, M.pad, pc.x, pc.y, pc.z, -35, 0, 0);
      Rod(g, 0.03, M.frame, V(0, 0.04, pc.z - 0.1), pc.clone().addScaledVector(F, 0.05)); Box(g, 0.45, 0.04, 1.1, M.frame, 0, 0.02, 0.0);
      const db = dbPair(g);
      return {
        pose(e) { return { P, U, F, hands: sym(s => LV(V(0.24 * s, 0.93, -0.03), C.clone().add(V(0.2 * s, -0.57, 0.02)), e)), ePole: sym(s => V(0.3 * s, 0.6, -1)), feet: sym(s => V(0.15 * s, 0.09, -0.75)), kPole: sym(() => NZ), toe: sym(() => V(0, -0.6, 0.8)) }; },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], NZ)); }
      };
    }
  });

  def("bentfly", {
    cam: [160, 20, 3.7, 0, 0.9, 0.1], hl: ["delt", "back"],
    build(g) {
      const db = dbPair(g), U = dirFwd(70), F = fwdOf(70), P = V(0, 0.92, -0.15), C = P.clone().addScaledVector(U, 0.5);
      return {
        pose(e) { const a = R(L(85, 5, e)); return { P, U, F, hands: sym(s => C.clone().add(V(0.19 * s, 0, 0)).addScaledVector(N(V(s * Math.sin(a), -Math.cos(a), 0.05)), 0.56)), ePole: sym(() => V(0, 1, 0)), feet: sym(s => V(0.15 * s, 0.08, 0.02)), kPole: sym(() => NZ) }; },
        props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], NZ)); }
      };
    }
  });

  def("facepull", {
    cam: [140, 10, 3.9, 0, 1.3, 0.2], hl: ["delt", "back"],
    build(g) {
      Tower(g, 0, 0.92, 2.3); Pulley(g, 0, 1.6, 0.82, "x");
      const cab = Seg(g, 0.006, M.cable), rope = [Seg(g, 0.014, M.black), Seg(g, 0.014, M.black)];
      return {
        pose(e) { return { P: V(0, 0.99, 0), U: dirFwd(-5), F: fwdOf(-5), hands: sym(s => LV(V(0.2 * s, 1.63, 0.03), V(0.06 * s, 1.55, 0.55), e)), ePole: sym(s => V(s, 0.4, -0.3)), feet: [V(0.13, 0.08, 0.2), V(-0.13, 0.08, -0.15)], kPole: sym(() => NZ) }; },
        props(J) { const k = LV(J.hand[0], J.hand[1], 0.5).add(V(0, 0, 0.06)); place(cab, k, V(0, 1.6, 0.82)); place(rope[0], J.hand[0], k); place(rope[1], J.hand[1], k); }
      };
    }
  });

  // Biceps
  def("bayesian", {
    cam: [-80, 8, 3.7, 0, 1.05, -0.1], hl: ["bic"],
    build(g) {
      Tower(g, -0.22, -0.85, 2.2); Pulley(g, -0.22, 0.25, -0.78, "x");
      const cab = Seg(g, 0.006, M.cable), hdl = Seg(g, 0.016, M.steel);
      const U = dirFwd(8), F = fwdOf(8), P = V(0, 0.99, 0), C = P.clone().addScaledVector(U, 0.5), shR = C.clone().add(V(-0.19, 0, 0)), elR = shR.clone().add(V(-0.02, -0.28, -0.1));
      return {
        pose(e) {
          const a = R(L(130, 5, e)), handR = elR.clone().add(V(0, -0.3 * Math.cos(a), 0.3 * Math.sin(a) - 0.03));
          const shL = C.clone().add(V(0.19, 0, 0)), handL = V(0.24, 0.98, 0.06), elL = ik(shL, handL, 0.3, 0.3, V(1, 0, -0.5))[0];
          return { P, U, F, elbows: [elL, elR], hands: [handL, handR], feet: [V(0.13, 0.08, 0.22), V(-0.13, 0.08, -0.2)], kPole: sym(() => NZ) };
        },
        props(J) { place(cab, V(-0.22, 0.25, -0.78), J.hand[1]); place(hdl, J.hand[1].clone().add(V(-0.06, 0, 0)), J.hand[1].clone().add(V(0.06, 0, 0))); }
      };
    }
  });

  def("dbcurl", {
    cam: [45, 8, 3.7, 0, 1.0, 0], hl: ["bic"],
    build(g) {
      const db = dbPair(g);
      return { pose(e) { const r = curlArms(e, 0.21); return { ...STAND, elbows: r.elbows, hands: r.hands, ...standLegs }; }, props(J) { db.forEach((d, i) => setAxis(d, J.hand[i], XAX)); } };
    }
  });

  def("bbcurl", {
    cam: [45, 8, 3.7, 0, 1.0, 0], hl: ["bic", "fore"],
    build(g) {
      const bar = Barbell(g, 1.25, 0.14, M.green, 0.04);
      return { pose(e) { const r = curlArms(e, 0.17); return { ...STAND, elbows: r.elbows, hands: r.hands, ...standLegs }; }, props(J) { setAxis(bar, LV(J.hand[0], J.hand[1], 0.5), XAX); } };
    }
  });

  def("conccurl", {
    cam: [-35, 10, 3.2, 0, 0.75, 0.2], hl: ["bic"],
    build(g) {
      flatBench(g); const db = Dumbbell(g);
      const U = dirFwd(35), F = fwdOf(35), P = V(0, 0.58, 0), C = P.clone().addScaledVector(U, 0.5), elR = V(-0.17, 0.7, 0.4);
      return {
        pose(e) {
          const a = R(L(130, 5, e)), handR = elR.clone().add(V(0, -0.3 * Math.cos(a), -0.3 * Math.sin(a)));
          const shL = C.clone().add(V(0.19, 0, 0)), handL = V(0.27, 0.6, 0.32), elL = ik(shL, handL, 0.3, 0.3, V(1, 0, 0))[0];
          return { P, U, F, elbows: [elL, elR], hands: [handL, handR], feet: sym(s => V(0.32 * s, 0.08, 0.5)), kPole: sym(s => V(0.6 * s, 0.3, 1)), toe: sym(s => V(0.3 * s, 0, 1)) };
        },
        props(J) { setAxis(db, J.hand[1], XAX); }
      };
    }
  });

  def("cablehammer", {
    cam: [50, 8, 3.8, 0, 1.0, 0.1], hl: ["bic", "fore"],
    build(g) {
      Tower(g, 0, 0.8, 2.2); Pulley(g, 0, 0.22, 0.72, "x");
      const cab = Seg(g, 0.006, M.cable), rope = [Seg(g, 0.014, M.black), Seg(g, 0.014, M.black)];
      return {
        pose(e) { const r = curlArms(e, 0.1); return { ...STAND, elbows: r.elbows, hands: r.hands, ...standLegs }; },
        props(J) { const k = LV(J.hand[0], J.hand[1], 0.5).add(V(0, -0.06, 0.04)); place(cab, k, V(0, 0.22, 0.72)); place(rope[0], J.hand[0], k); place(rope[1], J.hand[1], k); }
      };
    }
  });

  /* camera per exercise: [azimuth, elevation, distance, target x, y, z] (tuned for a phone-width card) */
  const CAMS = {
    bench: [55, 16, 3.3, 0, 0.7, 0], incline: [55, 16, 3.2, 0, 0.8, 0], fly: [22, 16, 4.3, 0, 0.85, 0], dips: [72, 8, 4.1, 0, 0.95, 0],
    ohext: [78, 8, 4.3, 0, 1.0, 0], pushdown: [62, 8, 4.0, 0, 1.0, 0.15], skull: [72, 15, 3.1, 0, 0.65, -0.1],
    cgpushup: [72, 14, 3.2, 0, 0.25, -0.15], pushup: [60, 16, 3.2, 0, 0.25, -0.15], walk: [65, 8, 4.0, 0, 0.95, 0],
    deadbug: [62, 26, 3.0, 0, 0.25, 0.15], sideplank: [-62, 14, 3.4, 0, 0.3, -0.1], birddog: [68, 18, 3.3, 0, 0.35, 0.05],
    legpress: [75, 14, 3.6, 0, 0.7, 0.35], rdl: [85, 8, 3.7, 0, 0.8, 0], legcurl: [90, 10, 3.2, 0, 0.62, 0.15], legext: [90, 10, 3.2, 0, 0.62, 0.15],
    ohpress: [30, 10, 3.7, 0, 0.95, 0], latraise: [0, 8, 4.0, 0.05, 1.05, 0], cablecrunch: [75, 10, 3.7, 0, 0.85, 0.2],
    pulldown: [150, 10, 4.0, 0, 1.1, 0.05], csrow: [105, 12, 3.6, 0, 0.8, 0.2], cablerow: [90, 10, 3.6, 0, 0.6, 0.35],
    revfly: [160, 15, 3.7, 0, 0.95, 0.1], inclinecurl: [70, 10, 3.3, 0, 0.7, -0.05], preacher: [70, 10, 3.2, 0, 0.85, 0.2],
    hammer: [45, 8, 3.7, 0, 1.0, 0], kneeraise: [75, 8, 4.0, 0, 0.95, 0.1], splitsquat: [80, 8, 3.6, 0, 0.7, 0],
    bridge: [72, 14, 3.1, 0, 0.2, 0], plank: [72, 14, 3.3, 0, 0.25, 0]
  };
  for (const k in CAMS) if (EX[k]) EX[k].cam = CAMS[k];

  /* ---------- renderer and views ---------- */
  let renderer = null, scene, camera, body, ok = false, floorMesh, lastGroup = null, key, rim, fill;
  const views = new Set();
  const RW = 960, RH = 720;
  function init() {
    if (renderer || ok === null) return ok;
    try {
      if (T.ColorManagement) T.ColorManagement.legacyMode = false;
      makeMaterials();
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
      renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.setClearColor(0x000000, 0);
      scene = new T.Scene();
      camera = new T.PerspectiveCamera(30, RW / RH, 0.05, 60);
      scene.add(new T.HemisphereLight(0xffffff, 0x5c6168, 0.75));
      key = new T.DirectionalLight(0xffffff, 2.0); key.castShadow = true;
      key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = 4;
      Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 14 });
      rim = new T.DirectionalLight(0xdbe6ff, 1.0); fill = new T.DirectionalLight(0xfff4e8, 0.45);
      scene.add(key, key.target, rim, rim.target, fill, fill.target);
      floorMesh = new T.Mesh(new T.CircleGeometry(3.4, 72), M.floor); floorMesh.rotation.x = -Math.PI / 2; floorMesh.receiveShadow = true; scene.add(floorMesh);
      body = new Body(scene);
      try { renderer.compile(scene, camera); } catch (e) {}
      ok = true;
    } catch (err) { ok = null; renderer = null; }
    return ok;
  }
  function ensure(id) {
    const ex = EX[id]; if (!ex) return null;
    if (!ex.group) {
      ex.group = new T.Group(); ex.api = ex.build(ex.group); ex.hlSet = new Set(ex.hl);
      ex.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      scene.add(ex.group); ex.group.visible = false;
    }
    return ex;
  }
  let themeKey = "";
  function syncTheme() {
    const cs = getComputedStyle(document.documentElement);
    const fl = cs.getPropertyValue("--stage-floor").trim() || "#d9dee5";
    if (fl === themeKey) return false; themeKey = fl;
    M.floor.color.set(fl);
    return true;
  }
  const periodOf = ex => (ex.period || (ex.mode === "alt" ? 4.6 : ex.mode === "hold" ? 3 : 3.4)) * 1000;
  function phase(ex, t) {
    let e = 0, side = 0;
    if (ex.mode === "alt") ({ e, side } = alternate(t));
    else if (ex.mode === "hold") e = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    else if (ex.mode !== "walk") e = tempo(t);
    return { e, side };
  }
  function posed(id, e, t, side) {
    const ex = ensure(id); if (!ex) return null;
    if (lastGroup && lastGroup !== ex.group) lastGroup.visible = false;
    ex.group.visible = true; lastGroup = ex.group;
    const J = solve(ex.api.pose(e, t, side));
    applyBody(body, J, ex.hlSet);
    if (ex.api.props) ex.api.props(J, e, t);
    return { ex, J };
  }
  function shoot(ex, daz, cv, ctx) {
    const [az0, el, dist, tx, ty, tz] = ex.cam;
    const az = R(az0 + daz), elv = R(el);
    camera.position.set(tx + dist * Math.sin(az) * Math.cos(elv), ty + dist * Math.sin(elv), tz + dist * Math.cos(az) * Math.cos(elv));
    camera.lookAt(tx, ty, tz);
    const tgt = V(tx, Math.max(0.4, ty * 0.8), tz);
    const at = (dAz, elDeg, r) => V(tx + r * Math.sin(az + R(dAz)) * Math.cos(R(elDeg)), r * Math.sin(R(elDeg)), tz + r * Math.cos(az + R(dAz)) * Math.cos(R(elDeg)));
    key.position.copy(at(38, 58, 6)); key.target.position.copy(tgt);
    rim.position.copy(at(165, 35, 6)); rim.target.position.copy(tgt);
    fill.position.copy(at(-70, 18, 6)); fill.target.position.copy(tgt);
    renderer.render(scene, camera);
    const w = Math.round(cv.clientWidth * Math.min(global.devicePixelRatio || 1, 2));
    if (w > 0) {
      const h = Math.round(w * RH / RW);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h); ctx.drawImage(renderer.domElement, 0, 0, w, h);
      if (!cv.dataset.ready) cv.dataset.ready = "1";
    }
  }
  function renderView(v, now) {
    const ex = ensure(v.id); if (!ex) return;
    if (v.still) {
      const w = Math.round(v.cv.clientWidth * Math.min(global.devicePixelRatio || 1, 2));
      if (!v.dirty && v.cv.width === w) return;
      v.dirty = false;
      const p = ex.mode === "alt" ? { e: v.e, side: 0 } : { e: v.e, side: 0 };
      posed(v.id, p.e, v.e === 1 ? 0.56 : 0.05, p.side); shoot(ex, 0, v.cv, v.ctx); return;
    }
    if (!v.paused) v.t = ((now - v.t0) % periodOf(ex)) / periodOf(ex);
    if (global.Gx3D.fixT != null) v.t = global.Gx3D.fixT;
    const { e, side } = phase(ex, v.t);
    posed(v.id, e, v.t, side); shoot(ex, v.daz, v.cv, v.ctx);
  }
  let raf = 0, frame = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    frame++;
    let anim = 0, any = false;
    for (const v of views) { if (!v.cv.isConnected) { views.delete(v); continue; } if (v.visible) { any = true; if (!v.still) anim++; } }
    if (!any) return;
    if (syncTheme()) for (const v of views) if (v.still) v.dirty = true;
    if (anim > 2 && frame % 2) return;
    for (const v of views) if (v.visible) renderView(v, now);
  }
  const io = ("IntersectionObserver" in global) ? new IntersectionObserver(es => { for (const en of es) { const v = en.target.__gx; if (v) v.visible = en.isIntersecting; } }, { rootMargin: "160px" }) : null;
  function register(cv, v) { cv.__gx = v; views.add(v); if (io) io.observe(cv); if (!raf) raf = requestAnimationFrame(loop); }
  function attach(cv, id) {
    if (!init() || !EX[id]) return false;
    const v = { cv, id, ctx: cv.getContext("2d"), daz: 0, t0: performance.now() - Math.random() * 800, t: 0, paused: false, visible: !io };
    register(cv, v);
    let sx = 0, sd = 0, moved = 0, down = false;
    cv.addEventListener("pointerdown", ev => { down = true; sx = ev.clientX; sd = v.daz; moved = 0; try { cv.setPointerCapture(ev.pointerId); } catch (e) {} });
    cv.addEventListener("pointermove", ev => { if (!down) return; const dx = ev.clientX - sx; moved = Math.max(moved, Math.abs(dx)); v.daz = sd + dx * 0.6; });
    const end = () => {
      if (!down) return; down = false;
      if (moved < 6) {
        if (v.paused) { v.paused = false; v.t0 = performance.now() - v.t * periodOf(EX[v.id]); } else v.paused = true;
        cv.dispatchEvent(new CustomEvent("gx-pause", { detail: v.paused, bubbles: true }));
      }
    };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", () => { down = false; });
    return true;
  }
  function still(cv, id, e) {
    if (!init() || !EX[id]) return false;
    register(cv, { cv, id, ctx: cv.getContext("2d"), still: true, e, dirty: true, visible: !io });
    return true;
  }
  function seek(cv, e) {
    const v = cv && cv.__gx; if (!v || v.still) return;
    v.t = e >= 1 ? 0.56 : 0.05; v.paused = true;
    cv.dispatchEvent(new CustomEvent("gx-pause", { detail: true, bubbles: true }));
  }
  function debugPose(id, e, side = 0) { if (!init()) return null; const ex = ensure(id); return solve(ex.api.pose(e, e === 1 ? 0.56 : 0.05, side)); }
  global.Gx3D = { attach, still, seek, ids: () => Object.keys(EX), modeOf: id => (EX[id] && EX[id].mode) || "rep", supported: () => !!init(), debugPose };
})(window);
