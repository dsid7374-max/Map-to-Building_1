import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createWaterMaterial } from './shaders.js';
import { STYLE_PALETTES } from './textures.js';

function rbox(parent, w, h, d, x, y, z, mat, r = 0.025, segs = 3, cast = true) {
  const rad = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segs, rad), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addAO(parent, aoTex, x, y, z, sx, sz, opacity = 0.48) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI * 0.5;
  m.position.set(x, y + 0.007, z);
  parent.add(m);
}

function addVase(parent, x, y, z, scale, mat) {
  const pts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.55 * scale, 0),
    new THREE.Vector2(0.95 * scale, 0.35 * scale), new THREE.Vector2(0.8 * scale, 0.78 * scale),
    new THREE.Vector2(0.36 * scale, 1.15 * scale), new THREE.Vector2(0.46 * scale, 1.38 * scale),
    new THREE.Vector2(0.35 * scale, 1.38 * scale),
  ];
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addIndoorPlant(parent, x, y, z, scale, mats, tex) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  addAO(g, tex.contactAO, 0, 0, 0, 0.9 * scale, 0.9 * scale, 0.46);
  const potPts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.18 * scale, 0),
    new THREE.Vector2(0.25 * scale, 0.32 * scale), new THREE.Vector2(0.22 * scale, 0.38 * scale),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), mats.terracottaCeramic);
  pot.castShadow = true; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.19 * scale, 14), mats.soil);
  soil.rotation.x = -Math.PI * 0.5; soil.position.y = 0.34 * scale; g.add(soil);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.3 * scale, 0), new THREE.Vector3(0.05 * scale, 0.72 * scale, -0.02 * scale),
    new THREE.Vector3(-0.04 * scale, 1.15 * scale, 0.04 * scale), new THREE.Vector3(0.02 * scale, 1.48 * scale, 0.01 * scale),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 12, 0.025 * scale, 7, false), mats.trunk));
  const leafGeo = new THREE.PlaneGeometry(0.24 * scale, 0.3 * scale);
  const leafMat = new THREE.MeshStandardMaterial({ map: tex.leafTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.42 });
  for (let i = 0; i < 26; i++) {
    const p = tCurve.getPoint(0.48 + (i / 26) * 0.52);
    const ang = i * 2.39996, rad = (0.08 + ((i * 37) % 10) * 0.026) * scale;
    const lf = new THREE.Mesh(leafGeo, leafMat);
    lf.position.set(p.x + Math.cos(ang) * rad, p.y + ((i % 3) - 1) * 0.07 * scale, p.z + Math.sin(ang) * rad);
    lf.rotation.set(0.55 + (i % 4) * 0.2, ang, (i % 2 === 0 ? 0.2 : -0.2));
    lf.castShadow = true; g.add(lf);
  }
  parent.add(g);
}

function addCurtains(parent, cx, cz, width, floorY, height, mat) {
  const g = new THREE.Group(); g.position.set(cx, floorY, cz);
  const pleats = 7;
  for (const side of [-1, 1]) {
    const baseX = side * (width * 0.5 + 0.16);
    const shape = new THREE.Shape();
    for (let i = 0; i <= pleats * 4; i++) {
      const u = i / (pleats * 4);
      const px = baseX + side * (u - 0.5) * 0.36;
      const pz = Math.sin(u * pleats * Math.PI * 2) * 0.045;
      if (i === 0) shape.moveTo(px, pz); else shape.lineTo(px, pz);
    }
    for (let i = pleats * 4; i >= 0; i--) {
      const u = i / (pleats * 4);
      shape.lineTo(baseX + side * (u - 0.5) * 0.36, Math.sin(u * pleats * Math.PI * 2) * 0.045 - 0.015);
    }
    const ext = new THREE.ExtrudeGeometry(shape, { depth: height - 0.04, bevelEnabled: false });
    ext.rotateX(-Math.PI * 0.5);
    const m = new THREE.Mesh(ext, mat); m.position.set(0, 0.02, 0.16);
    m.castShadow = true; g.add(m);
  }
  parent.add(g);
}

function addLuxuryCar(parent, x, y, z, bodyColor, isSuv, mats) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const bMat = new THREE.MeshPhysicalMaterial({ color: bodyColor, metalness: 0.72, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const wMat = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.7 });
  const len = isSuv ? 4.3 : 4.2, wid = isSuv ? 1.9 : 1.88, bh = isSuv ? 0.78 : 0.56, ch = isSuv ? 0.76 : 0.52;
  rbox(g, wid, bh, len, 0, 0.62, 0, bMat, 0.14, 3);
  rbox(g, wid - 0.16, ch, isSuv ? 2.65 : 2.1, 0, 0.62 + bh * 0.5 + ch * 0.42, isSuv ? 0.25 : 0.15, bMat, 0.18, 3);
  // Tinted cabin windows
  rbox(g, wid - 0.1, ch * 0.68, isSuv ? 2.45 : 1.9, 0, 0.62 + bh * 0.5 + ch * 0.45, isSuv ? 0.25 : 0.15, new THREE.MeshPhysicalMaterial({ color: '#18222a', roughness: 0.08, metalness: 0.5 }), 0.08, 2);
  // Wheels tucked cleanly inside wheel arches
  const wg = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 20);
  wg.rotateZ(Math.PI * 0.5);
  [[-wid * 0.44, 1.32], [wid * 0.44, 1.32], [-wid * 0.44, -1.32], [wid * 0.44, -1.32]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(wg, wMat); wh.position.set(wx, 0.35, wz); wh.castShadow = true; g.add(wh);
  });
  // Glowing LED halo headlights & rear tail strip
  const hlMat = new THREE.MeshStandardMaterial({ color: '#fff8e8', emissive: '#ffebb8', emissiveIntensity: 2.4 });
  const tlMat = new THREE.MeshStandardMaterial({ color: '#ff3322', emissive: '#ff2211', emissiveIntensity: 1.9 });
  [-wid * 0.32, wid * 0.32].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 18), hlMat);
    hl.position.set(hx, 0.72, -len * 0.5 - 0.01); g.add(hl);
  });
  rbox(g, wid * 0.72, 0.05, 0.04, 0, 0.74, len * 0.5 + 0.01, tlMat, 0.01, 1, false);
  parent.add(g);
}

function addGrandPiano(parent, x, y, z, mats) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.55;
  const black = new THREE.MeshPhysicalMaterial({ color: '#141315', roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05 });
  const s = new THREE.Shape();
  s.moveTo(-0.7, -0.75); s.lineTo(0.7, -0.75); s.lineTo(0.7, 0.1);
  s.bezierCurveTo(0.7, 0.95, 0.05, 1.15, -0.25, 0.85);
  s.bezierCurveTo(-0.62, 0.45, -0.7, 0.2, -0.7, -0.75);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }), black);
  body.rotation.x = Math.PI * 0.5; body.position.y = 0.96; body.castShadow = true; g.add(body);
  // Keyboard keys
  rbox(g, 1.32, 0.08, 0.22, 0, 0.78, -0.78, mats.ceramic, 0.01, 1);
  // 3 tapered legs
  [[-0.55, -0.58], [0.55, -0.58], [-0.15, 0.72]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.028, 0.74, 12), black);
    leg.position.set(lx, 0.37, lz); leg.castShadow = true; g.add(leg);
  });
  // Bench
  rbox(g, 0.85, 0.08, 0.38, 0, 0.48, -1.25, black, 0.02, 2);
  rbox(g, 0.78, 0.05, 0.34, 0, 0.54, -1.25, mats.boucle, 0.02, 2);
  parent.add(g);
}

function addGlassPetalChandelier(parent, x, y, z, glowMat, brassMat) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.015, 8, 42), brassMat);
  ring.rotation.x = Math.PI * 0.5; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.012, 8, 32), brassMat);
  ring2.rotation.x = Math.PI * 0.5; ring2.position.y = -0.14; g.add(ring2);
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: '#fff6e8', emissive: '#ffc980', emissiveIntensity: 0.75,
    roughness: 0.14, transparent: true, opacity: 0.84, clearcoat: 1.0,
  });
  const pGeo = new THREE.SphereGeometry(0.075, 10, 8);
  pGeo.scale(1.9, 0.22, 0.65);
  for (let i = 0; i < 42; i++) {
    const a = i * 2.39996;
    const rad = 0.22 + ((i * 19) % 10) * 0.095;
    const m = new THREE.Mesh(pGeo, i % 3 === 0 ? glowMat : petalMat);
    m.position.set(Math.cos(a) * rad, -0.06 + Math.sin(i * 1.4) * 0.18, Math.sin(a) * rad);
    m.rotation.set(0.28 * Math.sin(i), a, 0.22 * Math.cos(i));
    g.add(m);
  }
  parent.add(g);
}

export function buildCompleteResidence(rootGroup, tex, plan) {
  while (rootGroup.children.length) rootGroup.remove(rootGroup.children[0]);

  const pal = STYLE_PALETTES[plan.style] || STYLE_PALETTES.coastal;
  const interactables = [];
  const emissiveFixtures = [];
  const waterUniforms = [];
  const nightWindowMats = [];
  const streetLampMats = [];
  const floorGroups = [];
  const ceilingGroups = []; // hidden automatically in top-down dollhouse mode!
  const stairGroups = [];
  const solidColliders = [];

  const mats = {
    plaster: new THREE.MeshStandardMaterial({
      map: tex.plaster.map, roughnessMap: tex.plaster.roughnessMap, normalMap: tex.plaster.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38), color: '#e6d9c6', roughness: 0.88,
    }),
    ceiling: new THREE.MeshStandardMaterial({ map: tex.plaster.map, color: '#efe5d6', roughness: 0.92 }),
    trim: new THREE.MeshStandardMaterial({ color: '#c8b8a2', roughness: 0.6 }),
    travertine: new THREE.MeshStandardMaterial({
      map: tex.travertine.map, roughnessMap: tex.travertine.roughnessMap, normalMap: tex.travertine.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55), color: '#eadbc6', roughness: 0.36, metalness: 0.04,
    }),
    darkstone: new THREE.MeshStandardMaterial({
      map: tex.travertine.map, roughnessMap: tex.travertine.roughnessMap, color: '#3b3938', roughness: 0.28, metalness: 0.12,
    }),
    marble: new THREE.MeshPhysicalMaterial({
      map: tex.marble.map, roughnessMap: tex.marble.roughnessMap, normalMap: tex.marble.normalMap,
      clearcoat: 0.5, clearcoatRoughness: 0.14, roughness: 0.2,
    }),
    oak: new THREE.MeshStandardMaterial({
      map: tex.oak.map, roughnessMap: tex.oak.roughnessMap, normalMap: tex.oak.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55), color: pal.woodTint, roughness: 0.45,
    }),
    walnut: new THREE.MeshStandardMaterial({
      map: tex.oak.map, normalMap: tex.oak.normalMap, color: '#7a5639', roughness: 0.44,
    }),
    deck: new THREE.MeshStandardMaterial({
      map: tex.deck.map, normalMap: tex.deck.normalMap, color: '#cbbba4', roughness: 0.72,
    }),
    boucle: new THREE.MeshPhysicalMaterial({
      map: tex.fabric.map, normalMap: tex.fabric.normalMap, color: '#f2ebe0',
      roughness: 0.92, sheen: 0.6, sheenColor: new THREE.Color('#fff4e4'),
    }),
    accentFabric: new THREE.MeshPhysicalMaterial({
      map: tex.fabric.map, color: '#b5633e', roughness: 0.86, sheen: 0.45,
    }),
    secondaryFabric: new THREE.MeshPhysicalMaterial({
      map: tex.fabric.map, color: '#728981', roughness: 0.86, sheen: 0.45,
    }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: '#eee4d6', transparent: true, opacity: 0.85, roughness: 0.92, sheen: 0.6, side: THREE.DoubleSide,
    }),
    jute: new THREE.MeshStandardMaterial({ map: tex.fabric.map, color: '#cbb99e', roughness: 0.96 }),
    brass: new THREE.MeshStandardMaterial({ color: '#d0a762', roughness: 0.22, metalness: 0.92 }),
    frame: new THREE.MeshStandardMaterial({ color: '#24201c', roughness: 0.32, metalness: 0.68 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#fffcf7', roughness: 0.16, clearcoat: 0.65 }),
    terracottaCeramic: new THREE.MeshStandardMaterial({ color: '#bd7250', roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#dfeef2', transparent: true, opacity: 0.20, roughness: 0.04, clearcoat: 1.0, depthWrite: false,
    }),
    frostGlass: new THREE.MeshPhysicalMaterial({ color: '#e6ecee', transparent: true, opacity: 0.76, roughness: 0.65 }),
    railGlass: new THREE.MeshPhysicalMaterial({ color: '#cfe4e8', transparent: true, opacity: 0.26, roughness: 0.05, clearcoat: 1.0, depthWrite: false }),
    trunk: new THREE.MeshStandardMaterial({ color: '#6b533e', roughness: 0.94 }),
    soil: new THREE.MeshStandardMaterial({ color: '#33281e', roughness: 0.98 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: '#fff2d8', emissive: '#ffcb85', emissiveIntensity: 1.6, roughness: 0.35 }),
    coveGlow: new THREE.MeshStandardMaterial({ color: '#ffecd1', emissive: '#ffbf73', emissiveIntensity: 2.2, roughness: 0.4 }),
    ember: new THREE.MeshStandardMaterial({ color: '#ff9642', emissive: '#ff6f20', emissiveIntensity: 2.0, roughness: 0.6 }),
  };
  emissiveFixtures.push(mats.lampGlow, mats.coveGlow);

  const isUrban = plan.siteMode === 'urban_plot';

  plan.floors.forEach((fl) => {
    const fg = new THREE.Group(); fg.name = `floor_${fl.index}`;
    const cg = new THREE.Group(); cg.name = `ceil_${fl.index}`;
    const y0 = fl.elevationY;
    const fp = plan.footprint;
    const sb = (isUrban && fl.wallMassBounds) ? fl.wallMassBounds : fp;
    const slabH = 0.26;

    // Floor slab (split around primary stairwell opening; upper floors cantilever to wallMassBounds!)
    const floorBaseMat = fl.isRooftop ? mats.deck : mats.travertine;
    if (fl.stairHole && fl.index > 0) {
      const h = fl.stairHole;
      [
        [sb.xMin - 0.12, h.xMin, sb.zMin - 0.12, sb.zMax + 0.12],
        [h.xMax, sb.xMax + 0.12, sb.zMin - 0.12, sb.zMax + 0.12],
        [h.xMin, h.xMax, sb.zMin - 0.12, h.zMin],
        [h.xMin, h.xMax, h.zMax, sb.zMax + 0.12],
      ].forEach(([x0, x1, z0, z1]) => {
        if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
        const sl = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, slabH, z1 - z0), floorBaseMat);
        sl.position.set(0.5 * (x0 + x1), y0 - slabH * 0.5, 0.5 * (z0 + z1));
        sl.receiveShadow = true; sl.castShadow = true; fg.add(sl);
      });
      // Safety glass balustrade around every staircase opening
      (fl.stairHoles || [fl.stairHole]).forEach((sh) => {
        const rh = 1.0;
        const addRail = (rx0, rz0, rx1, rz1) => {
          const len = Math.hypot(rx1 - rx0, rz1 - rz0); if (len < 0.2) return;
          const g = new THREE.Group();
          g.position.set(0.5 * (rx0 + rx1), y0 + rh * 0.5, 0.5 * (rz0 + rz1));
          g.rotation.y = Math.atan2(rz1 - rz0, rx1 - rx0);
          g.add(new THREE.Mesh(new THREE.BoxGeometry(len, rh, 0.03), mats.railGlass));
          rbox(g, len + 0.04, 0.04, 0.05, 0, rh * 0.5, 0, mats.brass, 0.015, 2, false);
          fg.add(g);
        };
        addRail(sh.xMin, sh.zMin, sh.xMin, sh.zMax);
        addRail(sh.xMin, sh.zMin, sh.xMax, sh.zMin);
      });
    } else {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(sb.xMax - sb.xMin + 0.28, 0.36, sb.zMax - sb.zMin + 0.28), floorBaseMat);
      sl.position.set(0.5 * (sb.xMin + sb.xMax), y0 - 0.18, 0.5 * (sb.zMin + sb.zMax));
      sl.receiveShadow = true; fg.add(sl);
    }

    // Real Structural RCC Columns extracted directly from CAD `column hatch` layer!
    if (fl.columns?.length) {
      const colMat = new THREE.MeshStandardMaterial({ color: '#d8ccc0', roughness: 0.85 });
      fl.columns.forEach((col) => {
        rbox(fg, col.w, fl.height, col.d, col.x, y0 + fl.height * 0.5, col.z, colMat, 0.02, 1);
      });
    }

    // Real Driveway Apron + Exact Parked Vehicles extracted from CAD PDF layer `0`!
    if (isUrban && fl.index === 0 && fl.drivewayBand) {
      const db = fl.drivewayBand;
      const apron = new THREE.Mesh(new THREE.BoxGeometry(db.xMax - db.xMin + 0.3, 0.24, db.zMax - db.zMin + 0.3), mats.darkstone);
      apron.position.set(0.5 * (db.xMin + db.xMax), y0 - 0.14, 0.5 * (db.zMin + db.zMax));
      apron.receiveShadow = true; fg.add(apron);
      (fl.drivewayCars || []).forEach((car) => {
        addLuxuryCar(fg, car.x, y0 - 0.02, car.z, car.color || '#b82522', false, mats);
      });
    }

    // Room floor material inlays & glowing ceiling coves/downlights
    fl.rooms.forEach((rm) => {
      if (rm.isOutdoor) return;
      const [x0, x1, z0, z1] = rm.bounds;
      if (rm.floorMat === 'oak' && !fl.isRooftop) {
        const ov = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.04, 0.018, z1 - z0 - 0.04), mats.oak);
        ov.position.set(0.5 * (x0 + x1), y0 + 0.009, 0.5 * (z0 + z1)); ov.receiveShadow = true; fg.add(ov);
      } else if (rm.floorMat === 'darkstone' && !fl.isRooftop) {
        const ov = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.04, 0.018, z1 - z0 - 0.04), mats.darkstone);
        ov.position.set(0.5 * (x0 + x1), y0 + 0.009, 0.5 * (z0 + z1)); ov.receiveShadow = true; fg.add(ov);
      }
      if (!fl.isRooftop && (x1 - x0) > 1.8 && (z1 - z0) > 1.8) {
        const cx = 0.5 * (x0 + x1), cz = 0.5 * (z0 + z1);
        const rw = x1 - x0, rd = z1 - z0;
        const cStrip = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.5, rw - 1.2), 0.035, 0.065), mats.coveGlow);
        cStrip.position.set(cx, y0 + fl.height - 0.05, z0 + 0.45);
        cg.add(cStrip);
        for (const [dx, dz] of [[-rw * 0.25, -rd * 0.22], [rw * 0.25, rd * 0.22]]) {
          const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 16), mats.frame);
          trim.position.set(cx + dx, y0 + fl.height - 0.01, cz + dz); cg.add(trim);
          const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.026, 16), mats.lampGlow);
          bulb.position.set(cx + dx, y0 + fl.height - 0.016, cz + dz); cg.add(bulb);
        }
      }
    });

    // Ceiling & Cantilevered Slab (inside cg so top-down dollhouse reveals EVERY room cleanly!)
    if (!fl.isRooftop) {
      const overhang = isUrban ? 0.35 : 1.35;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(sb.xMax - sb.xMin + overhang, 0.28, sb.zMax - sb.zMin + overhang),
        mats.ceiling
      );
      cap.position.set(0.5 * (sb.xMin + sb.xMax), y0 + fl.height + 0.14, 0.5 * (sb.zMin + sb.zMax));
      cap.castShadow = true; cap.receiveShadow = true; cg.add(cap);
      if (!isUrban) {
        for (let x = fp.xMin + 1.0; x <= fp.xMax - 1.0; x += 2.6) {
          const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14), mats.coveGlow);
          sd.position.set(x, y0 + fl.height - 0.01, fp.zMin - 0.38); cg.add(sd);
        }
        rbox(cg, fp.xMax - fp.xMin + 1.38, 0.12, 0.08, 0.5 * (fp.xMin + fp.xMax), y0 + fl.height + 0.06, fp.zMin - 0.69, mats.walnut, 0.01, 1, false);
      } else {
        rbox(cg, sb.xMax - sb.xMin + 0.42, 0.12, 0.08, 0.5 * (sb.xMin + sb.xMax), y0 + fl.height + 0.08, sb.zMax + 0.18, mats.walnut, 0.01, 1, false);
      }
    }

    // Exterior balcony glass rail on upper floors
    if (!isUrban && !fl.isRooftop && fl.index > 0) {
      const bz = fp.zMin - 0.52;
      const bSlab = new THREE.Mesh(new THREE.BoxGeometry(fp.xMax - fp.xMin + 0.6, 0.16, 1.15), mats.deck);
      bSlab.position.set(0.5 * (fp.xMin + fp.xMax), y0 - 0.08, bz + 0.34); bSlab.castShadow = true; fg.add(bSlab);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(fp.xMax - fp.xMin + 0.4, 1.02, 0.03), mats.railGlass);
      rail.position.set(0.5 * (fp.xMin + fp.xMax), y0 + 0.51, bz - 0.2); fg.add(rail);
      rbox(fg, fp.xMax - fp.xMin + 0.45, 0.04, 0.06, 0.5 * (fp.xMin + fp.xMax), y0 + 1.02, bz - 0.2, mats.frame, 0.015, 2, false);
    } else if (isUrban && !fl.isRooftop && fl.index > 0) {
      const rLen = sb.xMax - sb.xMin;
      const rCx = 0.5 * (sb.xMin + sb.xMax);
      const rZ = sb.zMax + 0.08;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rLen, 1.0, 0.03), mats.railGlass);
      rail.position.set(rCx, y0 + 0.5, rZ); fg.add(rail);
      rbox(fg, rLen + 0.06, 0.05, 0.07, rCx, y0 + 1.0, rZ, mats.frame, 0.015, 2, false);
    }

    // Walls + cutouts + baseboards + mullions + drapes
    fl.walls.forEach((w) => {
      const [sx, sz] = w.start, [ex, ez] = w.end;
      const dx = ex - sx, dz = ez - sz, len = Math.hypot(dx, dz);
      if (len < 0.05) return;
      const wg = new THREE.Group();
      wg.position.set(sx, y0, sz); wg.rotation.y = Math.atan2(-dz, dx);

      const uCuts = new Set([0, len]), yCuts = new Set([0, fl.height]);
      const ops = w.openings || [];
      ops.forEach((o) => {
        uCuts.add(Math.max(0, Math.min(len, o.offset))); uCuts.add(Math.max(0, Math.min(len, o.offset + o.width)));
        yCuts.add(Math.max(0, Math.min(fl.height, o.sill))); yCuts.add(Math.max(0, Math.min(fl.height, o.head)));
      });
      const us = [...uCuts].sort((a, b) => a - b), ys = [...yCuts].sort((a, b) => a - b);
      const isOpen = (u, y) => ops.some((o) => u > o.offset + 0.001 && u < o.offset + o.width - 0.001 && y > o.sill + 0.001 && y < o.head - 0.001);

      for (let i = 0; i < us.length - 1; i++) {
        const u0 = us[i], u1 = us[i + 1]; if (u1 - u0 < 0.01) continue;
        const uc = 0.5 * (u0 + u1);
        for (let j = 0; j < ys.length - 1; j++) {
          const yy0 = ys[j], yy1 = ys[j + 1];
          if (yy1 - yy0 < 0.01 || isOpen(uc, 0.5 * (yy0 + yy1))) continue;
          const blk = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, yy1 - yy0, w.t), mats.plaster);
          blk.position.set(uc, 0.5 * (yy0 + yy1), 0); blk.castShadow = true; blk.receiveShadow = true; wg.add(blk);
          if (yy0 < 0.02) {
            const sk = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, 0.11, w.t + 0.03), mats.trim);
            sk.position.set(uc, 0.055, 0); wg.add(sk);
          }
        }
      }
      // Subtle vertical warm column wash light on solid exterior waterfront piers
      if (Math.abs(sz - fp.zMin) < 0.25 && len > 2.0) {
        const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.08), mats.coveGlow);
        sconce.position.set(0.18, 1.85, -w.t * 0.5 - 0.05); wg.add(sconce);
      }

      ops.forEach((op) => {
        const ocx = op.offset + op.width * 0.5, oh = op.head - op.sill, ocy = op.sill + oh * 0.5;
        const fw = 0.055, fd = w.t + 0.04;
        rbox(wg, op.width, fw, fd, ocx, op.head - fw * 0.5, 0, mats.frame, 0.008, 1);
        rbox(wg, op.width, fw, fd, ocx, op.sill + fw * 0.5, 0, mats.frame, 0.008, 1);
        rbox(wg, fw, oh, fd, op.offset + fw * 0.5, ocy, 0, mats.frame, 0.008, 1);
        rbox(wg, fw, oh, fd, op.offset + op.width - fw * 0.5, ocy, 0, mats.frame, 0.008, 1);
        if (op.type === 'window') {
          if (op.width > 1.8) rbox(wg, 0.04, oh, fd * 0.85, ocx, ocy, 0, mats.frame, 0.005, 1);
          const gl = new THREE.Mesh(new THREE.BoxGeometry(op.width - 0.08, oh - 0.08, 0.025), mats.glass);
          gl.position.set(ocx, ocy, 0); wg.add(gl);
          rbox(wg, op.width + 0.08, 0.035, w.t + 0.09, ocx, op.sill, 0, mats.marble, 0.008, 2);
          if (op.width >= 2.2 && op.sill <= 0.65) addCurtains(wg, ocx, 0, op.width - 0.2, 0.0, op.head + 0.14, mats.curtain);
        } else if (op.kind === 'sliding_glass') {
          const pw = (op.width - 0.1) * 0.5;
          const fixedG = new THREE.Mesh(new THREE.BoxGeometry(pw, oh - 0.08, 0.026), mats.glass);
          fixedG.position.set(ocx + pw * 0.5, ocy, -0.03); wg.add(fixedG);
          const slideG = new THREE.Group(); slideG.position.set(ocx - pw * 0.5, ocy, 0.03);
          const sg = new THREE.Mesh(new THREE.BoxGeometry(pw, oh - 0.08, 0.026), mats.glass); slideG.add(sg);
          rbox(slideG, 0.055, oh - 0.06, 0.06, pw * 0.5 - 0.025, 0, 0, mats.frame, 0.008, 1);
          rbox(slideG, 0.028, 0.6, 0.075, pw * 0.5 - 0.14, -0.25, 0.05, mats.brass, 0.012, 2);
          wg.add(slideG);
          const item = {
            open: false, progress: 0, hitMeshes: [sg], labelOpen: 'Open sliding glass door', labelClose: 'Close sliding glass door',
            update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 5); slideG.position.x = ocx - pw * 0.5 + this.progress * (pw - 0.18); },
          };
          sg.userData.interactable = item; interactables.push(item);
          addCurtains(wg, ocx, 0, op.width, 0.0, op.head + 0.14, mats.curtain);
        } else if (op.kind === 'pivot') {
          const pv = new THREE.Group(); pv.position.set(op.offset + 0.06, ocy, 0);
          const panel = rbox(pv, op.width - 0.08, oh - 0.06, 0.085, (op.width - 0.08) * 0.5, 0, 0, mats.walnut, 0.016, 2);
          for (let s = 0; s < 6; s++) rbox(pv, 0.04, oh - 0.12, 0.025, 0.14 + s * ((op.width - 0.28) / 5), 0, 0.048, mats.oak, 0.008, 1);
          rbox(pv, 0.032, 0.96, 0.08, op.width - 0.26, -0.06, 0.065, mats.brass, 0.012, 2);
          wg.add(pv);
          const item = {
            open: false, progress: 0, hitMeshes: [panel], labelOpen: 'Open front door', labelClose: 'Close front door',
            update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 4.5); pv.rotation.y = -this.progress * 1.24; },
          };
          panel.userData.interactable = item; interactables.push(item);
        } else {
          const pv = new THREE.Group(); pv.position.set(op.offset + 0.05, ocy, 0);
          const panel = rbox(pv, op.width - 0.06, oh - 0.04, 0.055, (op.width - 0.06) * 0.5, 0, 0, mats.oak, 0.012, 2);
          rbox(pv, 0.12, 0.026, 0.1, op.width - 0.18, -0.14, 0, mats.brass, 0.01, 2);
          wg.add(pv);
          const item = {
            open: true, progress: 0.85, hitMeshes: [panel], labelOpen: 'Open door', labelClose: 'Close door',
            update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 5); pv.rotation.y = this.progress * 1.26; },
          };
          panel.userData.interactable = item; interactables.push(item);
        }
      });
      fg.add(wg);
    });

    // Furnish every room!
    fl.rooms.forEach((rm) => furnishRoom(fg, cg, rm, y0, fl.height, mats, tex, interactables, emissiveFixtures, solidColliders, fl.index));

    // Rooftop pergola, lounge & fire bowl
    if (fl.isRooftop) {
      const rw = fp.xMax - fp.xMin, rd = fp.zMax - fp.zMin;
      const rcx = 0.5 * (fp.xMin + fp.xMax), rcz = 0.5 * (fp.zMin + fp.zMax);
      const bh = 1.08;
      [[fp.xMin, fp.zMin, fp.xMax, fp.zMin], [fp.xMin, fp.zMax, fp.xMax, fp.zMax], [fp.xMin, fp.zMin, fp.xMin, fp.zMax], [fp.xMax, fp.zMin, fp.xMax, fp.zMax]].forEach(([x0, z0, x1, z1]) => {
        const len = Math.hypot(x1 - x0, z1 - z0), pg = new THREE.Group();
        pg.position.set(0.5 * (x0 + x1), y0 + bh * 0.5, 0.5 * (z0 + z1)); pg.rotation.y = Math.atan2(z1 - z0, x1 - x0);
        pg.add(new THREE.Mesh(new THREE.BoxGeometry(len, bh - 0.14, 0.03), mats.railGlass));
        rbox(pg, len + 0.06, 0.14, 0.24, 0, -bh * 0.5 + 0.07, 0, mats.plaster, 0.02, 2);
        rbox(pg, len + 0.04, 0.045, 0.055, 0, bh * 0.5, 0, mats.frame, 0.015, 2, false);
        fg.add(pg);
      });
      const px = rcx - 2.0, pz = rcz - 0.5, pw = Math.min(7.8, rw * 0.55), pd = Math.min(5.6, rd * 0.58), ph = 2.75;
      for (const sx of [-pw * 0.5, pw * 0.5]) for (const sz of [-pd * 0.5, pd * 0.5]) rbox(fg, 0.16, ph, 0.16, px + sx, y0 + ph * 0.5, pz + sz, mats.walnut, 0.02, 2);
      rbox(fg, pw + 0.3, 0.18, 0.16, px, y0 + ph, pz - pd * 0.5, mats.walnut, 0.02, 2);
      rbox(fg, pw + 0.3, 0.18, 0.16, px, y0 + ph, pz + pd * 0.5, mats.walnut, 0.02, 2);
      for (let i = 0; i < 15; i++) rbox(fg, 0.07, 0.11, pd + 0.2, px - pw * 0.48 + (i / 14) * pw * 0.96, y0 + ph + 0.04, pz, mats.oak, 0.015, 1);
      addAO(fg, tex.contactAO, px, y0, pz, 4.4, 3.0, 0.45);
      rbox(fg, 3.6, 0.22, 0.95, px, y0 + 0.14, pz + 1.0, mats.oak, 0.04, 3);
      rbox(fg, 3.45, 0.19, 0.85, px, y0 + 0.34, pz + 1.0, mats.boucle, 0.07, 3);
      rbox(fg, 3.45, 0.42, 0.2, px, y0 + 0.56, pz + 1.38, mats.boucle, 0.07, 3);
      const bPts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0.62, 0.28), new THREE.Vector2(0.65, 0.38), new THREE.Vector2(0.55, 0.38)];
      const fb = new THREE.Mesh(new THREE.LatheGeometry(bPts, 28), mats.frame); fb.position.set(px, y0, pz - 0.55); fg.add(fb);
      const em = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mats.ember); em.scale.set(1.2, 0.35, 1.2); em.position.set(px, y0 + 0.33, pz - 0.55); fg.add(em);
      emissiveFixtures.push(mats.ember);
      addIndoorPlant(fg, px - pw * 0.48 - 0.7, y0, pz - pd * 0.44, 1.2, mats, tex);
      addIndoorPlant(fg, px + pw * 0.48 + 0.7, y0, pz - pd * 0.44, 1.1, mats, tex);
    }

    fg.add(cg);
    rootGroup.add(fg);
    floorGroups.push(fg);
    ceilingGroups.push(cg);
  });

  // Backlit Floating Oak Staircases
  (plan.stairs || []).forEach((st) => {
    const f0 = plan.floors[st.fromFloor], f1 = plan.floors[st.toFloor]; if (!f0 || !f1) return;
    const sg = new THREE.Group();
    const yStart = f0.elevationY, yEnd = f1.elevationY, steps = 16, rise = (yEnd - yStart) / steps, dz = (st.zEnd - st.zStart) / steps;
    const spine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(st.x, yStart + 0.06, st.zStart), new THREE.Vector3(st.x, yEnd - 0.08, st.zEnd)), 8, 0.09, 8, false), mats.frame);
    sg.add(spine);
    for (let i = 0; i < steps; i++) {
      const ty = yStart + (i + 0.7) * rise, tz = st.zStart + (i + 0.5) * dz;
      rbox(sg, st.width, 0.068, Math.abs(dz) * 1.18, st.x, ty, tz, mats.oak, 0.015, 2);
      // Warm LED tread underside accent strip!
      const strip = new THREE.Mesh(new THREE.BoxGeometry(st.width - 0.14, 0.018, 0.03), mats.coveGlow);
      strip.position.set(st.x, ty - 0.04, tz + (dz > 0 ? 0.06 : -0.06));
      sg.add(strip);
    }
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(st.x - st.width * 0.5 + 0.04, yStart + 0.96, st.zStart),
      new THREE.Vector3(st.x - st.width * 0.5 + 0.04, (yStart + yEnd) * 0.5 + 0.96, (st.zStart + st.zEnd) * 0.5),
      new THREE.Vector3(st.x - st.width * 0.5 + 0.04, yEnd + 0.96, st.zEnd),
    ]);
    sg.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 20, 0.024, 10, false), mats.brass));
    rootGroup.add(sg); stairGroups.push(sg);
  });

  // Exterior site environment: beachfront resort ONLY for coastal presets, urban residential plot for uploaded PDFs!
  if (isUrban) {
    buildUrbanPlotExterior(rootGroup, tex, plan, mats, nightWindowMats, streetLampMats);
  } else {
    buildWaterfrontExterior(rootGroup, tex, plan, mats, waterUniforms, nightWindowMats, streetLampMats);
  }

  return { interactables, emissiveFixtures, waterUniforms, nightWindowMats, streetLampMats, floorGroups, ceilingGroups, stairGroups, solidColliders };
}

function furnishRoom(parent, ceilGroup, rm, y0, ceilingH, mats, tex, interactables, emissiveFixtures, solidColliders, floorIndex) {
  if (rm.isOutdoor) return;
  const [x0, x1, z0, z1] = rm.bounds;
  const w = x1 - x0, d = z1 - z0, cx = 0.5 * (x0 + x1), cz = 0.5 * (z0 + z1);
  if (w < 0.9 || d < 0.9) return;

  if (rm.type === 'lift') {
    // Sleek brushed steel & frosted glass elevator shaft cabin
    const steelMat = new THREE.MeshStandardMaterial({ color: '#9ca3ab', metalness: 0.85, roughness: 0.28 });
    rbox(parent, w - 0.14, 0.08, d - 0.14, cx, y0 + 0.04, cz, mats.darkstone, 0.01, 1);
    rbox(parent, (w - 0.28) * 0.48, Math.min(2.25, ceilingH - 0.35), 0.06, cx - (w - 0.28) * 0.25, y0 + Math.min(2.25, ceilingH - 0.35) * 0.5, z1 - 0.14, steelMat, 0.01, 1);
    rbox(parent, (w - 0.28) * 0.48, Math.min(2.25, ceilingH - 0.35), 0.06, cx + (w - 0.28) * 0.25, y0 + Math.min(2.25, ceilingH - 0.35) * 0.5, z1 - 0.14, steelMat, 0.01, 1);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.03), mats.coveGlow);
    ind.position.set(cx, y0 + 2.38, z1 - 0.12); parent.add(ind);
    return;
  }

  if (rm.type === 'living' || rm.type === 'lounge') {
    const rug = new THREE.Mesh(new THREE.BoxGeometry(Math.min(4.4, w * 0.72), 0.022, Math.min(3.4, d * 0.56)), mats.jute);
    rug.position.set(cx, y0 + 0.011, cz); rug.receiveShadow = true; parent.add(rug);
    // Double rounded cream boucle sofas facing each other (matching frame 4!)
    const sw = Math.min(3.2, w * 0.52);
    addAO(parent, tex.contactAO, cx, y0, cz + 1.0, sw + 0.5, 1.3, 0.5);
    rbox(parent, sw, 0.16, 0.98, cx, y0 + 0.11, cz + 1.0, mats.oak, 0.03, 2);
    rbox(parent, sw, 0.22, 0.86, cx, y0 + 0.30, cz + 0.98, mats.boucle, 0.08, 4);
    rbox(parent, sw, 0.46, 0.22, cx, y0 + 0.5, cz + 1.38, mats.boucle, 0.08, 4);
    rbox(parent, 0.44, 0.36, 0.14, cx - sw * 0.32, y0 + 0.54, cz + 1.2, mats.accentFabric, 0.06, 3);
    rbox(parent, 0.44, 0.36, 0.14, cx + sw * 0.32, y0 + 0.54, cz + 1.2, mats.boucle, 0.06, 3);
    // Oval dark glass & bronze coffee table with glowing candles!
    const ct = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.05, 32), new THREE.MeshPhysicalMaterial({ color: '#1b1a18', roughness: 0.08, clearcoat: 1.0, metalness: 0.2 }));
    ct.scale.set(1.5, 1, 0.85); ct.position.set(cx, y0 + 0.38, cz - 0.18); ct.castShadow = true; parent.add(ct);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.34, 24), mats.frame);
    base.position.set(cx, y0 + 0.17, cz - 0.18); parent.add(base);
    [-0.25, 0.28].forEach((ox) => {
      const cdl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 14), mats.coveGlow);
      cdl.position.set(cx + ox, y0 + 0.46, cz - 0.15); parent.add(cdl);
    });
    addVase(parent, cx, y0 + 0.405, cz - 0.22, 0.14, mats.ceramic);
    // Glass-petal chandelier (hidden in dollhouse top-down so sofa reads clearly)
    addGlassPetalChandelier(ceilGroup, cx, y0 + ceilingH - 0.62, cz, mats.coveGlow, mats.brass);
    // Framed art + lush indoor tree
    const fArt = new THREE.Group(); fArt.position.set(x0 + 0.18, y0 + 1.72, cz); fArt.rotation.y = Math.PI * 0.5;
    rbox(fArt, 1.85, 1.25, 0.04, 0, 0, 0, mats.oak, 0.012, 2);
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 1.14), new THREE.MeshStandardMaterial({ map: tex.artLiving, roughness: 0.78 }));
    cv.position.z = 0.024; fArt.add(cv); parent.add(fArt);
    addIndoorPlant(parent, x0 + 0.7, y0, z0 + 0.7, 1.25, mats, tex);
    addIndoorPlant(parent, x1 - 0.7, y0, z0 + 0.7, 1.1, mats, tex);
  } else if (rm.type === 'garage') {
    // Illuminated 2-car gallery garage (obsidian SUV + crimson sports coupe facing out with glowing halo headlights!)
    addLuxuryCar(parent, cx - 1.28, y0, cz - 0.1, '#18191e', true, mats);
    addLuxuryCar(parent, cx + 1.28, y0, cz - 0.05, '#a81b23', false, mats);
    // Vertical warm LED wall accent bars
    [-1.1, 1.1].forEach((oz) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.5, 0.05), mats.coveGlow);
      strip.position.set(x0 + 0.16, y0 + 1.35, cz + oz); parent.add(strip);
      const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.5, 0.05), mats.coveGlow);
      stripR.position.set(x1 - 0.16, y0 + 1.35, cz + oz); parent.add(stripR);
    });
    // Linear LED ceiling beams
    [-1.25, 1.25].forEach((ox) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, d - 1.0), mats.coveGlow);
      b.position.set(cx + ox, y0 + ceilingH - 0.04, cz); ceilGroup.add(b);
    });
  } else if (rm.type === 'piano') {
    addGrandPiano(parent, cx, y0, cz - 0.2, mats);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.02, 2.8), mats.jute);
    rug.position.set(cx, y0 + 0.01, cz - 0.2); rug.receiveShadow = true; parent.add(rug);
  } else if (rm.type === 'kitchen') {
    const ix = cx - 0.15, iz = cz;
    rbox(parent, 0.7, 0.88, Math.min(4.0, d - 0.8), x1 - 0.52, y0 + 0.44, cz, mats.walnut, 0.02, 2);
    rbox(parent, 0.74, 0.05, Math.min(4.06, d - 0.74), x1 - 0.54, y0 + 0.905, cz, mats.marble, 0.018, 2);
    rbox(parent, 0.46, 0.025, 0.68, x1 - 0.56, y0 + 0.935, cz, mats.frame, 0.008, 1);
    const spout = new THREE.CatmullRomCurve3([new THREE.Vector3(x1 - 0.3, y0 + 0.93, cz), new THREE.Vector3(x1 - 0.3, y0 + 1.28, cz), new THREE.Vector3(x1 - 0.44, y0 + 1.35, cz), new THREE.Vector3(x1 - 0.54, y0 + 1.22, cz)]);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(spout, 16, 0.016, 10, false), mats.brass));
    rbox(parent, 0.38, 0.8, Math.min(3.2, d - 1.4), x1 - 0.36, y0 + 2.15, cz, mats.walnut, 0.015, 2);
    // Warm under-cabinet LED glow strip!
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, Math.min(3.1, d - 1.5)), mats.coveGlow);
    led.position.set(x1 - 0.38, y0 + 1.73, cz); parent.add(led);

    // Calacatta marble waterfall island with 3 interactive drawers facing -X
    addAO(parent, tex.contactAO, ix, y0, iz, 1.4, 2.7, 0.48);
    const island = new THREE.Group(); island.position.set(ix, y0, iz);
    rbox(island, 0.96, 0.88, 2.24, 0, 0.44, 0, mats.oak, 0.016, 2);
    rbox(island, 1.14, 0.065, 2.42, -0.04, 0.91, 0, mats.marble, 0.02, 3);
    addVase(island, 0, 0.94, -0.45, 0.14, mats.ceramic);
    const dLabels = [['Open cutlery drawer', 'Close cutlery drawer'], ['Open plates drawer', 'Close plates drawer'], ['Open mugs drawer', 'Close mugs drawer']];
    [-0.72, 0, 0.72].forEach((dz, idx) => {
      const dg = new THREE.Group(); dg.position.set(0, 0.52, dz);
      const front = rbox(dg, 0.045, 0.34, 0.67, -0.48, 0, 0, mats.oak, 0.014, 2);
      rbox(dg, 0.022, 0.025, 0.24, -0.52, 0.08, 0, mats.brass, 0.01, 2);
      rbox(dg, 0.74, 0.025, 0.62, -0.1, -0.13, 0, mats.walnut, 0.005, 1);
      if (idx === 1) {
        for (let p = 0; p < 4; p++) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.018, 20), mats.ceramic); pl.position.set(-0.18, -0.105 + p * 0.024, -0.14); dg.add(pl); }
        for (let b = 0; b < 3; b++) { const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.055, 18), mats.terracottaCeramic); bw.position.set(-0.18, -0.085 + b * 0.032, 0.14); dg.add(bw); }
      } else {
        for (let m = 0; m < 4; m++) { const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.095, 16), m % 2 === 0 ? mats.ceramic : mats.secondaryFabric); mg.position.set(-0.12 - (m % 2) * 0.16, -0.07, -0.12 + Math.floor(m / 2) * 0.18); dg.add(mg); }
      }
      island.add(dg);
      const item = {
        open: idx === 1, progress: idx === 1 ? 0.72 : 0, hitMeshes: [front], labelOpen: dLabels[idx][0], labelClose: dLabels[idx][1],
        update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 6); dg.position.x = -this.progress * 0.42; },
      };
      front.userData.interactable = item; interactables.push(item);
    });
    parent.add(island);
    [-0.36, 0.34].forEach((bx) => {
      rbox(parent, 0.36, 0.055, 0.36, ix + bx, y0 + 0.65, iz - 1.54, mats.oak, 0.025, 2);
      [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([dx, dz]) => rbox(parent, 0.032, 0.63, 0.032, ix + bx + dx, y0 + 0.315, iz - 1.54 + dz, mats.frame, 0.01, 1));
    });
  } else if (rm.type === 'dining') {
    addAO(parent, tex.contactAO, cx, y0, cz, 2.4, 3.0, 0.46);
    rbox(parent, 1.55, 0.065, 2.45, cx, y0 + 0.74, cz, mats.walnut, 0.025, 3);
    [[-0.55, -0.9], [0.55, -0.9], [-0.55, 0.9], [0.55, 0.9]].forEach(([dx, dz]) => rbox(parent, 0.09, 0.72, 0.09, cx + dx, y0 + 0.36, cz + dz, mats.walnut, 0.025, 2));
    [-0.75, 0, 0.75].forEach((oz) => [-1, 1].forEach((side) => {
      const chx = cx + side * 0.94;
      rbox(parent, 0.46, 0.055, 0.46, chx, y0 + 0.44, cz + oz, mats.oak, 0.02, 2);
      rbox(parent, 0.42, 0.065, 0.42, chx, y0 + 0.485, cz + oz, mats.boucle, 0.025, 2);
      rbox(parent, 0.055, 0.34, 0.44, chx + side * 0.21, y0 + 0.69, cz + oz, mats.oak, 0.02, 2);
      [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([dx, dz]) => rbox(parent, 0.036, 0.43, 0.036, chx + dx, y0 + 0.215, cz + oz + dz, mats.oak, 0.01, 1));
    }));
    addVase(parent, cx, y0 + 0.77, cz, 0.16, mats.ceramic);
    const pShade = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.coveGlow);
    pShade.position.set(cx, y0 + ceilingH - 1.1, cz); ceilGroup.add(pShade);
  } else if (rm.type === 'bedroom' || rm.type === 'master_bedroom') {
    const bx = cx, bz = cz + 0.55;
    const rug = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.6, w - 0.8), 0.02, Math.min(3.1, d - 1.2)), mats.jute);
    rug.position.set(bx, y0 + 0.01, bz - 0.1); rug.receiveShadow = true; parent.add(rug);
    addAO(parent, tex.contactAO, bx, y0, bz, 2.7, 2.6, 0.48);
    // Tufted vertical-channel headboard
    for (let i = -3; i <= 3; i++) rbox(parent, 0.34, 1.18, 0.14, bx + i * 0.34, y0 + 0.62, bz + 1.12, mats.boucle, 0.05, 2);
    rbox(parent, 2.25, 0.22, 2.08, bx, y0 + 0.14, bz, mats.oak, 0.04, 3);
    rbox(parent, 2.12, 0.28, 1.94, bx, y0 + 0.38, bz, mats.boucle, 0.08, 4);
    rbox(parent, 2.14, 0.11, 1.38, bx, y0 + 0.52, bz - 0.25, mats.secondaryFabric, 0.055, 3);
    rbox(parent, 0.68, 0.18, 0.42, bx - 0.46, y0 + 0.58, bz + 0.72, mats.boucle, 0.075, 3);
    rbox(parent, 0.68, 0.18, 0.42, bx + 0.46, y0 + 0.58, bz + 0.72, mats.boucle, 0.075, 3);
    rbox(parent, 0.58, 0.17, 0.22, bx, y0 + 0.57, bz + 0.52, mats.accentFabric, 0.07, 3);
    [-1.4, 1.4].forEach((nx) => {
      rbox(parent, 0.46, 0.44, 0.46, bx + nx, y0 + 0.22, bz + 0.88, mats.walnut, 0.03, 2);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), mats.coveGlow);
      gl.position.set(bx + nx, y0 + 0.56, bz + 0.88); parent.add(gl);
    });
    // Grounded vanity desk with side panel legs + boucle stool + ceramic lamp + terracotta art
    if (d > 4.5 && w > 4.2) {
      const dx = x1 - 0.68, dz = z0 + 2.2;
      rbox(parent, 0.56, 0.05, 1.52, dx, y0 + 0.74, dz, mats.walnut, 0.015, 2);
      [-0.68, 0.68].forEach((oz) => rbox(parent, 0.52, 0.72, 0.06, dx, y0 + 0.36, dz + oz, mats.walnut, 0.012, 2));
      rbox(parent, 0.44, 0.44, 0.44, dx - 0.52, y0 + 0.22, dz, mats.boucle, 0.08, 3);
      addVase(parent, dx, y0 + 0.765, dz - 0.42, 0.12, mats.ceramic);
      const fArt = new THREE.Group(); fArt.position.set(x1 - 0.18, y0 + 1.68, dz); fArt.rotation.y = -Math.PI * 0.5;
      rbox(fArt, 1.6, 1.35, 0.04, 0, 0, 0, mats.oak, 0.01, 1);
      const cv = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.24), new THREE.MeshStandardMaterial({ map: tex.artBed, roughness: 0.78 }));
      cv.position.z = 0.025; fArt.add(cv); parent.add(fArt);
      addIndoorPlant(parent, x0 + 0.65, y0, z0 + 0.7, 1.15, mats, tex);
    }
  } else if (rm.type === 'closet') {
    // Illuminated walk-in oak wardrobe millwork (matching frame 9 & 12!)
    rbox(parent, w - 0.8, 2.35, 0.58, cx, y0 + 1.175, z0 + 0.45, mats.walnut, 0.02, 2);
    for (let i = -2; i <= 2; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.1, 0.03), mats.coveGlow);
      strip.position.set(cx + i * 0.68, y0 + 1.2, z0 + 0.76); parent.add(strip);
    }
    rbox(parent, 1.1, 0.48, 0.55, cx, y0 + 0.24, cz + 0.4, mats.oak, 0.02, 2);
  } else if (rm.type === 'bath') {
    const tubPts = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0.4, 0.32),
      new THREE.Vector2(0.42, 0.55), new THREE.Vector2(0.36, 0.55), new THREE.Vector2(0.31, 0.14),
    ];
    if (w > 2.2) {
      const tub = new THREE.Mesh(new THREE.LatheGeometry(tubPts, 28), mats.ceramic);
      tub.scale.set(1.85, 1, 1); tub.position.set(cx, y0, z0 + 0.95); tub.castShadow = true; parent.add(tub);
      const spout = new THREE.CatmullRomCurve3([new THREE.Vector3(cx - 0.82, y0, z0 + 0.95), new THREE.Vector3(cx - 0.82, y0 + 0.88, z0 + 0.95), new THREE.Vector3(cx - 0.66, y0 + 0.95, z0 + 0.95)]);
      parent.add(new THREE.Mesh(new THREE.TubeGeometry(spout, 14, 0.018, 10, false), mats.brass));
    }
    rbox(parent, Math.min(1.15, w - 0.4), 0.36, 0.52, cx, y0 + 0.68, z1 - 0.45, mats.walnut, 0.02, 2);
    rbox(parent, Math.min(1.2, w - 0.35), 0.06, 0.56, cx, y0 + 0.89, z1 - 0.45, mats.marble, 0.018, 2);
    addVase(parent, cx, y0 + 0.92, z1 - 0.45, 0.14, mats.ceramic);
    const mir = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 10, 28), mats.brass);
    mir.position.set(cx, y0 + 1.56, z1 - 0.18); parent.add(mir);
  } else if (rm.type === 'gallery' || rm.type === 'hall') {
    if (w > 1.8 && d > 2.2) {
      const rug = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.018, d * 0.65), mats.jute);
      rug.position.set(cx, y0 + 0.009, cz - 0.1); rug.receiveShadow = true; parent.add(rug);
      addIndoorPlant(parent, x0 + 0.45, y0, z0 + 0.65, 0.95, mats, tex);
    }
  } else if (rm.type === 'office') {
    rbox(parent, 1.7, 0.06, 0.78, cx, y0 + 0.74, z1 - 0.9, mats.walnut, 0.02, 2);
    rbox(parent, 0.52, 0.34, 0.04, cx, y0 + 1.02, z1 - 0.78, mats.frame, 0.01, 1);
    rbox(parent, 0.46, 0.06, 0.46, cx, y0 + 0.48, z1 - 1.5, mats.boucle, 0.02, 2);
  }
}

function buildWaterfrontExterior(root, tex, plan, mats, waterUniforms, nightWindowMats, streetLampMats) {
  const fp = plan.footprint;
  const hw = fp.xMax, hd = fp.zMax;

  // Beach sand foreground & coastal land backdrop
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(420, 240), new THREE.MeshStandardMaterial({ color: '#9c8b78', roughness: 0.96 }));
  sand.rotation.x = -Math.PI * 0.5; sand.position.set(0, -0.36, 98); sand.receiveShadow = true; root.add(sand);
  // Private beach shoreline lip directly north of pool deck
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(180, 7.5), new THREE.MeshStandardMaterial({ color: '#ad9a84', roughness: 0.94 }));
  beach.rotation.x = -Math.PI * 0.5; beach.position.set(0, -0.35, -hd - 9.8); beach.receiveShadow = true; root.add(beach);

  // Shimmering Gulf water foreground (matches frames 1, 19, 20!)
  const seaMat = createWaterMaterial({ shallowColor: '#2d7a94', deepColor: '#0c2c42', opacity: 0.97, scale: 0.2, isPool: false });
  waterUniforms.push(seaMat.uniforms);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(660, 360, 24, 16), seaMat);
  sea.rotation.x = -Math.PI * 0.5; sea.position.set(0, -0.52, -hd - 193); root.add(sea);

  // Distant coastal city skyline silhouettes visible past both villa flanks
  const skyMat = new THREE.MeshStandardMaterial({ color: '#393245', roughness: 0.96 });
  const spireX = [-44, -35, -26, -18, 18, 26, 35, 44, -52, 52];
  const spireH = [26, 46, 34, 58, 52, 36, 48, 28, 22, 24];
  spireX.forEach((sx, i) => {
    const h = spireH[i];
    const tower = new THREE.Mesh(new THREE.BoxGeometry(i % 3 === 1 ? 3.8 : 6.4, h, 4.5), skyMat);
    tower.position.set(sx * 1.15, h * 0.5 - 1.5, hd + 95 + (i % 3) * 14);
    root.add(tower);
  });

  // Pool terrace apron + glowing infinity pool + underwater spotlight beacons!
  const tdX0 = -hw - 2.6, tdX1 = hw + 2.6, tdZ0 = -hd - 6.6, tdZ1 = -hd;
  const pX0 = Math.max(-hw - 0.5, -5.6 * (hw / 8.0));
  const pX1 = Math.min(hw - 2.2, 3.2 * (hw / 8.0));
  const pZ0 = -hd - 4.9, pZ1 = -hd - 1.1;
  [[tdX0, pX0, tdZ0, tdZ1], [pX1, tdX1, tdZ0, tdZ1], [pX0, pX1, pZ1, tdZ1], [pX0, pX1, tdZ0, pZ0]].forEach(([a, b, c, d]) => {
    if (b - a < 0.05 || d - c < 0.05) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.34, d - c), mats.deck);
    m.position.set(0.5 * (a + b), -0.21, 0.5 * (c + d)); m.receiveShadow = true; root.add(m);
  });
  const pw = pX1 - pX0, pd = pZ1 - pZ0, pcx = 0.5 * (pX0 + pX1), pcz = 0.5 * (pZ0 + pZ1);
  const pMat = new THREE.MeshStandardMaterial({ map: tex.poolMosaic, roughness: 0.22 });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pMat); pf.rotation.x = -Math.PI * 0.5; pf.position.set(pcx, -1.35, pcz); root.add(pf);
  [[pw, 1.3, pcx, -0.7, pZ1, Math.PI], [pw, 1.3, pcx, -0.7, pZ0, 0], [pd, 1.3, pX0, -0.7, pcz, Math.PI * 0.5], [pd, 1.3, pX1, -0.7, pcz, -Math.PI * 0.5]].forEach(([w, h, x, y, z, ry]) => {
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pMat); wm.position.set(x, y, z); wm.rotation.y = ry; root.add(wm);
  });
  // Glowing underwater LED spotlight dots along the North pool wall
  const poolDotMat = new THREE.MeshStandardMaterial({ color: '#aaf6ff', emissive: '#3fe0f5', emissiveIntensity: 2.2 });
  streetLampMats.push(poolDotMat);
  for (let i = 0; i < 6; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), poolDotMat);
    dot.position.set(pX0 + 0.8 + i * ((pw - 1.6) / 5), -0.45, pZ1 - 0.08);
    root.add(dot);
  }
  const poolMat = createWaterMaterial({ shallowColor: '#41b8c9', deepColor: '#0e586e', opacity: 0.78, scale: 1.0, isPool: true });
  waterUniforms.push(poolMat.uniforms);
  const poolSurf = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd, 24, 16), poolMat);
  poolSurf.rotation.x = -Math.PI * 0.5; poolSurf.position.set(pcx, -0.14, pcz); root.add(poolSurf);

  // East poolside sun loungers + dark teak pergola cabana (`11`) with grounded table legs & chairs!
  const lX = pX1 + 1.2;
  [-hd - 2.3, -hd - 3.7].forEach((lz) => {
    rbox(root, 1.9, 0.16, 0.68, lX, 0.12, lz, mats.oak, 0.03, 2);
    rbox(root, 1.82, 0.09, 0.62, lX, 0.25, lz, mats.boucle, 0.04, 2);
  });
  const cx = Math.min(hw - 0.6, pX1 + 3.6), cz = -hd - 3.0, cw = 3.2, cd = 3.8, ch = 2.65;
  for (const sx of [-cw * 0.5, cw * 0.5]) for (const sz of [-cd * 0.5, cd * 0.5]) rbox(root, 0.12, ch, 0.12, cx + sx, ch * 0.5 - 0.05, cz + sz, mats.frame, 0.02, 2);
  for (let i = 0; i < 10; i++) rbox(root, 0.06, 0.09, cd + 0.1, cx - cw * 0.48 + (i / 9) * cw * 0.96, ch, cz, mats.frame, 0.01, 1);
  // Grounded dining table + 4 chairs + ceramic vase centerpiece
  rbox(root, 1.38, 0.06, 1.88, cx, 0.72, cz, mats.walnut, 0.02, 2);
  [[-0.56, -0.80], [0.56, -0.80], [-0.56, 0.80], [0.56, 0.80]].forEach(([lx, lz]) => {
    rbox(root, 0.065, 0.75, 0.065, cx + lx, 0.34, cz + lz, mats.frame, 0.012, 1);
  });
  [-0.52, 0.52].forEach((oz) => [-1, 1].forEach((side) => {
    const chx = cx + side * 0.90;
    rbox(root, 0.42, 0.05, 0.42, chx, 0.40, cz + oz, mats.oak, 0.018, 2);
    rbox(root, 0.38, 0.06, 0.38, chx, 0.45, cz + oz, mats.boucle, 0.02, 2);
    [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].forEach(([lx, lz]) => {
      rbox(root, 0.032, 0.44, 0.032, chx + lx, 0.18, cz + oz + lz, mats.frame, 0.008, 1);
    });
  }));
  addVase(root, cx, 0.75, cz, 0.14, mats.ceramic);

  // Lush hedge & palm corridors flanking West & East sides + glowing warm garden bollard lamps!
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2b3e24', roughness: 0.94 });
  [-hw - 1.7, hw + 1.7].forEach((hx) => {
    rbox(root, 1.25, 1.15, hd * 2 + 8, hx, 0.22, -0.5, hedgeMat, 0.25, 2);
    // Warm glowing pathway bollard lights!
    for (let bz = -hd - 5.0; bz <= hd + 3.0; bz += 3.0) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.68, 10), mats.frame);
      post.position.set(hx + (hx < 0 ? 0.85 : -0.85), 0.02, bz); root.add(post);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 10), mats.coveGlow);
      lamp.position.set(hx + (hx < 0 ? 0.85 : -0.85), 0.30, bz); root.add(lamp);
    }
  });

  // Curved arched tropical palm rows lining both flanks
  const palmPos = [
    [-hw - 2.4, -hd - 4.5, 1.05, 0.2], [-hw - 2.6, -1.5, 1.1, 0.25], [-hw - 2.4, 3.8, 0.95, 0.15],
    [hw + 2.4, -hd - 4.5, 1.08, -0.2], [hw + 2.6, -1.2, 1.12, -0.25], [hw + 2.4, 4.0, 0.98, -0.15],
  ];
  const fGeo = new THREE.ConeGeometry(0.32, 2.55, 5, 6);
  const fpA = fGeo.attributes.position;
  for (let i = 0; i < fpA.count; i++) { const yy = fpA.getY(i) + 1.275; fpA.setY(i, yy); fpA.setZ(i, fpA.getZ(i) * 0.2 + yy * yy * 0.28); }
  fGeo.computeVertexNormals();
  const fi = new THREE.InstancedMesh(fGeo, new THREE.MeshStandardMaterial({ color: '#35542d', roughness: 0.72, side: THREE.DoubleSide }), palmPos.length * 14);
  const dummy = new THREE.Object3D(); let ci = 0;
  palmPos.forEach(([px, pz, sc, lean]) => {
    const h = 5.4 * sc;
    const trC = new THREE.CatmullRomCurve3([new THREE.Vector3(px, -0.35, pz), new THREE.Vector3(px + lean * 0.7, h * 0.5, pz), new THREE.Vector3(px + lean * 1.5, h - 0.35, pz)]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(trC, 12, 0.14 * sc, 8, false), mats.trunk));
    const tip = trC.getPoint(1);
    for (let k = 0; k < 14; k++) {
      const t = k % 2;
      dummy.position.set(tip.x, tip.y + t * 0.14, tip.z);
      dummy.rotation.set(0, (k / 14) * Math.PI * 2 + sc, 0);
      dummy.rotateX(t === 0 ? 0.6 : 1.04); dummy.scale.setScalar(sc * (t === 0 ? 0.88 : 1.08));
      dummy.updateMatrix(); fi.setMatrixAt(ci++, dummy.matrix);
    }
  });
  fi.instanceMatrix.needsUpdate = true; root.add(fi);

  // Neighboring coastal villas set cleanly behind the street & flanks
  const nwMat = new THREE.MeshStandardMaterial({ color: '#2b323a', emissive: '#ffcb80', emissiveIntensity: 0.65, roughness: 0.15 });
  nightWindowMats.push(nwMat);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 7.5), new THREE.MeshStandardMaterial({ color: '#26282e', roughness: 0.94 }));
  road.rotation.x = -Math.PI * 0.5; road.position.set(0, -0.33, hd + 7.5); road.receiveShadow = true; root.add(road);
  [[-26, hd + 21, 12, 6.2, 9.0], [0, hd + 23, 14, 5.4, 9.5], [26, hd + 21, 12, 6.0, 9.0], [-30, 0.5, 9.5, 5.8, 11.5], [30, 0.5, 9.5, 5.8, 11.5]].forEach(([x, z, w, h, d]) => {
    const ng = new THREE.Group(); ng.position.set(x, -0.35 + h * 0.5, z);
    rbox(ng, w, h, d, 0, 0, 0, new THREE.MeshStandardMaterial({ color: '#bfb2a2', roughness: 0.9 }), 0.08, 2);
    rbox(ng, w + 0.8, 0.32, d + 0.8, 0, h * 0.5 + 0.1, 0, mats.frame, 0.04, 1);
    [-w * 0.28, 0, w * 0.28].forEach((wx) => {
      const wn = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.65, 0.14), nwMat);
      wn.position.set(wx, h * 0.16, -d * 0.5 - 0.04); ng.add(wn);
    });
    root.add(ng);
  });
}

function buildUrbanPlotExterior(root, tex, plan, mats, nightWindowMats, streetLampMats) {
  const fp = plan.footprint;
  const hw = Math.max(Math.abs(fp.xMin), Math.abs(fp.xMax));
  const hd = Math.max(Math.abs(fp.zMin), Math.abs(fp.zMax));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: '#6b755b', roughness: 0.96 }));
  ground.rotation.x = -Math.PI * 0.5; ground.position.y = -0.38; ground.receiveShadow = true; root.add(ground);

  const plotPad = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 4.4, 0.14, hd * 2 + 4.0), mats.deck);
  plotPad.position.set(0, -0.31, 0); plotPad.receiveShadow = true; root.add(plotPad);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(260, 8.8), new THREE.MeshStandardMaterial({ color: '#262930', roughness: 0.92 }));
  road.rotation.x = -Math.PI * 0.5; road.position.set(0, -0.34, hd + 6.4); road.receiveShadow = true; root.add(road);
  const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(260, 0.14, 1.8), new THREE.MeshStandardMaterial({ color: '#b4aca0', roughness: 0.9 }));
  sidewalk.position.set(0, -0.29, hd + 2.1); sidewalk.receiveShadow = true; root.add(sidewalk);

  const dashMat = new THREE.MeshBasicMaterial({ color: '#cfc7b8' });
  for (let x = -54; x <= 54; x += 6) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.14), dashMat);
    dash.rotation.x = -Math.PI * 0.5; dash.position.set(x, -0.33, hd + 6.4); root.add(dash);
  }

  const cwMat = new THREE.MeshStandardMaterial({ color: '#cfc5b6', roughness: 0.9 });
  rbox(root, 0.24, 1.6, hd * 2 + 3.4, -hw - 1.9, 0.44, 0, cwMat, 0.02, 1);
  rbox(root, 0.24, 1.6, hd * 2 + 3.4, hw + 1.9, 0.44, 0, cwMat, 0.02, 1);
  rbox(root, hw * 2 + 4.0, 1.6, 0.24, 0, 0.44, -hd - 1.7, cwMat, 0.02, 1);

  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff3d8', emissive: '#ffcb85', emissiveIntensity: 1.8 });
  streetLampMats.push(lampMat);
  [-hw - 1.8, hw + 1.8].forEach((gx) => {
    rbox(root, 0.48, 2.0, 0.48, gx, 0.64, hd + 1.4, mats.plaster, 0.02, 1);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.36), lampMat);
    gl.position.set(gx, 1.72, hd + 1.4); root.add(gl);
  });

  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f4526', roughness: 0.92 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#3b5831', roughness: 0.85 });
  [-hw - 3.4, hw + 3.4].forEach((tx, idx) => {
    rbox(root, 0.95, 0.72, hd * 1.4, tx + (idx === 0 ? 1.5 : -1.5), 0.0, 0, hedgeMat, 0.18, 2);
    [-hd * 0.55, hd * 0.65].forEach((tz) => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.2, 8), mats.trunk);
      tr.position.set(tx, 1.25, tz); tr.castShadow = true; root.add(tr);
      const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1), canopyMat);
      cn.position.set(tx, 3.4, tz); cn.scale.set(1.1, 0.85, 1.1); cn.castShadow = true; root.add(cn);
    });
  });

  const nwMat = new THREE.MeshStandardMaterial({ color: '#2b323a', emissive: '#ffcb80', emissiveIntensity: 0.55, roughness: 0.2 });
  nightWindowMats.push(nwMat);
  [[-hw - 12, 0, 11, 7.2, hd * 1.25], [hw + 12, 0, 11, 6.8, hd * 1.15], [0, -hd - 14, hw * 1.55, 7.0, 9.5]].forEach(([x, z, w, h, d]) => {
    const ng = new THREE.Group(); ng.position.set(x, -0.35 + h * 0.5, z);
    rbox(ng, w, h, d, 0, 0, 0, new THREE.MeshStandardMaterial({ color: '#bdb3a6', roughness: 0.92 }), 0.06, 1);
    rbox(ng, w + 0.6, 0.3, d + 0.6, 0, h * 0.5 + 0.12, 0, mats.frame, 0.03, 1);
    [-w * 0.26, w * 0.26].forEach((wx) => {
      const wn = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.12), nwMat);
      wn.position.set(wx, h * 0.16, d * 0.5 + 0.04); ng.add(wn);
    });
    root.add(ng);
  });
}
