/* Restaurant Franchise Simulator: 3D storefront world (Three.js r128, low-poly, PS2-era look). */
(function (G) {
  const T = G.THREE;
  const W = {};
  let R, scene, cam, sun, hemi, clock, canvasEl, root, shop, people = [], cars = [], pops = [], rain, lamps = [], winMats = [], openSign, staff = [];
  let lights = [], monthIdx = 0, brand = null, mkt = 'waterfront', hour = 18.5, dayRun = null, traffic = 1, storm = false, auto = true, yaw = .35, pitch = .32, dist = 21, drag = null, flash = 0, onSale = null, lunchOpen = true;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
  const SKIN = [0xf1c7a5, 0xe0ac85, 0xc68a62, 0x8d5a3b, 0x5e3a24], SHIRT = [0x2f7fb0, 0x3f8a3a, 0xe0a91f, 0x8e44ad, 0xe67e22, 0x16a085, 0xd35400, 0xc0392b, 0xf06292, 0xecf0f1, 0x34495e, 0x1d1d1d], HAIR = [0x2b1b10, 0x4a2c17, 0x8b5a2b, 0xd8b26e, 0x111111, 0xa0522d], PANTS = [0x2c3e50, 0x34495e, 0x5d4037, 0x1a1a1a, 0x6d7b8a, 0xc2b280];

  function ctex(w, h, draw, rep, world) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.minFilter = T.LinearMipMapLinearFilter; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    if (world) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    t.userData = { canvas: c, draw, world }; return t;
  }
  function noise(x, w, h, amt) { const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); }
  function shadeHex(hex, a) { const c = new T.Color(hex); c.offsetHSL(0, 0, a); return '#' + c.getHexString(); }
  const LOGO = null, logoOK = false;
  const M = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  /* Scale each face's UVs to its real size so textures keep their proportions on any box. */
  function worldUV(geo, w, h, d, su, sv) {
    const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / su, uv.getY(k) * dims[f][1] / (sv || su)); }
    uv.needsUpdate = true; return geo;
  }
  function box(w, h, d, mat, x, y, z, parent, cast) { const geo = new T.BoxGeometry(w, h, d); const ws = mat.map && mat.map.userData.world; if (ws) worldUV(geo, w, h, d, ws[0], ws[1]); const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (cast !== false) m.castShadow = true; m.receiveShadow = true; (parent || root).add(m); return m; }

  /* ---------- textures ---------- */
  function brickTex(col) {
    return ctex(128, 128, (x, w, h) => {
      x.fillStyle = shadeHex(col, -.12); x.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { x.fillStyle = shadeHex(col, (Math.random() - .5) * .08); x.fillRect(c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); }
      noise(x, w, h, 18);
    }, [1, 1], [1.8, 1.8]);
  }
  function asphalt() { return ctex(128, 128, (x, w, h) => { x.fillStyle = '#3b3e44'; x.fillRect(0, 0, w, h); noise(x, w, h, 30); }, [30, 2]); }
  function walk(sand) {
    return ctex(64, 64, (x, w, h) => {
      x.fillStyle = sand ? '#d9c49a' : '#b9b2a6'; x.fillRect(0, 0, w, h);
      if (!sand) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 31, 64, 2); x.fillRect(31, 0, 2, 64); x.fillRect(0, 63, 64, 1); x.fillRect(63, 0, 1, 64); }
      noise(x, w, h, sand ? 26 : 14);
    }, [1, 1], [2, 2]);
  }
  function wood() { return ctex(64, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#8a5a35' : '#7a4e2e'; x.fillRect(0, i * 8, w, 8); } noise(x, w, h, 16); }, [4, 4]); }
  function awningTex(c1, c2) { return ctex(64, 32, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? c2 : c1; x.fillRect(i * 8, 0, 8, h); } x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, h - 4, w, 4); }); }
  function signTex(b) {
    return ctex(512, 128, (x, w, h) => {
      x.fillStyle = b.c3; x.fillRect(0, 0, w, h); x.strokeStyle = b.c2; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = b.c2; x.textAlign = 'center'; x.textBaseline = 'middle';
      let fs = 64; x.font = `${fs}px "Special Elite", "Courier New", monospace`; while (x.measureText(b.sign).width > w - 150 && fs > 20) { fs -= 2; x.font = `${fs}px "Special Elite", "Courier New", monospace`; }
      x.fillText(b.sign, w / 2 + 40, h / 2 - 8);
      x.font = `20px "Special Elite", "Courier New", monospace`; x.globalAlpha = .8; x.fillText(b.tag || '', w / 2 + 40, h / 2 + 34); x.globalAlpha = 1;
      if (logoOK && b.id === 'slice') { x.drawImage(LOGO, 16, h / 2 - 46, 94, 92); return; }
      x.fillStyle = b.c1; x.beginPath(); x.arc(62, h / 2, 44, 0, 7); x.fill();
      x.fillStyle = b.c2; x.font = `bold 46px "Special Elite", monospace`; x.fillText(b.type === 'pizza' ? '◭' : b.sign[0], 62, h / 2 + 2);
      if (b.type === 'pizza') { x.fillStyle = b.c2; x.beginPath(); x.moveTo(36, h / 2 - 26); x.lineTo(92, h / 2 - 8); x.lineTo(46, h / 2 + 30); x.closePath(); x.fill(); x.fillStyle = b.c1;[[58, 58], [68, 72], [52, 80]].forEach(p => { x.beginPath(); x.arc(p[0], p[1] - 10, 5, 0, 7); x.fill(); }); }
    });
  }
  function menuTex(b) {
    return ctex(256, 160, (x, w, h) => {
      x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, w, h); x.fillStyle = b.c2; x.font = '18px "Special Elite", monospace'; x.fillText('MENU', 12, 24);
      x.font = '13px "Special Elite", monospace';
      const items = G.FSMENU && (G.FSMENU.use(b.id), true) ? G.FSMENU.SLICES.slice().sort((p, q) => q.pop - p.pop).slice(0, 7).map(z => [z.n, z.p]) : (b.menu || []).slice(0, 7).map((m, i) => [m, i === 3 ? b.priceB : b.priceA + i * .5]);
      items.forEach(([m, p], i) => { x.fillStyle = i % 2 ? '#ddd' : b.c2; x.fillText(m, 12, 46 + i * 16); x.fillText('$' + p.toFixed(2), w - 56, 46 + i * 16); });
      noise(x, w, h, 10);
    });
  }
  function neighborTex(col, seed) {
    return ctex(128, 128, (x, w, h) => {
      x.fillStyle = col; x.fillRect(0, 0, w, h); noise(x, w, h, 12);
      x.fillStyle = 'rgba(30,40,55,.85)'; for (let i = 0; i < 3; i++) { x.fillRect(10 + i * 40, 18, 26, 34); x.fillRect(10 + i * 40, 74, 26, 40); }
      x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 3; i++) { x.fillRect(12 + i * 40, 20, 8, 30); }
    }, [1, 1], [4.8, 4.6]);
  }

  /* a big rooftop piece so every brand reads from down the street */
  function roofProp(b, hh) {
    const g = new T.Group(), cyl = (r1, r2, h, c, y, x = 0, z = 0, seg = 18) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), M(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }, ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), M(c)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    if (b.prop === 'burger') { cyl(1.25, 1.15, .4, 0xd99a4e, .2); cyl(1.35, 1.35, .28, 0x5a3320, .55); cyl(1.42, 1.42, .1, 0xf2b632, .74, 0, 0, 4); cyl(1.4, 1.4, .12, 0x6fae3d, .85, 0, 0, 9); cyl(1.25, 1.25, .16, 0xc93a2b, 1); ball(1.27, 0xd99a4e, 0, 1.08, 0, 1, .72, 1); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .25 + (i % 5) * .17; ball(.06, 0xfff1cf, Math.cos(a) * r, 1.08 + .92 * Math.sqrt(Math.max(.05, 1 - (r / 1.27) ** 2)), Math.sin(a) * r); } }
    if (b.prop === 'taco') { const s = new T.Shape(); s.absarc(0, 0, 1.5, 0, Math.PI); s.lineTo(1.5, 0);[-.32, .32].forEach(z => { const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false, curveSegments: 20 }), M(0xf0b94a)); m.position.set(0, .05, z - .05); m.rotation.x = z > 0 ? .14 : -.14; m.castShadow = true; g.add(m); }); for (let i = 0; i < 17; i++) { const a = .12 + i / 16 * 2.9; ball(.2, [0x6fae3d, 0xc93a2b, 0xf6e6b0, 0x7a4326][i % 4], Math.cos(a) * 1.42, .08 + Math.sin(a) * 1.42, 0); } }
    if (b.prop === 'sushi') {[-1.15, 1.15].forEach((x, k) => { cyl(.95, .95, .95, 0x18241d, .5, x); cyl(.84, .84, 1, 0xf7f5ee, .5, x); cyl(.38, .38, 1.04, k ? 0xf08a5d : 0xd2486a, .5, x); g.children.slice(-3).forEach(m => { m.rotation.x = Math.PI / 2; m.position.y = .95; }); });[.0, .28].forEach(d => { const c = cyl(.05, .08, 4.2, 0xb9793f, 2.25, 0, .15 + d); c.rotation.z = Math.PI / 2 - .12; }); }
    if (b.prop === 'fish') { ball(1, 0x3f9dbd, 0, 1, 0, 1.6, .75, .45); const t = new T.Mesh(new T.ConeGeometry(.75, 1, 4), M(0x2a7f9e)); t.scale.z = .3; t.rotation.z = -Math.PI / 2; t.position.set(-1.9, 1, 0); g.add(t); const f = new T.Mesh(new T.ConeGeometry(.45, .7, 4), M(0x2a7f9e)); f.scale.z = .25; f.position.set(.1, 1.85, 0); g.add(f); ball(.16, 0xffffff, 1, 1.15, .38); ball(.08, 0x111111, 1.05, 1.15, .52); }
    if (b.prop === 'wine') { const p = [[0, .1], [.62, .1], [.62, .16], [.09, .24], [.07, 1.05], [.3, 1.18], [.68, 1.55], [.74, 1.95], [.55, 2.55]].map(q => new T.Vector2(q[0], q[1])); const m = new T.Mesh(new T.LatheGeometry(p, 22), new T.MeshLambertMaterial({ color: 0xe8f0f2, transparent: true, opacity: .55, side: T.DoubleSide })); g.add(m); cyl(.7, .3, .7, 0x7b1e3a, 1.56); g.scale.set(1.15, 1.15, 1.15); }
    if (b.prop === 'beer') { cyl(.8, .75, 1.7, 0xe7a723, .9); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; ball(.36, 0xfff8e6, Math.cos(a) * .52, 1.85 + (i % 3) * .07, Math.sin(a) * .52); } ball(.5, 0xfff8e6, 0, 1.98, 0); const h = new T.Mesh(new T.TorusGeometry(.5, .13, 8, 18), M(0xf3e2b0)); h.position.set(1.02, .95, 0); g.add(h); }
    g.position.set(-3.9, hh + 2.1, -.9); g.scale.multiplyScalar(1.05); shop.add(g); box(3.4, .16, 1.6, M(b.c3), -3.9, hh + 2.02, -.9, shop);[-5.2, -2.6].forEach(x => box(.16, 1.7, .16, M(0x333333), x, hh + 1.2, -.9, shop)); shop.userData.prop = g;
  }

  /* ---------- build ---------- */
  function clearRoot() { lidTex = null; lights = []; if (root) scene.remove(root); root = new T.Group(); scene.add(root); people = []; cars = []; lamps = []; winMats = []; staff = []; pops.forEach(p => p.s.parent && p.s.parent.remove(p.s)); pops = []; }

  function buildWorld() {
    clearRoot();
    const b = brand, beach = /beach/.test(mkt), city = /city/.test(mkt), palms = !/city|college/.test(mkt);
    // ground
    const gnd = new T.Mesh(new T.PlaneGeometry(120, 80), M(beach ? 0xd9c49a : city ? 0x6b6b6b : 0x5f7d3a)); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -.02; gnd.receiveShadow = true; root.add(gnd);
    const road = new T.Mesh(new T.PlaneGeometry(120, 8), M(0xffffff, { map: asphalt() })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, 8.5); road.receiveShadow = true; root.add(road);
    const stripe = ctex(64, 8, (x, w, h) => { x.fillStyle = '#e9c44a'; x.fillRect(0, 2, 32, 4); }, [40, 1]); stripe.wrapT = T.ClampToEdgeWrapping;
    const ln = new T.Mesh(new T.PlaneGeometry(120, .25), new T.MeshBasicMaterial({ map: stripe, transparent: true })); ln.rotation.x = -Math.PI / 2; ln.position.set(0, .01, 8.5); root.add(ln);
    const wm = M(0xffffff, { map: walk(false) });
    box(120, .18, 4.4, wm, 0, .09, 2.3, root, false); box(120, .18, 3, wm, 0, .09, 14, root, false);
    box(120, .2, .22, M(0x8f8a82), 0, .1, 4.55, root, false);
    if (beach) { const sea = new T.Mesh(new T.PlaneGeometry(120, 30), M(0x2f8fb0, { emissive: 0x0a2a3a })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, .02, 34); root.add(sea); }

    // shop shell
    shop = new T.Group(); root.add(shop);
    const bt = brickTex(b.brick), bm = M(0xffffff, { map: bt }), trim = M(b.c3), ww = 12, hh = 5.2, dd = 10;
    box(ww, hh, .4, bm, 0, hh / 2, -dd, shop);
    box(.4, hh, dd, bm, -ww / 2, hh / 2, -dd / 2, shop); box(.4, hh, dd, bm, ww / 2, hh / 2, -dd / 2, shop);
    box(ww + .6, .4, dd + .4, trim, 0, hh + .2, -dd / 2, shop);
    box(ww + .8, .6, .5, trim, 0, hh + .3, .05, shop);
    // facade with window openings: piers, door, top band, sill
    // pieces meet edge to edge, never overlapping, so the brick never flickers
    const PH = 3.7, WINS = [[-3.2, 3.2], [3.45, 2.7]];
    [[-5.4, 1.2], [-1.1, 1], [1.6, 1], [5.4, 1.2]].forEach(([x, w]) => box(w, PH, .45, bm, x, PH / 2, 0, shop));
    box(ww, hh - PH, .45, bm, 0, PH + (hh - PH) / 2, 0, shop);
    box(1.7, PH - 3.1, .45, bm, .25, 3.1 + (PH - 3.1) / 2, 0, shop);
    const glass = new T.MeshLambertMaterial({ color: 0x9fc6d8, transparent: true, opacity: .22, emissive: 0x000000 }); winMats.push(glass);
    WINS.forEach(([x, w]) => {
      box(w, .7, .45, bm, x, .35, 0, shop);
      const g = new T.Mesh(new T.PlaneGeometry(w, PH - .7), glass); g.position.set(x, .7 + (PH - .7) / 2, .02); shop.add(g);
      box(w, .1, .5, trim, x, .75, .02, shop, false); box(.08, PH - .7, .1, trim, x, .7 + (PH - .7) / 2, .04, shop, false);
    });
    const door = new T.Mesh(new T.PlaneGeometry(1.7, 3.1), new T.MeshLambertMaterial({ color: 0x9fc6d8, transparent: true, opacity: .3 })); door.position.set(.25, 1.55, .06); shop.add(door);
    box(1.8, .12, .15, trim, .25, 3.15, .08, shop, false);
    if (b.id === 'slice') { const dl = new T.Mesh(new T.PlaneGeometry(.7, .7), new T.MeshBasicMaterial({ map: new T.TextureLoader().load('logo-red.png'), transparent: true })); dl.position.set(.25, 2.1, .08); shop.add(dl); }
    // awning
    const aw = new T.Mesh(new T.BoxGeometry(ww - .6, .12, 2.2), M(0xffffff, { map: awningTex(b.c1, b.c2) })); aw.position.set(0, 3.95, 1.05); aw.rotation.x = .32; aw.castShadow = true; shop.add(aw);
    const valance = new T.Mesh(new T.BoxGeometry(ww - .6, .4, .06), M(b.c1)); valance.position.set(0, 3.42, 2.08); shop.add(valance);
    const LC = [0xff4040, 0x40ff70, 0xffd040, 0x4aa8ff, 0xffffff];
    for (let i = 0; i < 26; i++) { const x = -5.5 + i * .44, l = new T.Mesh(new T.SphereGeometry(.07, 6, 4), new T.MeshBasicMaterial({ color: LC[i % 5] })); l.position.set(x, 3.16 - Math.sin((i % 6) / 5 * Math.PI) * .1, 2.12); l.userData.c = new T.Color(LC[i % 5]); shop.add(l); lights.push(l); }
    roofProp(b, hh);
    // sign
    const sg = new T.Mesh(new T.BoxGeometry(7.6, 1.6, .2), [trim, trim, trim, trim, new T.MeshBasicMaterial({ map: signTex(b) }), trim]); sg.position.set(0, hh + 1.25, .1); sg.castShadow = true; shop.add(sg); shop.userData.sign = sg;
    // OPEN sign
    openSign = new T.Mesh(new T.PlaneGeometry(1.1, .4), new T.MeshBasicMaterial({ map: ctex(64, 24, (x) => { x.fillStyle = '#111'; x.fillRect(0, 0, 64, 24); x.fillStyle = '#ff3355'; x.font = 'bold 18px sans-serif'; x.fillText('OPEN', 10, 19); }) })); openSign.position.set(4.1, 3.1, .07); shop.add(openSign);

    // interior
    const fl = new T.Mesh(new T.PlaneGeometry(ww - .4, dd - .4), M(0xffffff, { map: b.type === 'bar' ? wood() : ctex(64, 64, (x) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#222' : '#e8e2d6'; x.fillRect(i * 8, j * 8, 8, 8); } }, [6, 5]) })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, .03, -dd / 2); fl.receiveShadow = true; shop.add(fl);
    const back = new T.Mesh(new T.PlaneGeometry(ww - .4, hh), M(b.c2)); back.position.set(0, hh / 2, -dd + .25); shop.add(back);
    const mb = new T.Mesh(new T.PlaneGeometry(3.2, 2), new T.MeshBasicMaterial({ map: menuTex(b) })); mb.position.set(-2.6, 3.2, -dd + .3); shop.add(mb);
    const ctr = box(8, 1.1, 1, M(b.c3), -.5, .55, -5.4, shop); box(8.2, .1, 1.2, M(0xd9d2c5), -.5, 1.15, -5.4, shop);
    if (b.type === 'pizza') {
      for (let i = 0; i < 2; i++) { const o = box(2.2, 1.5, 1.6, M(0x5a5d63), 2.6, 1 + i * 1.55, -8.6, shop); const mouth = new T.Mesh(new T.PlaneGeometry(1.6, .35), new T.MeshBasicMaterial({ color: 0xff7a2a })); mouth.position.set(2.6, .95 + i * 1.55, -7.79); shop.add(mouth); shop.userData['oven' + i] = mouth; }
      for (let i = 0; i < 3; i++) { const p = new T.Mesh(new T.CylinderGeometry(.42, .42, .05, 14), M(0xe8b35a)); p.position.set(-3.2 + i * 1.2, 1.24, -5.4); shop.add(p); const s = new T.Mesh(new T.CylinderGeometry(.36, .36, .02, 14), M([0xf1e2b8, 0xc23b22, 0x4f8a2f][i])); s.position.set(-3.2 + i * 1.2, 1.28, -5.4); shop.add(s); }
    } else if (b.type === 'bar') {
      for (let r = 0; r < 3; r++) { box(5, .08, .5, M(0x5a3a22), -2.4, 1.8 + r * .8, -9.5, shop); for (let i = 0; i < 9; i++) { const bt2 = new T.Mesh(new T.CylinderGeometry(.08, .08, .55, 6), M(pick([0x4a0f1e, 0x2f4a1e, 0x6e1f33, 0xd8c16a]))); bt2.position.set(-4.4 + i * .5, 2.15 + r * .8, -9.5); shop.add(bt2); } }
      for (let i = 0; i < 3; i++) { const bb = new T.Mesh(new T.CylinderGeometry(.5, .5, 1, 10), M(0x6b4423)); bb.rotation.z = Math.PI / 2; bb.position.set(3 + i * .2, .5 + i * .95 % 2, -9); shop.add(bb); }
    } else {
      box(3, 2.2, .6, M(0x8a8f96), 2.6, 1.1, -9.2, shop); const pk = new T.Mesh(new T.PlaneGeometry(2.4, .5), new T.MeshBasicMaterial({ map: ctex(128, 24, (x) => { x.fillStyle = b.c1; x.fillRect(0, 0, 128, 24); x.fillStyle = '#fff'; x.font = 'bold 14px sans-serif'; x.fillText('DELIVERY PICKUP', 6, 17); }) })); pk.position.set(-.5, 2.6, -4.85); shop.add(pk);
    }
    for (let i = 0; i < 3; i++) { box(1, .08, 1, M(0x3b2a1e), -4.4 + i * 3.6, .9, -1.6, shop); box(.12, .85, .12, M(0x222222), -4.4 + i * 3.6, .45, -1.6, shop); box(.5, .06, .5, M(b.c1), -4.4 + i * 3.6 - .75, .55, -1.6, shop); box(.5, .06, .5, M(b.c1), -4.4 + i * 3.6 + .75, .55, -1.6, shop); }
    for (let i = 0; i < 3; i++) { const pl = new T.Mesh(new T.SphereGeometry(.22, 8, 6), new T.MeshBasicMaterial({ color: 0xffd38a })); pl.position.set(-3.5 + i * 3.5, 4.4, -3); shop.add(pl); }
    const inLight = new T.PointLight(0xffc27a, 1, 14, 1.6); inLight.position.set(0, 4, -3); shop.add(inLight); shop.userData.inLight = inLight;
    for (let i = 0; i < 3; i++) { const s = makePerson(true); s.g.position.set(-3 + i * 2.4, .05, -6.4); s.g.rotation.y = 0; shop.add(s.g); staff.push(s); }

    // neighbors
    [[-13, 0xb8c4c9, 4.4], [13, 0xd6b38a, 6], [-24, 0x9fb8a0, 5], [24, 0xc9a7a0, 4]].forEach(([x, c, h], i) => {
      const nb = box(9.6, h, 10, M(0xffffff, { map: neighborTex('#' + new T.Color(c).getHexString(), i) }), x, h / 2, -5);
      box(10, .35, 10.4, M(shadeHex('#' + new T.Color(c).getHexString(), -.2)), x, h + .17, -5);
    });
    // across the street
    for (let i = -3; i <= 3; i++) { const h = 3 + Math.abs(i * 1.7) % 4; box(9, h, 6, M(pick([0xa8b5ba, 0xcab79a, 0x9aa88f, 0xb9a3a3, 0xd0c9b8])), i * 10, h / 2, 19.5, root, false); }
    // lamps, palms, benches, planters
    [-7.5, 7.5, -22, 22].forEach(x => {
      box(.16, 4.4, .16, M(0x222831), x, 2.2, 3.9);
      box(.9, .12, .2, M(0x222831), x - .35, 4.35, 3.9);
      const bulb = new T.Mesh(new T.SphereGeometry(.16, 8, 6), new T.MeshBasicMaterial({ color: 0xfff1c4 })); bulb.position.set(x - .7, 4.2, 3.9); root.add(bulb);
      lamps.push({ bulb });
    });
    const l1 = new T.PointLight(0xffd59a, 0, 12, 1.8); l1.position.set(-8.2, 4, 3.9); root.add(l1); lamps.push({ light: l1 });
    const l2 = new T.PointLight(0xffd59a, 0, 12, 1.8); l2.position.set(6.8, 4, 3.9); root.add(l2); lamps.push({ light: l2 });
    const treeX = [-10.5, 10.5, -18, 18, -28, 28];
    treeX.forEach(x => palms ? palm(x, 3.6) : tree(x, 3.6));
    [-16, 16].forEach(x => { box(2, .1, .6, M(0x6b4423), x, .65, 1.2); box(.1, .5, .5, M(0x222), x - .9, .4, 1.2); box(.1, .5, .5, M(0x222), x + .9, .4, 1.2); });
    [-4.8, 5.4].forEach(x => { box(1.1, .6, .6, M(0x7a5c48), x, .4, .9); const f = new T.Mesh(new T.SphereGeometry(.45, 7, 5), M(0x3e7a33)); f.position.set(x, .9, .9); f.castShadow = true; root.add(f); });
    // people & cars
    for (let i = 0; i < 26; i++) spawnWalker(true);
    for (let i = 0; i < (city ? 6 : 4); i++) spawnCar(true);
    if (b.type === 'ghost' || b.delivery > 0) { const sc = scooter(); sc.position.set(-5.8, .18, 3.4); root.add(sc); }
    // rain
    const rg = new T.BufferGeometry(), N = 1600, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-30, 30); pos[i * 3 + 1] = rnd(0, 18); pos[i * 3 + 2] = rnd(-8, 22); }
    rg.setAttribute('position', new T.BufferAttribute(pos, 3)); rain = new T.Points(rg, new T.PointsMaterial({ color: 0xaac4dd, size: .08, transparent: true, opacity: .7 })); rain.visible = false; root.add(rain);
  }
  function palm(x, z) {
    const g = new T.Group(); let px = 0, py = 0; const lean = rnd(-.15, .15);
    for (let i = 0; i < 6; i++) { const s = new T.Mesh(new T.CylinderGeometry(.16 - i * .012, .2 - i * .012, 1.1, 6), M(0x8b6b47)); s.position.set(px, py + .55, 0); s.rotation.z = lean; s.castShadow = true; g.add(s); px -= Math.sin(lean) * 1.05; py += 1.05; }
    for (let i = 0; i < 7; i++) { const f = new T.Mesh(new T.ConeGeometry(.35, 2.6, 4), M(0x2f7d32)); f.scale.set(1, 1, .25); f.position.set(px, py, 0); f.rotation.set(0, i / 7 * Math.PI * 2, Math.PI / 2 - .35); f.translateY(1.2); f.castShadow = true; g.add(f); }
    g.position.set(x, 0, z); root.add(g);
  }
  function tree(x, z) { box(.25, 2, .25, M(0x5b4030), x, 1, z); const f = new T.Mesh(new T.IcosahedronGeometry(1.3, 0), M(0x3f7a3a, { flatShading: true })); f.position.set(x, 2.8, z); f.castShadow = true; root.add(f); }
  function scooter() { const g = new T.Group(); const m = M(brand.c1); box(1.2, .3, .4, m, 0, .3, 0, g); box(.5, .5, .5, M(0xffffff), -.3, .7, 0, g); box(.1, .7, .1, M(0x222), .5, .6, 0, g);[-.45, .45].forEach(x => { const w = new T.Mesh(new T.CylinderGeometry(.2, .2, .12, 10), M(0x111)); w.rotation.x = Math.PI / 2; w.position.set(x, .1, 0); g.add(w); }); return g; }

  /* ---------- people ---------- */
  let lidTex = null;
  function boxLid() {
    if (!lidTex) lidTex = new T.MeshLambertMaterial({ map: ctex(64, 64, (x) => { x.fillStyle = '#d9c3a0'; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(0,0,0,.25)'; x.strokeRect(2, 2, 60, 60); if (logoOK) x.drawImage(LOGO, 16, 16, 32, 32); else { x.fillStyle = brand.c1; x.beginPath(); x.arc(32, 32, 15, 0, 7); x.fill(); } }) });
    return lidTex;
  }
  const shadowTex = () => ctex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 2, 16, 16, 16); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  let blobMat = null;
  function makePerson(isStaff) {
    const g = new T.Group(), shirt = isStaff ? new T.Color(brand.c1).getHex() : pick(SHIRT), skin = pick(SKIN);
    const legs = [], arms = [];
    const torso = new T.Mesh(new T.BoxGeometry(.5, .62, .3), M(shirt)); torso.position.y = 1.05; torso.castShadow = true; g.add(torso);
    const head = new T.Mesh(new T.SphereGeometry(.19, 8, 6), M(skin)); head.position.y = 1.55; head.castShadow = true; g.add(head);
    const hair = new T.Mesh(new T.SphereGeometry(.2, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), M(isStaff ? 0x111111 : pick(HAIR))); hair.position.y = 1.58; g.add(hair);
    const pm = M(pick(PANTS));
    [-.13, .13].forEach(x => { const p = new T.Group(); p.position.set(x, .74, 0); const l = new T.Mesh(new T.BoxGeometry(.17, .72, .2), pm); l.position.y = -.36; l.castShadow = true; p.add(l); g.add(p); legs.push(p); });
    [-.33, .33].forEach(x => { const p = new T.Group(); p.position.set(x, 1.32, 0); const a = new T.Mesh(new T.BoxGeometry(.13, .56, .14), M(shirt)); a.position.y = -.28; p.add(a); const hnd = new T.Mesh(new T.BoxGeometry(.12, .12, .12), M(skin)); hnd.position.y = -.6; p.add(hnd); g.add(p); arms.push(p); });
    const kraft = M(0xd9c3a0), carry = new T.Mesh(new T.BoxGeometry(.62, .1, .62), [kraft, kraft, boxLid(), kraft, kraft, kraft]); carry.position.set(0, .95, .38); carry.visible = false; g.add(carry);
    if (!blobMat) blobMat = new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false });
    const blob = new T.Mesh(new T.PlaneGeometry(.9, .9), blobMat); blob.rotation.x = -Math.PI / 2; blob.position.y = .02; g.add(blob);
    return { g, legs, arms, carry, ph: Math.random() * 6 };
  }
  function spawnWalker(initial) {
    const p = makePerson(false), dir = Math.random() < .5 ? 1 : -1;
    p.dir = dir; p.z = rnd(.9, 3.6); p.x = initial ? rnd(-34, 34) : -36 * dir; p.speed = rnd(1.1, 1.7); p.state = 'walk';
    p.g.position.set(p.x, .18, p.z); p.g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; root.add(p.g); people.push(p); return p;
  }
  function spawnCar(initial) {
    const g = new T.Group(), dir = Math.random() < .5 ? 1 : -1, col = pick([0xc0392b, 0x2c3e50, 0xecf0f1, 0x7f8c8d, 0x2980b9, 0xf1c40f, 0x16a085, 0x111111]);
    box(3.6, .7, 1.7, M(col), 0, .6, 0, g); box(2, .6, 1.5, M(shadeHex('#' + new T.Color(col).getHexString(), -.15)), -.2, 1.2, 0, g);
    const gl = M(0x223344); box(2.02, .4, 1.52, gl, -.2, 1.22, 0, g, false);
    [[-1.2, .8], [1.2, .8], [-1.2, -.8], [1.2, -.8]].forEach(([x, z]) => { const w = new T.Mesh(new T.CylinderGeometry(.32, .32, .25, 10), M(0x111111)); w.rotation.x = Math.PI / 2; w.position.set(x, .32, z); g.add(w); });
    const hl = new T.Mesh(new T.BoxGeometry(.05, .18, 1.3), new T.MeshBasicMaterial({ color: 0x555544 })); hl.position.set(1.81, .7, 0); g.add(hl);
    g.rotation.y = dir > 0 ? 0 : Math.PI; const z = dir > 0 ? 10.3 : 6.7;
    g.position.set(initial ? rnd(-50, 50) : -60 * dir, 0, z); root.add(g); cars.push({ g, dir, speed: rnd(6, 10), hl });
  }
  function popup(txt, x, y, z, good) {
    const t = ctex(128, 48, (c) => { c.font = 'bold 30px "Chivo", sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(txt, 64, 34); c.fillStyle = good === false ? '#ff6b5a' : '#9bf07a'; c.fillText(txt, 64, 34); });
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(1.6, .6, 1); s.position.set(x, y, z); root.add(s); pops.push({ s, life: 1.6 });
  }

  /* ---------- sky & time ---------- */
  const SKY = [[0, 0x0b1020], [5.5, 0x1b2440], [6.8, 0xf2a36b], [8.5, 0x9cc9e6], [16.5, 0x8ec5e8], [18.6, 0xf08a5d], [19.6, 0x5b3a6e], [20.8, 0x141a33], [24, 0x0b1020]];
  function skyAt(h) { for (let i = 0; i < SKY.length - 1; i++) if (h >= SKY[i][0] && h <= SKY[i + 1][0]) { const f = (h - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]); return new T.Color(SKY[i][1]).lerp(new T.Color(SKY[i + 1][1]), f); } return new T.Color(SKY[0][1]); }
  function applyTime() {
    const h = hour, day = Math.max(0, Math.sin((h - 6) / 13.5 * Math.PI)), night = 1 - Math.min(1, day * 2.2);
    let sky = skyAt(h); if (storm) sky.lerp(new T.Color(0x3a4048), .65);
    if (flash > 0) sky.lerp(new T.Color(0xdfe8ff), flash);
    scene.background = sky; scene.fog.color = sky;
    const ang = (h - 6) / 13.5 * Math.PI; sun.position.set(Math.cos(ang) * -30, Math.max(2, Math.sin(ang) * 32), 16);
    sun.intensity = (storm ? .25 : .95) * day + .05; sun.color.setHSL(.09, .6, .55 + day * .4);
    hemi.intensity = .38 + day * (storm ? .3 : .42);
    winMats.forEach(m => { m.emissive.setRGB(night * .95, night * .66, night * .3); m.opacity = .22 + night * .3; });
    lamps.forEach(l => { if (l.light) l.light.intensity = night * 1.4; if (l.bulb) l.bulb.material.color.setRGB(.5 + night * .5, .45 + night * .5, .35 + night * .4); });
    if (shop && shop.userData.inLight) shop.userData.inLight.intensity = .6 + night * .9;
    cars.forEach(c => c.hl.material.color.setRGB(.33 + night * .67, .33 + night * .67, .27 + night * .6));
    const open = h >= (lunchOpen ? 11 : 15) && h < 22.5; if (openSign) openSign.material.color.setRGB(open ? 1 : .25, open ? 1 : .25, open ? 1 : .25);
  }

  /* ---------- per-frame ---------- */
  function hourTraffic(h) { const open = h >= (lunchOpen ? 11 : 15) && h < 22.5; if (!open) return 0; return (h >= 11.5 && h < 13.5 ? 1 : 0) * (lunchOpen ? 1 : 0) + (h >= 17.5 && h < 20.5 ? 1.3 : 0) + .35; }
  function step(dt) {
    if (dayRun) {
      dayRun.el += dt; const f = Math.min(1, dayRun.el / dayRun.dur); hour = dayRun.h0 + (dayRun.h1 - dayRun.h0) * f;
      if (f >= 1) { const cb = dayRun.cb; dayRun = null; cb && cb(); }
    } else if (auto) { hour += dt * .05; if (hour > 24) hour -= 24; }
    if (storm && Math.random() < dt * .08) flash = 1; flash = Math.max(0, flash - dt * 3);
    applyTime();
    const want = hourTraffic(hour) * traffic, doorX = .25;
    people.forEach(p => {
      p.ph += dt * p.speed * 6; const sw = Math.sin(p.ph) * .5;
      if (p.state === 'walk') {
        p.x += p.dir * p.speed * dt * (storm ? 1.4 : 1);
        if (!p.decided && Math.abs(p.x - doorX) < 6 && p.dir * (doorX - p.x) > 0) { p.decided = true; if (Math.random() < .14 * want) p.state = 'toDoor'; }
        if (Math.abs(p.x) > 38) { root.remove(p.g); p.dead = true; }
      } else if (p.state === 'toDoor') {
        const dx = doorX - p.x, dz = .2 - p.z, d = Math.hypot(dx, dz);
        if (d < .15) { p.state = 'inside'; p.g.visible = false; p.wait = rnd(2.5, 6); }
        else { p.x += dx / d * p.speed * dt; p.z += dz / d * p.speed * dt; p.g.rotation.y = Math.atan2(dx, dz); }
      } else if (p.state === 'inside') {
        p.wait -= dt; if (p.wait <= 0) { p.state = 'out'; p.g.visible = true; p.carry.visible = brand.type !== 'bar' && Math.random() < .75; p.dir = Math.random() < .5 ? 1 : -1; p.tz = rnd(1.2, 3.4); const amt = brand.ticket * rnd(.6, 1.6); onSale && onSale(amt); popup('+$' + Math.round(amt), doorX, 3.6, .8); }
      } else if (p.state === 'out') {
        p.z += (p.tz - p.z) * Math.min(1, dt * 2); p.x += p.dir * p.speed * dt * .7; p.g.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2; if (Math.abs(p.z - p.tz) < .1) p.state = 'walk';
      }
      p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw; p.arms[0].rotation.x = p.carry.visible ? -1.2 : -sw * .8; p.arms[1].rotation.x = p.carry.visible ? -1.2 : sw * .8;
      p.g.position.set(p.x, .18 + Math.abs(Math.cos(p.ph)) * .04, p.z);
    });
    people = people.filter(p => !p.dead);
    const target = 10 + Math.round(16 * Math.min(2.2, (hourTraffic(hour) + .25) * traffic) * (storm ? .35 : 1));
    if (people.length < target && Math.random() < dt * 3) spawnWalker(false);
    cars.forEach(c => { c.g.position.x += c.dir * c.speed * dt; if (Math.abs(c.g.position.x) > 62) { c.g.position.x = -60 * c.dir; } });
    staff.forEach((s, i) => { s.ph += dt * 3; s.arms[0].rotation.x = -1 + Math.sin(s.ph + i) * .5; s.arms[1].rotation.x = -1 - Math.sin(s.ph + i) * .5; s.g.position.x = -3 + i * 2.4 + Math.sin(s.ph * .3 + i) * .4; });
    if (shop) ['oven0', 'oven1'].forEach((k, i) => { const o = shop.userData[k]; if (o) o.material.color.setHSL(.06 + Math.sin(performance.now() / 180 + i) * .01, 1, .55 + Math.sin(performance.now() / 120 + i * 2) * .05); });
    pops.forEach(p => { p.life -= dt; p.s.position.y += dt * .9; p.s.material.opacity = Math.min(1, p.life); if (p.life <= 0) root.remove(p.s); }); pops = pops.filter(p => p.life > 0);
    const hol = monthIdx >= 10; lights.forEach((l, i) => { l.visible = hol; if (hol) { const on = .55 + .45 * Math.sin(performance.now() / 300 + i * 1.7); l.material.color.copy(l.userData.c).multiplyScalar(on); } });
    if (rain.visible) { const a = rain.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 22; if (y < 0) y += 18; a.setY(i, y); a.setX(i, a.getX(i) - dt * 4); if (a.getX(i) < -30) a.setX(i, 30); } a.needsUpdate = true; }
    if (auto && !drag) yaw += dt * .04;
    const cy = 2.4; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist - 2); cam.lookAt(0, cy, -2);
  }

  let last = 0, running = true;
  function loop(now) { if (!running) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; step(dt); R.render(scene, cam); }
  let inset = 0;
  function resize() { const w = canvasEl.clientWidth, h = canvasEl.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 62 : 46; dist = w < 600 ? 27 : 21;
    if (inset && w > 700) cam.setViewOffset(w, h, inset / 2, 0, w, h); else if (inset && w <= 700) cam.setViewOffset(w, h, 0, inset / 2.4, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); }

  W.init = function (canvas, b, m) {
    canvasEl = canvas; brand = b; mkt = m || mkt;
    R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(G.devicePixelRatio || 1, 1.5) * .8); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); scene.fog = new T.Fog(0x9cc9e6, 34, 95);
    cam = new T.PerspectiveCamera(46, 1, .1, 200);
    hemi = new T.HemisphereLight(0xdfeeff, 0x5a4a3a, .6); scene.add(hemi);
    sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 20; sc.bottom = -14; sc.far = 90; scene.add(sun);
    buildWorld(); resize(); new ResizeObserver(resize).observe(canvas);
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return; yaw = drag.yaw - (e.clientX - drag.x) * .006; pitch = Math.max(.08, Math.min(1.2, drag.pitch + (e.clientY - drag.y) * .004)); });
    canvas.addEventListener('pointerup', () => drag = null);
    canvas.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(9, Math.min(40, dist + e.deltaY * .02)); }, { passive: false });
    requestAnimationFrame(loop);
    if (document.fonts) document.fonts.ready.then(() => W.refreshSign());
  };
  W.refreshSign = () => { if (!shop) return; const s = shop.userData.sign; s.material[4].map = signTex(brand); s.material[4].needsUpdate = true; };
  W.setBrand = (b, m) => { brand = b; if (m) mkt = m; buildWorld(); applyTime(); };
  W.setMarket = m => { if (m !== mkt) { mkt = m; buildWorld(); } };
  W.setInset = v => { inset = v; resize(); };
  W.setMonth = m => { monthIdx = m; };
  const BINC = { base: 0xc23b22, cheese: 0xf1e6c4, meat: 0xb5533c, veg: 0x5c9a3a, herb: 0x2f6a24, drizzle: 0xe0a21f };
  W.setLine = cats => { if (!shop) return; (shop.userData.bins || []).forEach(m => shop.remove(m)); const bins = [], n = Math.max(1, Math.round(cats.length / 3)), step = Math.max(1, cats.length / n);
    for (let i = 0; i < n && i < 24; i++) { const c = cats[Math.floor(i * step)], m = new T.Mesh(new T.BoxGeometry(.24, .1, .26), M(BINC[c] || 0x999999)); m.position.set(.2 + (i % 12) * .27, 1.24, -5.2 - Math.floor(i / 12) * .3); shop.add(m); bins.push(m); }
    shop.userData.bins = bins; };
  W.setTraffic = v => traffic = v;
  W.setStorm = v => { storm = v; if (rain) rain.visible = v; };
  W.setLunch = v => lunchOpen = v;
  W.setStaff = n => staff.forEach((s, i) => s.g.visible = i < n);
  W.setHour = h => { hour = h; };
  W.setAuto = v => auto = v;
  W.playDay = (sec, cb, h0, h1) => { dayRun = { el: 0, dur: sec, h0: h0 || 9.5, h1: h1 || 23.2, cb }; };
  W.skipDay = () => { if (dayRun) dayRun.el = dayRun.dur; };
  W.onSale = f => onSale = f;
  W.popup = (t, good) => popup(t, .25, 4, .8, good);
  W.pause = v => { running = !v; if (!v) { last = performance.now(); requestAnimationFrame(loop); } };
  W.renderOnce = (h) => { if (h != null) hour = h; step(.016); R.render(scene, cam); };
  W.cameraPreset = (y, p, d) => { yaw = y; pitch = p; if (d) dist = d; };
  G.FSWORLD = W;
})(window);
