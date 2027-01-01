import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createWaterMaterial } from './shaders.js';
import { STYLE_PALETTES } from './textures.js';

/** Helper: smooth beveled box (eliminates harsh 90° CG edges) */
function rbox(parent, w, h, d, x, y, z, mat, r = 0.025, segs = 3, cast = true) {
  const rad = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segs, rad), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Helper: soft radial Contact AO shadow decal grounded beneath furniture/props */
function addAO(parent, aoTex, x, y, z, sx, sz, opacity = 0.45) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI * 0.5;
  m.position.set(x, y + 0.006, z);
  parent.add(m);
}

/** Helper: sculpted ceramic vase / lamp base via LatheGeometry */
function addVase(parent, x, y, z, scale, mat) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55 * scale, 0.0),
    new THREE.Vector2(0.95 * scale, 0.35 * scale),
    new THREE.Vector2(0.82 * scale, 0.78 * scale),
    new THREE.Vector2(0.36 * scale, 1.15 * scale),
    new THREE.Vector2(0.45 * scale, 1.38 * scale),
    new THREE.Vector2(0.36 * scale, 1.38 * scale),
    new THREE.Vector2(0.28 * scale, 1.1 * scale),
  ];
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Helper: realistic indoor potted olive/fiddle-leaf tree with alpha leaf cards */
function addIndoorPlant(parent, x, y, z, scale, mats, tex) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addAO(g, tex.contactAO, 0, 0, 0, 0.9 * scale, 0.9 * scale, 0.42);
  // Sculpted terracotta planter pot
  const potPts = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.18 * scale, 0),
    new THREE.Vector2(0.25 * scale, 0.32 * scale), new THREE.Vector2(0.22 * scale, 0.38 * scale),
    new THREE.Vector2(0.20 * scale, 0.35 * scale),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), mats.terracottaCeramic);
  pot.castShadow = true; pot.receiveShadow = true;
  g.add(pot);
  // Dark soil disc
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.19 * scale, 16), mats.soil);
  soil.rotation.x = -Math.PI * 0.5;
  soil.position.y = 0.34 * scale;
  g.add(soil);
  // Curved natural trunk via TubeGeometry
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.3 * scale, 0),
    new THREE.Vector3(0.05 * scale, 0.72 * scale, -0.02 * scale),
    new THREE.Vector3(-0.04 * scale, 1.15 * scale, 0.04 * scale),
    new THREE.Vector3(0.02 * scale, 1.48 * scale, 0.01 * scale),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.026 * scale, 7, false), mats.trunk);
  trunk.castShadow = true;
  g.add(trunk);
  // Layered angled glossy leaf cards
  const leafGeo = new THREE.PlaneGeometry(0.22 * scale, 0.28 * scale);
  const leafMat = new THREE.MeshStandardMaterial({
    map: tex.leafTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.45,
  });
  for (let i = 0; i < 24; i++) {
    const t = 0.5 + (i / 24) * 0.5;
    const p = trunkCurve.getPoint(t);
    const ang = i * 2.39996;
    const rad = (0.08 + ((i * 37) % 10) * 0.026) * scale;
    const lf = new THREE.Mesh(leafGeo, leafMat);
    lf.position.set(p.x + Math.cos(ang) * rad, p.y + ((i % 3) - 1) * 0.07 * scale, p.z + Math.sin(ang) * rad);
    lf.rotation.set(0.55 + (i % 4) * 0.2, ang, (i % 2 === 0 ? 0.2 : -0.2));
    lf.castShadow = true;
    g.add(lf);
  }
  parent.add(g);
}

/** Helper: pleated flowing linen curtain drapes flanking big windows */
function addCurtains(parent, cx, cz, width, floorY, height, alongX, mat) {
  const g = new THREE.Group();
  g.position.set(cx, floorY, cz);
  if (!alongX) g.rotation.y = Math.PI * 0.5;
  const pleats = 7;
  for (const side of [-1, 1]) {
    const baseX = side * (width * 0.5 + 0.16);
    const pts = [];
    for (let i = 0; i <= pleats * 4; i++) {
      const u = i / (pleats * 4);
      pts.push(new THREE.Vector3(baseX + side * (u - 0.5) * 0.36, 0, Math.sin(u * pleats * Math.PI * 2) * 0.045));
    }
    const shape = new THREE.Shape();
    pts.forEach((p, idx) => (idx === 0 ? shape.moveTo(p.x, p.z) : shape.lineTo(p.x, p.z)));
    for (let i = pts.length - 1; i >= 0; i--) shape.lineTo(pts[i].x, pts[i].z - 0.015);
    const ext = new THREE.ExtrudeGeometry(shape, { depth: height - 0.04, bevelEnabled: false, steps: 1 });
    ext.rotateX(-Math.PI * 0.5);
    const m = new THREE.Mesh(ext, mat);
    m.position.set(0, 0.02, 0.14);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  parent.add(g);
}

/**
 * Main scene builder — builds the complete multi-floor building, smooth furniture,
 * floating glass staircases, rooftop pergola lounge, pool, curved street, and horizon.
 */
export function buildCompleteResidence(rootGroup, tex, plan) {
  // Dispose previous group children cleanly when switching presets or uploading a plan
  while (rootGroup.children.length) {
    const c = rootGroup.children[0];
    rootGroup.remove(c);
  }

  const pal = STYLE_PALETTES[plan.style] || STYLE_PALETTES.coastal;
  const interactables = [];
  const emissiveFixtures = [];
  const waterUniforms = [];
  const nightWindowMats = [];
  const streetLampMats = [];
  const floorGroups = [];
  const stairGroups = [];
  const roofObjects = [];
  const solidColliders = []; // { floorIndex, xMin, xMax, zMin, zMax }

  const mats = {
    plaster: new THREE.MeshStandardMaterial({
      map: tex.plaster.map, roughnessMap: tex.plaster.roughnessMap, normalMap: tex.plaster.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32), color: pal.wall, roughness: 0.9,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      map: tex.plaster.map, color: pal.ceiling, roughness: 0.93,
    }),
    trim: new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.65 }),
    travertine: new THREE.MeshStandardMaterial({
      map: tex.travertine.map, roughnessMap: tex.travertine.roughnessMap, normalMap: tex.travertine.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.42, metalness: 0.04,
    }),
    marble: new THREE.MeshPhysicalMaterial({
      map: tex.marble.map, roughnessMap: tex.marble.roughnessMap, normalMap: tex.marble.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.45, clearcoatRoughness: 0.16, roughness: 0.22,
    }),
    oak: new THREE.MeshStandardMaterial({
      map: tex.oak.map, roughnessMap: tex.oak.roughnessMap, normalMap: tex.oak.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5), color: pal.woodTint, roughness: 0.48,
    }),
    walnut: new THREE.MeshStandardMaterial({
      map: tex.oak.map, normalMap: tex.oak.normalMap, color: '#9c7350', roughness: 0.46,
    }),
    deck: new THREE.MeshStandardMaterial({
      map: tex.deck.map, normalMap: tex.deck.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughness: 0.78,
    }),
    boucle: new THREE.MeshPhysicalMaterial({
      map: tex.fabric.map, normalMap: tex.fabric.normalMap, color: pal.sofa,
      roughness: 0.92, sheen: 0.55, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff'),
    }),
    accentFabric: new THREE.MeshPhysicalMaterial({
      map: tex.fabric.map, color: pal.accent, roughness: 0.88, sheen: 0.45,
    }),
    secondaryFabric: new THREE.MeshPhysicalMaterial({
      map: tex.fabric.map, color: pal.secondary, roughness: 0.88, sheen: 0.45,
    }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: '#f5f0e7', transparent: true, opacity: 0.84, roughness: 0.92, sheen: 0.6, side: THREE.DoubleSide,
    }),
    jute: new THREE.MeshStandardMaterial({
      map: tex.fabric.map, normalMap: tex.fabric.normalMap, color: '#dfd1ba', roughness: 0.96,
    }),
    brass: new THREE.MeshStandardMaterial({ color: pal.metal, roughness: 0.22, metalness: 0.92 }),
    frame: new THREE.MeshStandardMaterial({ color: pal.frame, roughness: 0.34, metalness: 0.65 }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: '#fffdf9', roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.12,
    }),
    terracottaCeramic: new THREE.MeshStandardMaterial({ color: '#c47958', roughness: 0.48 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#e2f1f4', transparent: true, opacity: 0.20, roughness: 0.04, metalness: 0.0,
      reflectivity: 0.95, clearcoat: 1.0, depthWrite: false,
    }),
    frostGlass: new THREE.MeshPhysicalMaterial({
      color: '#e9eff1', transparent: true, opacity: 0.78, roughness: 0.65,
    }),
    railGlass: new THREE.MeshPhysicalMaterial({
      color: '#d9ecef', transparent: true, opacity: 0.28, roughness: 0.05, clearcoat: 1.0, depthWrite: false,
    }),
    trunk: new THREE.MeshStandardMaterial({ color: '#785e47', roughness: 0.92 }),
    soil: new THREE.MeshStandardMaterial({ color: '#3b2f24', roughness: 0.98 }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: '#fff5e2', emissive: '#ffd296', emissiveIntensity: 0.65, roughness: 0.4,
    }),
    ember: new THREE.MeshStandardMaterial({
      color: '#ff9642', emissive: '#ff6f20', emissiveIntensity: 1.6, roughness: 0.6,
    }),
  };
  emissiveFixtures.push(mats.lampGlow);

  // Build each floor!
  plan.floors.forEach((fl) => {
    const fg = new THREE.Group();
    fg.name = `floor_${fl.index}`;
    const y0 = fl.elevationY;
    const fp = plan.footprint;
    const slabH = 0.25;

    // ── Floor slab (split cleanly around stairwell opening if present) ──
    const floorBaseMat = fl.isRooftop ? mats.deck : mats.travertine;
    if (fl.stairHole && fl.index > 0) {
      const h = fl.stairHole;
      const pieces = [
        [fp.xMin - 0.12, h.xMin, fp.zMin - 0.12, fp.zMax + 0.12],
        [h.xMax, fp.xMax + 0.12, fp.zMin - 0.12, fp.zMax + 0.12],
        [h.xMin, h.xMax, fp.zMin - 0.12, h.zMin],
        [h.xMin, h.xMax, h.zMax, fp.zMax + 0.12],
      ];
      pieces.forEach(([x0, x1, z0, z1]) => {
        if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
        const sl = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, slabH, z1 - z0), floorBaseMat);
        sl.position.set(0.5 * (x0 + x1), y0 - slabH * 0.5, 0.5 * (z0 + z1));
        sl.receiveShadow = true; sl.castShadow = true;
        fg.add(sl);
      });
      // Safety glass balustrade around stairwell opening
      const rh = 1.0;
      const addRail = (rx0, rz0, rx1, rz1) => {
        const len = Math.hypot(rx1 - rx0, rz1 - rz0);
        if (len < 0.2) return;
        const g = new THREE.Group();
        g.position.set(0.5 * (rx0 + rx1), y0 + rh * 0.5, 0.5 * (rz0 + rz1));
        g.rotation.y = Math.atan2(rz1 - rz0, rx1 - rx0);
        const p = new THREE.Mesh(new THREE.BoxGeometry(len, rh, 0.03), mats.railGlass);
        g.add(p);
        rbox(g, len + 0.04, 0.04, 0.05, 0, rh * 0.5, 0, mats.brass, 0.015, 2, false);
        fg.add(g);
      };
      addRail(h.xMin, h.zMin, h.xMin, h.zMax);
      addRail(h.xMin, h.zMin, h.xMax, h.zMin);
    } else {
      const w = fp.xMax - fp.xMin + 0.24;
      const d = fp.zMax - fp.zMin + 0.24;
      const sl = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), floorBaseMat);
      sl.position.set(0.5 * (fp.xMin + fp.xMax), y0 - 0.175, 0.5 * (fp.zMin + fp.zMax));
      sl.receiveShadow = true;
      fg.add(sl);
    }

    // Room floor finishes (wide-plank oak / travertine inlays)
    fl.rooms.forEach((rm) => {
      const [x0, x1, z0, z1] = rm.bounds;
      if (rm.floorMat === 'oak' && !fl.isRooftop) {
        const overlay = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.04, 0.016, z1 - z0 - 0.04), mats.oak);
        overlay.position.set(0.5 * (x0 + x1), y0 + 0.008, 0.5 * (z0 + z1));
        overlay.receiveShadow = true;
        fg.add(overlay);
      }
      // Subtle recessed ceiling LED downlights per room
      if (!fl.isRooftop) {
        const cx = 0.5 * (x0 + x1), cz = 0.5 * (z0 + z1);
        for (const [dx, dz] of [[-0.9, -0.8], [0.9, 0.8]]) {
          const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 16), mats.frame);
          trim.position.set(cx + dx, y0 + fl.height - 0.01, cz + dz);
          fg.add(trim);
          const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.024, 16), mats.lampGlow);
          bulb.position.set(cx + dx, y0 + fl.height - 0.015, cz + dz);
          fg.add(bulb);
        }
      }
    });

    // ── Walls with true cutouts, baseboards, casings, mullions & drapes ──
    fl.walls.forEach((w) => {
      const [sx, sz] = w.start, [ex, ez] = w.end;
      const dx = ex - sx, dz = ez - sz;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) return;
      const ang = Math.atan2(-dz, dx);
      const wg = new THREE.Group();
      wg.position.set(sx, y0, sz);
      wg.rotation.y = ang;

      const uCuts = new Set([0, len]);
      const yCuts = new Set([0, fl.height]);
      const ops = w.openings || [];
      ops.forEach((o) => {
        uCuts.add(Math.max(0, Math.min(len, o.offset)));
        uCuts.add(Math.max(0, Math.min(len, o.offset + o.width)));
        yCuts.add(Math.max(0, Math.min(fl.height, o.sill)));
        yCuts.add(Math.max(0, Math.min(fl.height, o.head)));
      });
      const us = [...uCuts].sort((a, b) => a - b);
      const ys = [...yCuts].sort((a, b) => a - b);
      const isOpen = (u, y) => ops.some((o) => u > o.offset + 0.001 && u < o.offset + o.width - 0.001 && y > o.sill + 0.001 && y < o.head - 0.001);

      for (let i = 0; i < us.length - 1; i++) {
        const u0 = us[i], u1 = us[i + 1];
        if (u1 - u0 < 0.01) continue;
        const uc = 0.5 * (u0 + u1);
        for (let j = 0; j < ys.length - 1; j++) {
          const yy0 = ys[j], yy1 = ys[j + 1];
          if (yy1 - yy0 < 0.01 || isOpen(uc, 0.5 * (yy0 + yy1))) continue;
          const blk = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, yy1 - yy0, w.t), mats.plaster);
          blk.position.set(uc, 0.5 * (yy0 + yy1), 0);
          blk.castShadow = true; blk.receiveShadow = true;
          wg.add(blk);
          // Architectural baseboard skirting along floor segments
          if (yy0 < 0.02) {
            const sk = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, 0.11, w.t + 0.028), mats.trim);
            sk.position.set(uc, 0.055, 0);
            wg.add(sk);
          }
        }
      }

      // Windows & Doors
      ops.forEach((op) => {
        const ocx = op.offset + op.width * 0.5;
        const oh = op.head - op.sill;
        const ocy = op.sill + oh * 0.5;
        // Slender anodized aluminum casing frame
        const fw = 0.055, fd = w.t + 0.035;
        rbox(wg, op.width, fw, fd, ocx, op.head - fw * 0.5, 0, mats.frame, 0.008, 1);
        rbox(wg, op.width, fw, fd, ocx, op.sill + fw * 0.5, 0, mats.frame, 0.008, 1);
        rbox(wg, fw, oh, fd, op.offset + fw * 0.5, ocy, 0, mats.frame, 0.008, 1);
        rbox(wg, fw, oh, fd, op.offset + op.width - fw * 0.5, ocy, 0, mats.frame, 0.008, 1);

        if (op.type === 'window') {
          if (op.width > 1.8) rbox(wg, 0.04, oh, fd * 0.85, ocx, ocy, 0, mats.frame, 0.005, 1);
          const isBath = Math.abs(sz - fp.zMax) < 0.3 && sx > 2.5 && fl.index === 0;
          const gl = new THREE.Mesh(new THREE.BoxGeometry(op.width - 0.08, oh - 0.08, 0.024), isBath ? mats.frostGlass : mats.glass);
          gl.position.set(ocx, ocy, 0);
          wg.add(gl);
          // Stone sill ledge
          rbox(wg, op.width + 0.08, 0.035, w.t + 0.08, ocx, op.sill, 0, mats.marble, 0.008, 2);
          // Flowing pleated linen curtains beside large non-bath windows
          if (!isBath && op.width >= 2.2 && op.sill <= 0.65) {
            addCurtains(wg, ocx, 0, op.width - 0.25, 0.0, op.head + 0.14, true, mats.curtain);
          }
        } else if (op.kind === 'sliding_glass') {
          const pw = (op.width - 0.1) * 0.5;
          const fixedG = new THREE.Mesh(new THREE.BoxGeometry(pw, oh - 0.08, 0.026), mats.glass);
          fixedG.position.set(ocx + pw * 0.5, ocy, -0.03);
          wg.add(fixedG);
          const slideG = new THREE.Group();
          slideG.position.set(ocx - pw * 0.5, ocy, 0.03);
          const sg = new THREE.Mesh(new THREE.BoxGeometry(pw, oh - 0.08, 0.026), mats.glass);
          slideG.add(sg);
          rbox(slideG, 0.055, oh - 0.06, 0.06, pw * 0.5 - 0.025, 0, 0, mats.frame, 0.008, 1);
          rbox(slideG, 0.028, 0.58, 0.075, pw * 0.5 - 0.14, -0.25, 0.05, mats.brass, 0.012, 2);
          wg.add(slideG);
          const item = {
            open: false, progress: 0, hitMeshes: [sg],
            labelOpen: 'Open sliding glass door', labelClose: 'Close sliding glass door',
            update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 5); slideG.position.x = ocx - pw * 0.5 + this.progress * (pw - 0.18); },
          };
          sg.userData.interactable = item;
          interactables.push(item);
          addCurtains(wg, ocx, 0, op.width, 0.0, op.head + 0.15, true, mats.curtain);
        } else if (op.kind === 'pivot') {
          const pv = new THREE.Group();
          pv.position.set(op.offset + 0.06, ocy, 0);
          const panel = rbox(pv, op.width - 0.08, oh - 0.06, 0.08, (op.width - 0.08) * 0.5, 0, 0, mats.walnut, 0.016, 2);
          for (let s = 0; s < 6; s++) rbox(pv, 0.04, oh - 0.12, 0.025, 0.14 + s * ((op.width - 0.28) / 5), 0, 0.048, mats.oak, 0.008, 1);
          rbox(pv, 0.032, 0.92, 0.08, op.width - 0.26, -0.08, 0.065, mats.brass, 0.012, 2);
          rbox(pv, 0.032, 0.92, 0.08, op.width - 0.26, -0.08, -0.065, mats.brass, 0.012, 2);
          wg.add(pv);
          const item = {
            open: true, progress: 0.78, hitMeshes: [panel],
            labelOpen: 'Open front door', labelClose: 'Close front door',
            update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 4.5); pv.rotation.y = -this.progress * 1.24; },
          };
          panel.userData.interactable = item;
          interactables.push(item);
        } else {
          // Hinged interior oak door
          const pv = new THREE.Group();
          pv.position.set(op.offset + 0.05, ocy, 0);
          const panel = rbox(pv, op.width - 0.06, oh - 0.04, 0.055, (op.width - 0.06) * 0.5, 0, 0, mats.oak, 0.012, 2);
          rbox(pv, 0.12, 0.026, 0.1, op.width - 0.18, -0.14, 0, mats.brass, 0.01, 2);
          wg.add(pv);
          const item = {
            open: true, progress: 0.85, hitMeshes: [panel],
            labelOpen: 'Open door', labelClose: 'Close door',
            update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 5); pv.rotation.y = this.progress * 1.26; },
          };
          panel.userData.interactable = item;
          interactables.push(item);
        }
      });

      fg.add(wg);
    });

    // ── Furnish each room with smooth high-detail models & Contact AO ──
    fl.rooms.forEach((rm) => {
      furnishRoom(fg, rm, y0, fl.height, mats, tex, interactables, emissiveFixtures, solidColliders, fl.index);
    });

    // ── Rooftop Terrace Pergola, Glass Parapet, Lounge & Fire Bowl! ──
    if (fl.isRooftop) {
      const rw = fp.xMax - fp.xMin, rd = fp.zMax - fp.zMin;
      const rcx = 0.5 * (fp.xMin + fp.xMax), rcz = 0.5 * (fp.zMin + fp.zMax);
      // Perimeter glass parapet balustrade
      const bh = 1.08;
      const addParapet = (x0, z0, x1, z1) => {
        const len = Math.hypot(x1 - x0, z1 - z0);
        const pg = new THREE.Group();
        pg.position.set(0.5 * (x0 + x1), y0 + bh * 0.5, 0.5 * (z0 + z1));
        pg.rotation.y = Math.atan2(z1 - z0, x1 - x0);
        pg.add(new THREE.Mesh(new THREE.BoxGeometry(len, bh - 0.14, 0.03), mats.railGlass));
        rbox(pg, len + 0.06, 0.14, 0.24, 0, -bh * 0.5 + 0.07, 0, mats.plaster, 0.02, 2);
        rbox(pg, len + 0.04, 0.045, 0.055, 0, bh * 0.5, 0, mats.frame, 0.015, 2, false);
        fg.add(pg);
      };
      addParapet(fp.xMin, fp.zMin, fp.xMax, fp.zMin);
      addParapet(fp.xMin, fp.zMax, fp.xMax, fp.zMax);
      addParapet(fp.xMin, fp.zMin, fp.xMin, fp.zMax);
      addParapet(fp.xMax, fp.zMin, fp.xMax, fp.zMax);

      // Architectural teak louvered pergola over lounge zone
      const px = rcx - 2.0, pz = rcz - 0.6, pw = Math.min(7.2, rw * 0.55), pd = Math.min(5.2, rd * 0.58), ph = 2.75;
      for (const sx of [-pw * 0.5, pw * 0.5]) {
        for (const sz of [-pd * 0.5, pd * 0.5]) {
          rbox(fg, 0.16, ph, 0.16, px + sx, y0 + ph * 0.5, pz + sz, mats.walnut, 0.02, 2);
        }
      }
      rbox(fg, pw + 0.3, 0.18, 0.16, px, y0 + ph, pz - pd * 0.5, mats.walnut, 0.02, 2);
      rbox(fg, pw + 0.3, 0.18, 0.16, px, y0 + ph, pz + pd * 0.5, mats.walnut, 0.02, 2);
      const slats = 14;
      for (let i = 0; i < slats; i++) {
        const sx = px - pw * 0.48 + (i / (slats - 1)) * pw * 0.96;
        rbox(fg, 0.07, 0.11, pd + 0.2, sx, y0 + ph + 0.04, pz, mats.oak, 0.015, 1);
      }

      // Outdoor sectional sofa + sculpted fire bowl
      addAO(fg, tex.contactAO, px, y0, pz, 4.2, 3.0, 0.42);
      rbox(fg, 3.4, 0.22, 0.95, px, y0 + 0.14, pz + 1.0, mats.oak, 0.04, 3);
      rbox(fg, 3.25, 0.19, 0.85, px, y0 + 0.34, pz + 1.0, mats.boucle, 0.07, 3);
      rbox(fg, 3.25, 0.42, 0.2, px, y0 + 0.56, pz + 1.38, mats.boucle, 0.07, 3);
      rbox(fg, 0.42, 0.34, 0.14, px - 1.1, y0 + 0.56, pz + 1.18, mats.accentFabric, 0.06, 3);
      rbox(fg, 0.42, 0.34, 0.14, px + 1.1, y0 + 0.56, pz + 1.18, mats.secondaryFabric, 0.06, 3);

      // Fire bowl table
      const bowlPts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0.62, 0.28), new THREE.Vector2(0.65, 0.38), new THREE.Vector2(0.55, 0.38), new THREE.Vector2(0.42, 0.26)];
      const fBowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 28), mats.frame);
      fBowl.position.set(px, y0, pz - 0.5);
      fBowl.castShadow = true;
      fg.add(fBowl);
      const embers = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mats.ember);
      embers.scale.set(1.2, 0.35, 1.2);
      embers.position.set(px, y0 + 0.33, pz - 0.5);
      fg.add(embers);
      emissiveFixtures.push(mats.ember);

      // Corner potted olive trees on rooftop
      addIndoorPlant(fg, px - pw * 0.48 - 0.65, y0, pz - pd * 0.45, 1.15, mats, tex);
      addIndoorPlant(fg, px + pw * 0.48 + 0.65, y0, pz - pd * 0.45, 1.05, mats, tex);
    }

    // Architectural overhanging eave / parapet slab on top floor if no rooftop
    const isTop = fl.index === plan.floors.length - 1;
    if (isTop && !fl.isRooftop) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(fp.xMax - fp.xMin + 1.1, 0.32, fp.zMax - fp.zMin + 1.1),
        mats.ceiling
      );
      cap.position.set(0.5 * (fp.xMin + fp.xMax), y0 + fl.height + 0.16, 0.5 * (fp.zMin + fp.zMax));
      cap.castShadow = true; cap.receiveShadow = true;
      fg.add(cap);
      roofObjects.push(cap);
    } else if (!fl.isRooftop) {
      // Balcony cantilevered trim overhang
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(fp.xMax - fp.xMin + 0.9, 0.16, fp.zMax - fp.zMin + 0.9),
        mats.trim
      );
      lip.position.set(0.5 * (fp.xMin + fp.xMax), y0 + fl.height + 0.08, 0.5 * (fp.zMin + fp.zMax));
      lip.castShadow = true;
      fg.add(lip);
    }

    // Upper floor exterior glass sea-view balcony rail on North side
    if (!fl.isRooftop && fl.index > 0) {
      const by = y0;
      const bz = fp.zMin - 0.52;
      const balSlab = new THREE.Mesh(new THREE.BoxGeometry(fp.xMax - fp.xMin + 0.4, 0.16, 1.1), mats.deck);
      balSlab.position.set(0.5 * (fp.xMin + fp.xMax), by - 0.08, bz + 0.32);
      balSlab.castShadow = true; balSlab.receiveShadow = true;
      fg.add(balSlab);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(fp.xMax - fp.xMin + 0.2, 1.0, 0.03), mats.railGlass);
      rail.position.set(0.5 * (fp.xMin + fp.xMax), by + 0.5, bz - 0.18);
      fg.add(rail);
      rbox(fg, fp.xMax - fp.xMin + 0.25, 0.04, 0.055, 0.5 * (fp.xMin + fp.xMax), by + 1.0, bz - 0.18, mats.frame, 0.015, 2, false);
    }

    rootGroup.add(fg);
    floorGroups.push(fg);
  });

  // ── Floating Sculptural Oak Staircases with Glass Balustrades & Brass Rail ──
  (plan.stairs || []).forEach((st) => {
    const f0 = plan.floors[st.fromFloor], f1 = plan.floors[st.toFloor];
    if (!f0 || !f1) return;
    const sg = new THREE.Group();
    const yStart = f0.elevationY, yEnd = f1.elevationY;
    const steps = 16;
    const rise = (yEnd - yStart) / steps;
    const dz = (st.zEnd - st.zStart) / steps;

    // Steel center spine stringer
    const spineCurve = new THREE.LineCurve3(
      new THREE.Vector3(st.x, yStart + 0.06, st.zStart),
      new THREE.Vector3(st.x, yEnd - 0.08, st.zEnd)
    );
    const spine = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 8, 0.09, 8, false), mats.frame);
    spine.castShadow = true;
    sg.add(spine);

    for (let i = 0; i < steps; i++) {
      const ty = yStart + (i + 0.7) * rise;
      const tz = st.zStart + (i + 0.5) * dz;
      rbox(sg, st.width, 0.065, Math.abs(dz) * 1.18, st.x, ty, tz, mats.oak, 0.015, 2);
    }
    // Sweeping brushed brass handrail
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(st.x - st.width * 0.5 + 0.04, yStart + 0.96, st.zStart),
      new THREE.Vector3(st.x - st.width * 0.5 + 0.04, (yStart + yEnd) * 0.5 + 0.96, (st.zStart + st.zEnd) * 0.5),
      new THREE.Vector3(st.x - st.width * 0.5 + 0.04, yEnd + 0.96, st.zEnd),
    ]);
    sg.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.024, 10, false), mats.brass));
    // Glass stair side ribbon
    const sidePts = [
      new THREE.Vector2(st.zStart, yStart + 0.1),
      new THREE.Vector2(st.zEnd, yEnd + 0.1),
      new THREE.Vector2(st.zEnd, yEnd + 0.94),
      new THREE.Vector2(st.zStart, yStart + 0.94),
    ];
    const sideShape = new THREE.Shape();
    sidePts.forEach((p, idx) => (idx === 0 ? sideShape.moveTo(p.x, p.y) : sideShape.lineTo(p.x, p.y)));
    const glSide = new THREE.Mesh(new THREE.ShapeGeometry(sideShape), mats.railGlass);
    glSide.rotation.y = -Math.PI * 0.5;
    glSide.position.x = st.x - st.width * 0.5 + 0.04;
    sg.add(glSide);

    rootGroup.add(sg);
    stairGroups.push(sg);
  });

  // ── Exterior Coastal Terrace, Infinity Pool, Curved Street & 360° Horizon ──
  buildExterior(rootGroup, tex, plan, mats, waterUniforms, nightWindowMats, streetLampMats);

  return { interactables, emissiveFixtures, waterUniforms, nightWindowMats, streetLampMats, floorGroups, stairGroups, roofObjects, solidColliders };
}

function furnishRoom(parent, rm, y0, ceilingH, mats, tex, interactables, emissiveFixtures, solidColliders, floorIndex) {
  const [x0, x1, z0, z1] = rm.bounds;
  const w = x1 - x0, d = z1 - z0;
  const cx = 0.5 * (x0 + x1), cz = 0.5 * (z0 + z1);
  if (w < 1.6 || d < 1.6) return;

  if (rm.type === 'living' || rm.type === 'lounge') {
    const rug = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.8, w * 0.72), 0.022, Math.min(2.8, d * 0.52)), mats.jute);
    rug.position.set(cx, y0 + 0.011, cz - 0.1);
    rug.receiveShadow = true;
    parent.add(rug);

    // Sculpted rounded boucle L-sofa + soft Contact AO
    addAO(parent, tex.contactAO, cx, y0, cz + 0.55, 3.2, 1.3, 0.45);
    const sw = Math.min(2.85, w * 0.56);
    rbox(parent, sw, 0.16, 0.96, cx, y0 + 0.11, cz + 0.62, mats.oak, 0.03, 2);
    for (let i = 0; i < 3; i++) {
      rbox(parent, sw / 3 - 0.04, 0.21, 0.82, cx - sw / 3 + i * (sw / 3), y0 + 0.295, cz + 0.58, mats.boucle, 0.075, 4);
    }
    rbox(parent, sw, 0.48, 0.22, cx, y0 + 0.5, cz + 0.98, mats.boucle, 0.08, 4);
    rbox(parent, 0.22, 0.40, 0.9, cx - sw * 0.5 + 0.08, y0 + 0.42, cz + 0.6, mats.boucle, 0.075, 3);
    rbox(parent, 0.22, 0.40, 0.9, cx + sw * 0.5 - 0.08, y0 + 0.42, cz + 0.6, mats.boucle, 0.075, 3);
    // Throw pillows
    rbox(parent, 0.42, 0.36, 0.14, cx - sw * 0.34, y0 + 0.54, cz + 0.80, mats.accentFabric, 0.06, 3);
    rbox(parent, 0.42, 0.36, 0.14, cx + sw * 0.34, y0 + 0.54, cz + 0.80, mats.secondaryFabric, 0.06, 3);

    // Honed Calacatta marble coffee table + curved vase + art books
    addAO(parent, tex.contactAO, cx, y0, cz - 0.45, 1.5, 1.0, 0.42);
    rbox(parent, 1.24, 0.07, 0.78, cx, y0 + 0.34, cz - 0.45, mats.marble, 0.03, 3);
    rbox(parent, 0.28, 0.30, 0.56, cx - 0.36, y0 + 0.15, cz - 0.45, mats.marble, 0.025, 2);
    rbox(parent, 0.28, 0.30, 0.56, cx + 0.36, y0 + 0.15, cz - 0.45, mats.marble, 0.025, 2);
    rbox(parent, 0.28, 0.032, 0.22, cx - 0.25, y0 + 0.395, cz - 0.42, mats.accentFabric, 0.008, 1);
    addVase(parent, cx + 0.28, y0 + 0.375, cz - 0.46, 0.15, mats.terracottaCeramic);

    // Sculpted linen dome pendant overhead
    const pCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.85, 8), mats.brass);
    pCord.position.set(cx, y0 + ceilingH - 0.42, cz - 0.2);
    parent.add(pCord);
    const pShade = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), mats.lampGlow.clone());
    pShade.material.side = THREE.DoubleSide;
    pShade.position.set(cx, y0 + ceilingH - 1.02, cz - 0.2);
    parent.add(pShade);
    emissiveFixtures.push(pShade.material);

    // Framed coastal art + lush potted indoor olive tree
    const fArt = new THREE.Group();
    fArt.position.set(x1 - 0.14, y0 + 1.72, cz - 0.4);
    fArt.rotation.y = -Math.PI * 0.5;
    rbox(fArt, 1.38, 1.72, 0.045, 0, 0, 0, mats.oak, 0.012, 2);
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.6), new THREE.MeshStandardMaterial({ map: tex.artLiving, roughness: 0.78 }));
    cv.position.z = 0.025;
    fArt.add(cv);
    parent.add(fArt);

    addIndoorPlant(parent, x0 + 0.58, y0, z0 + 0.65, 1.25, mats, tex);
    solidColliders.push({ floorIndex, xMin: cx - sw * 0.5, xMax: cx + sw * 0.5, zMin: cz + 0.1, zMax: cz + 1.1 });
  } else if (rm.type === 'kitchen') {
    const ix = cx + 0.15, iz = cz;
    // West counter run + Calacatta backsplash + curved brass gooseneck faucet
    rbox(parent, 0.68, 0.88, Math.min(4.2, d - 0.6), x0 + 0.46, y0 + 0.44, cz, mats.oak, 0.02, 2);
    rbox(parent, 0.72, 0.05, Math.min(4.26, d - 0.54), x0 + 0.48, y0 + 0.905, cz, mats.marble, 0.018, 2);
    rbox(parent, 0.46, 0.025, 0.68, x0 + 0.52, y0 + 0.935, cz, mats.frame, 0.008, 1);
    const spout = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0 + 0.25, y0 + 0.93, cz),
      new THREE.Vector3(x0 + 0.25, y0 + 1.28, cz),
      new THREE.Vector3(x0 + 0.36, y0 + 1.35, cz),
      new THREE.Vector3(x0 + 0.46, y0 + 1.22, cz),
    ]);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(spout, 18, 0.016, 10, false), mats.brass));
    // Upper matte ceramic cabinets
    rbox(parent, 0.38, 0.78, Math.min(3.2, d - 1.5), x0 + 0.32, y0 + 2.1, cz - 0.3, mats.ceramic, 0.018, 2);
    // Tall fridge with hinged door revealing interior shelves & bottles!
    const fg = new THREE.Group();
    fg.position.set(x0 + 0.48, y0 + 1.05, z1 - 0.65);
    rbox(fg, 0.68, 2.08, 0.04, 0, 0, 0.38, mats.ceramic, 0.015, 2);
    rbox(fg, 0.68, 2.08, 0.04, 0, 0, -0.38, mats.ceramic, 0.015, 2);
    rbox(fg, 0.04, 2.08, 0.8, -0.32, 0, 0, mats.ceramic, 0.01, 1);
    rbox(fg, 0.68, 0.05, 0.8, 0, 1.02, 0, mats.ceramic, 0.01, 1);
    rbox(fg, 0.68, 0.05, 0.8, 0, -1.02, 0, mats.ceramic, 0.01, 1);
    [-0.4, 0.05, 0.5].forEach((sy) => rbox(fg, 0.56, 0.02, 0.7, -0.02, sy, 0, mats.glass, 0.005, 1, false));
    ['#548c6c', '#d4874d', '#92aec2'].forEach((bc, bi) => {
      addVase(fg, -0.06 + (bi % 2) * 0.14, 0.06 + (bi > 1 ? 0.45 : 0), -0.15 + bi * 0.12, 0.12, new THREE.MeshStandardMaterial({ color: bc, roughness: 0.2 }));
    });
    const fDoorP = new THREE.Group(); fDoorP.position.set(0.35, 0, -0.39);
    const fDoor = rbox(fDoorP, 0.06, 2.04, 0.79, 0, 0, 0.395, mats.ceramic, 0.016, 2);
    rbox(fDoorP, 0.025, 0.62, 0.025, 0.055, 0.1, 0.66, mats.brass, 0.01, 2);
    fg.add(fDoorP);
    parent.add(fg);
    const fItem = {
      open: false, progress: 0, hitMeshes: [fDoor], labelOpen: 'Open fridge', labelClose: 'Close fridge',
      update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 5); fDoorP.rotation.y = this.progress * 1.45; },
    };
    fDoor.userData.interactable = fItem;
    interactables.push(fItem);

    // Sculpted waterfall Calacatta marble kitchen island with 3 interactive drawers!
    addAO(parent, tex.contactAO, ix, y0, iz, 1.45, 2.75, 0.45);
    const island = new THREE.Group();
    island.position.set(ix, y0, iz);
    rbox(island, 0.96, 0.88, 0.08, 0, 0.44, -1.12, mats.oak, 0.015, 2);
    rbox(island, 0.96, 0.88, 0.08, 0, 0.44, 1.12, mats.oak, 0.015, 2);
    rbox(island, 0.08, 0.88, 2.32, -0.46, 0.44, 0, mats.oak, 0.015, 2);
    rbox(island, 0.96, 0.08, 2.32, 0, 0.04, 0, mats.oak, 0.015, 2);
    rbox(island, 1.14, 0.065, 2.46, 0.05, 0.91, 0, mats.marble, 0.02, 3);
    addVase(island, 0.04, 0.94, -0.45, 0.14, mats.ceramic);

    const dLabels = [['Open cutlery drawer', 'Close cutlery drawer'], ['Open plates drawer', 'Close plates drawer'], ['Open mugs drawer', 'Close mugs drawer']];
    [-0.72, 0, 0.72].forEach((dz, idx) => {
      const dg = new THREE.Group();
      dg.position.set(0, 0.52, dz);
      const front = rbox(dg, 0.045, 0.34, 0.67, 0.47, 0, 0, mats.oak, 0.014, 2);
      rbox(dg, 0.022, 0.025, 0.24, 0.515, 0.08, 0, mats.brass, 0.01, 2);
      rbox(dg, 0.78, 0.025, 0.62, 0.06, -0.13, 0, mats.walnut, 0.006, 1);
      rbox(dg, 0.78, 0.20, 0.02, 0.06, -0.02, -0.3, mats.walnut, 0.006, 1);
      rbox(dg, 0.78, 0.20, 0.02, 0.06, -0.02, 0.3, mats.walnut, 0.006, 1);
      if (idx === 0) {
        [-0.16, 0, 0.16].forEach((o) => rbox(dg, 0.68, 0.06, 0.015, 0.08, -0.09, o, mats.oak, 0.004, 1));
        for (let k = 0; k < 5; k++) rbox(dg, 0.24, 0.012, 0.022, 0.18, -0.095, -0.22 + (k % 3) * 0.16, mats.brass, 0.005, 1);
      } else if (idx === 1) {
        for (let p = 0; p < 4; p++) {
          const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.018, 24), mats.ceramic);
          pl.position.set(0.14, -0.105 + p * 0.024, -0.14); dg.add(pl);
        }
        for (let b = 0; b < 3; b++) {
          const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.06, 0.055, 20), mats.terracottaCeramic);
          bw.position.set(0.14, -0.085 + b * 0.032, 0.15); dg.add(bw);
        }
      } else {
        for (let m = 0; m < 4; m++) {
          const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.042, 0.095, 18), m % 2 === 0 ? mats.ceramic : mats.secondaryFabric);
          mg.position.set(0.08 + (m % 2) * 0.16, -0.07, -0.12 + Math.floor(m / 2) * 0.18); dg.add(mg);
        }
      }
      island.add(dg);
      const isInitOpen = idx === 1;
      const dItem = {
        open: isInitOpen, progress: isInitOpen ? 0.72 : 0, hitMeshes: [front],
        labelOpen: dLabels[idx][0], labelClose: dLabels[idx][1],
        update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 6); dg.position.x = this.progress * 0.44; },
      };
      front.userData.interactable = dItem;
      interactables.push(dItem);
    });
    parent.add(island);

    // 2 barstools cleanly at North end (clear of open drawers!)
    [-0.36, 0.34].forEach((bx) => {
      rbox(parent, 0.36, 0.055, 0.36, ix + bx, y0 + 0.65, iz - 1.56, mats.oak, 0.025, 2);
      [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([dx, dz]) => {
        rbox(parent, 0.032, 0.63, 0.032, ix + bx + dx, y0 + 0.315, iz - 1.56 + dz, mats.frame, 0.01, 1);
      });
    });
    solidColliders.push({ floorIndex, xMin: ix - 0.56, xMax: ix + 0.56, zMin: iz - 1.24, zMax: iz + 1.24 });
  } else if (rm.type === 'dining') {
    addAO(parent, tex.contactAO, cx, y0, cz, 2.3, 2.8, 0.44);
    rbox(parent, 1.52, 0.065, 2.15, cx, y0 + 0.74, cz, mats.oak, 0.025, 3);
    [[-0.55, -0.75], [0.55, -0.75], [-0.55, 0.75], [0.55, 0.75]].forEach(([dx, dz]) => {
      rbox(parent, 0.09, 0.72, 0.09, cx + dx, y0 + 0.36, cz + dz, mats.oak, 0.025, 2);
    });
    [-0.6, 0, 0.6].forEach((oz) => {
      [-1, 1].forEach((side) => {
        const chx = cx + side * 0.92;
        rbox(parent, 0.46, 0.055, 0.46, chx, y0 + 0.44, cz + oz, mats.oak, 0.02, 2);
        rbox(parent, 0.42, 0.065, 0.42, chx, y0 + 0.485, cz + oz, mats.boucle, 0.025, 2);
        rbox(parent, 0.055, 0.34, 0.44, chx + side * 0.21, y0 + 0.69, cz + oz, mats.oak, 0.02, 2);
        [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([dx, dz]) => {
          rbox(parent, 0.036, 0.43, 0.036, chx + dx, y0 + 0.215, cz + oz + dz, mats.oak, 0.01, 1);
        });
      });
    });
    addVase(parent, cx, y0 + 0.77, cz, 0.16, mats.ceramic);
    solidColliders.push({ floorIndex, xMin: cx - 0.95, xMax: cx + 0.95, zMin: cz - 1.15, zMax: cz + 1.15 });
  } else if (rm.type === 'bedroom' || rm.type === 'master_bedroom') {
    const bx = x1 - 1.45, bz = cz - 0.25;
    addAO(parent, tex.contactAO, bx, y0, bz, 2.6, 2.4, 0.48);
    // Upholstered rounded oak platform bed
    rbox(parent, 0.14, 1.1, 2.25, x1 - 0.35, y0 + 0.58, bz, mats.oak, 0.04, 3);
    rbox(parent, 2.15, 0.22, 2.02, bx, y0 + 0.14, bz, mats.oak, 0.04, 3);
    rbox(parent, 2.02, 0.28, 1.88, bx, y0 + 0.38, bz, mats.boucle, 0.08, 4);
    rbox(parent, 1.42, 0.11, 1.92, bx - 0.32, y0 + 0.52, bz, mats.secondaryFabric, 0.055, 3);
    rbox(parent, 0.42, 0.18, 0.72, x1 - 0.75, y0 + 0.58, bz - 0.46, mats.boucle, 0.075, 3);
    rbox(parent, 0.42, 0.18, 0.72, x1 - 0.75, y0 + 0.58, bz + 0.46, mats.boucle, 0.075, 3);
    rbox(parent, 0.22, 0.17, 0.62, x1 - 0.98, y0 + 0.57, bz, mats.accentFabric, 0.07, 3);
    // Nightstands & glowing opal globes
    [-1.32, 1.32].forEach((nz) => {
      rbox(parent, 0.46, 0.44, 0.46, x1 - 0.55, y0 + 0.22, bz + nz, mats.oak, 0.03, 2);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), mats.lampGlow);
      gl.position.set(x1 - 0.55, y0 + 0.55, bz + nz);
      parent.add(gl);
    });
    // Interactive wardrobe
    if (d >= 4.2) {
      const wg = new THREE.Group();
      wg.position.set(x1 - 0.45, y0, z1 - 0.95);
      rbox(wg, 0.6, 2.35, 1.5, 0, 1.175, 0, mats.oak, 0.02, 2);
      const wdP = new THREE.Group(); wdP.position.set(-0.31, 1.175, -0.74);
      const wd = rbox(wdP, 0.04, 2.28, 0.74, 0, 0, 0.37, mats.ceramic, 0.015, 2);
      rbox(wdP, 0.024, 0.36, 0.024, -0.04, 0, 0.62, mats.brass, 0.01, 2);
      wg.add(wdP); parent.add(wg);
      const wItem = {
        open: false, progress: 0, hitMeshes: [wd], labelOpen: 'Open wardrobe', labelClose: 'Close wardrobe',
        update(dt) { this.progress += ((this.open ? 1 : 0) - this.progress) * Math.min(1, dt * 5); wdP.rotation.y = -this.progress * 1.35; },
      };
      wd.userData.interactable = wItem;
      interactables.push(wItem);
    }
    addIndoorPlant(parent, x0 + 0.65, y0, z0 + 0.65, 1.1, mats, tex);
    solidColliders.push({ floorIndex, xMin: bx - 1.1, xMax: bx + 1.1, zMin: bz - 1.05, zMax: bz + 1.05 });
  } else if (rm.type === 'bath') {
    addAO(parent, tex.contactAO, cx + 0.45, y0, z1 - 0.75, 1.9, 1.0, 0.44);
    // Sculpted freestanding soaking tub via LatheGeometry
    const tubPts = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.32, 0), new THREE.Vector2(0.42, 0.32),
      new THREE.Vector2(0.44, 0.56), new THREE.Vector2(0.38, 0.56), new THREE.Vector2(0.33, 0.14), new THREE.Vector2(0, 0.12),
    ];
    const tub = new THREE.Mesh(new THREE.LatheGeometry(tubPts, 32), mats.ceramic);
    tub.scale.set(1.9, 1, 1);
    tub.position.set(cx + 0.45, y0, z1 - 0.75);
    tub.castShadow = true; tub.receiveShadow = true;
    parent.add(tub);
    const tWater = new THREE.Mesh(new THREE.CircleGeometry(0.35, 24), new THREE.MeshStandardMaterial({ color: '#9ed2d9', roughness: 0.08, metalness: 0.1 }));
    tWater.rotation.x = -Math.PI * 0.5; tWater.scale.set(1.85, 0.92, 1);
    tWater.position.set(cx + 0.45, y0 + 0.48, z1 - 0.75);
    parent.add(tWater);
    // Curved floor-standing brass tub filler
    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx - 0.48, y0, z1 - 0.75),
      new THREE.Vector3(cx - 0.48, y0 + 0.88, z1 - 0.75),
      new THREE.Vector3(cx - 0.36, y0 + 0.96, z1 - 0.75),
      new THREE.Vector3(cx - 0.25, y0 + 0.82, z1 - 0.75),
    ]);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(fCurve, 18, 0.018, 10, false), mats.brass));
    // Floating marble vanity + ceramic vessel basin + brass mirror
    rbox(parent, 0.52, 0.36, 1.32, x0 + 0.42, y0 + 0.68, cz - 0.1, mats.oak, 0.02, 2);
    rbox(parent, 0.56, 0.06, 1.38, x0 + 0.44, y0 + 0.89, cz - 0.1, mats.marble, 0.018, 2);
    addVase(parent, x0 + 0.48, y0 + 0.92, cz - 0.1, 0.16, mats.ceramic);
    const mir = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.022, 12, 36), mats.brass);
    mir.rotation.y = Math.PI * 0.5; mir.position.set(x0 + 0.12, y0 + 1.62, cz - 0.1);
    parent.add(mir);
    const mGlass = new THREE.Mesh(new THREE.CircleGeometry(0.37, 32), new THREE.MeshStandardMaterial({ color: '#dce6e8', roughness: 0.04, metalness: 0.95 }));
    mGlass.rotation.y = Math.PI * 0.5; mGlass.position.set(x0 + 0.125, y0 + 1.62, cz - 0.1);
    parent.add(mGlass);
    rbox(parent, 0.04, 0.04, 0.65, x1 - 0.16, y0 + 1.05, z1 - 0.75, mats.brass, 0.01, 1);
    rbox(parent, 0.06, 0.56, 0.4, x1 - 0.2, y0 + 0.76, z1 - 0.75, mats.accentFabric, 0.025, 2);
  } else if (rm.type === 'office') {
    addAO(parent, tex.contactAO, cx, y0, cz, 2.0, 1.2, 0.38);
    rbox(parent, 1.75, 0.06, 0.78, cx, y0 + 0.74, z1 - 0.9, mats.oak, 0.02, 2);
    [-0.78, 0.78].forEach((lx) => rbox(parent, 0.06, 0.72, 0.7, cx + lx, y0 + 0.36, z1 - 0.9, mats.frame, 0.01, 1));
    rbox(parent, 0.52, 0.34, 0.04, cx, y0 + 1.02, z1 - 0.78, mats.frame, 0.01, 1);
    rbox(parent, 0.46, 0.06, 0.46, cx, y0 + 0.48, z1 - 1.55, mats.boucle, 0.02, 2);
    rbox(parent, 0.44, 0.42, 0.07, cx, y0 + 0.72, z1 - 1.76, mats.boucle, 0.025, 2);
    addIndoorPlant(parent, x0 + 0.65, y0, z0 + 0.65, 1.05, mats, tex);
  } else if (rm.type === 'gallery') {
    // Sculptural console table + ceramic vase + art
    rbox(parent, 1.22, 0.06, 0.4, x0 + 1.35, y0 + 0.78, z1 - 0.6, mats.oak, 0.02, 2);
    rbox(parent, 0.06, 0.75, 0.34, x0 + 0.85, y0 + 0.375, z1 - 0.6, mats.oak, 0.015, 2);
    rbox(parent, 0.06, 0.75, 0.34, x0 + 1.85, y0 + 0.375, z1 - 0.6, mats.oak, 0.015, 2);
    addVase(parent, x0 + 1.35, y0 + 0.81, z1 - 0.6, 0.16, mats.ceramic);
  }
}

function buildExterior(root, tex, plan, mats, waterUniforms, nightWindowMats, streetLampMats) {
  const fp = plan.footprint;
  const hw = fp.xMax, hd = fp.zMax;

  // Vast ground terrain & lawn
  const land = new THREE.Mesh(new THREE.PlaneGeometry(420, 220), new THREE.MeshStandardMaterial({ color: '#d7c8af', roughness: 0.96 }));
  land.rotation.x = -Math.PI * 0.5; land.position.set(0, -0.37, 96); land.receiveShadow = true;
  root.add(land);

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry((hw + 4) * 2, (hd + 5.5) * 2), new THREE.MeshStandardMaterial({ color: '#58714a', roughness: 0.96 }));
  lawn.rotation.x = -Math.PI * 0.5; lawn.position.set(0, -0.33, 0.5); lawn.receiveShadow = true;
  root.add(lawn);

  // North ocean stretching to horizon
  const seaMat = createWaterMaterial({ shallowColor: '#3ca3b8', deepColor: '#0e4c66', opacity: 0.97, scale: 0.18, isPool: false });
  waterUniforms.push(seaMat.uniforms);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(660, 360, 24, 16), seaMat);
  sea.rotation.x = -Math.PI * 0.5; sea.position.set(0, -0.58, -182);
  root.add(sea);

  // Distant coastal headlands
  const hillMat = new THREE.MeshStandardMaterial({ color: '#8d968a', roughness: 0.98 });
  [[-135, -155, 86, 20, 44], [140, -165, 96, 26, 52], [-155, -20, 60, 18, 130], [155, -15, 65, 22, 135], [0, 148, 210, 24, 60]].forEach(([hx, hz, sx, sy, sz]) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), hillMat);
    h.scale.set(sx, sy, sz); h.position.set(hx, -2.5, hz);
    root.add(h);
  });

  // Travertine North Pool Terrace + Infinity Plunge Pool
  const tdX0 = -hw - 1.8, tdX1 = hw + 1.8, tdZ0 = -hd - 6.8, tdZ1 = -hd;
  const pX0 = -4.2, pX1 = 4.4, pZ0 = -hd - 5.1, pZ1 = -hd - 1.3;
  [[tdX0, pX0, tdZ0, tdZ1], [pX1, tdX1, tdZ0, tdZ1], [pX0, pX1, pZ1, tdZ1], [pX0, pX1, tdZ0, pZ0]].forEach(([a, b, c, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.34, d - c), mats.deck);
    m.position.set(0.5 * (a + b), -0.21, 0.5 * (c + d));
    m.receiveShadow = true;
    root.add(m);
  });
  const pw = pX1 - pX0, pd = pZ1 - pZ0, pcx = 0.5 * (pX0 + pX1), pcz = 0.5 * (pZ0 + pZ1);
  const pMat = new THREE.MeshStandardMaterial({ map: tex.poolMosaic, roughness: 0.25 });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pMat);
  pf.rotation.x = -Math.PI * 0.5; pf.position.set(pcx, -1.35, pcz); root.add(pf);
  [[pw, 1.3, pcx, -0.7, pZ1, Math.PI], [pw, 1.3, pcx, -0.7, pZ0, 0], [pd, 1.3, pX0, -0.7, pcz, Math.PI * 0.5], [pd, 1.3, pX1, -0.7, pcz, -Math.PI * 0.5]].forEach(([w, h, x, y, z, ry]) => {
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pMat);
    wm.position.set(x, y, z); wm.rotation.y = ry; root.add(wm);
  });
  const poolMat = createWaterMaterial({ shallowColor: '#56cbd4', deepColor: '#12708a', opacity: 0.78, scale: 1.0, isPool: true });
  waterUniforms.push(poolMat.uniforms);
  const poolSurf = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd, 24, 16), poolMat);
  poolSurf.rotation.x = -Math.PI * 0.5; poolSurf.position.set(pcx, -0.14, pcz);
  root.add(poolSurf);

  // Loungers & Umbrella
  [-hd - 2.6, -hd - 4.0].forEach((lz) => {
    rbox(root, 1.9, 0.16, 0.68, -hw + 0.85, 0.12, lz, mats.oak, 0.03, 2);
    rbox(root, 1.82, 0.09, 0.62, -hw + 0.85, 0.25, lz, mats.boucle, 0.04, 2);
    const b = rbox(root, 0.6, 0.08, 0.62, -hw + 0.25, 0.44, lz, mats.boucle, 0.04, 2);
    b.rotation.z = 0.52;
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.35, 10), mats.oak);
  pole.position.set(-hw + 0.8, 1.13, -hd - 3.3); root.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.38, 10), mats.boucle);
  canopy.position.set(-hw + 0.8, 2.36, -hd - 3.3); canopy.castShadow = true; root.add(canopy);

  // Front travertine stepping stones & low perimeter garden walls
  for (let i = 0; i < 4; i++) {
    rbox(root, 1.65, 0.12, 0.66, 0.0, -0.22, hd + 0.8 + i * 0.9, mats.deck, 0.025, 2, false);
  }
  rbox(root, hw * 0.95, 1.1, 0.24, -hw * 0.62, 0.22, hd + 4.1, mats.plaster, 0.03, 2);
  rbox(root, hw * 0.95, 1.1, 0.24, hw * 0.62, 0.22, hd + 4.1, mats.plaster, 0.03, 2);

  // Arched curved tropical palms (never blocking center sea view)
  const palmPos = [[-hw - 1.8, -hd - 6.0, 1.05, 0.22], [hw + 1.8, -hd - 5.6, 1.12, -0.18], [-hw - 2.6, 0.5, 0.95, 0.28], [hw + 2.6, 0.8, 1.0, -0.22], [-hw - 1.0, hd + 2.4, 0.88, 0.1], [hw + 1.0, hd + 2.2, 0.92, -0.1], [-20, hd + 7, 1.06, 0.14], [19, hd + 7.5, 1.12, -0.15]];
  const fGeo = new THREE.ConeGeometry(0.3, 2.45, 5, 6);
  const fpA = fGeo.attributes.position;
  for (let i = 0; i < fpA.count; i++) {
    const yy = fpA.getY(i) + 1.225;
    fpA.setY(i, yy); fpA.setZ(i, fpA.getZ(i) * 0.2 + yy * yy * 0.28);
  }
  fGeo.computeVertexNormals();
  const fMat = new THREE.MeshStandardMaterial({ color: '#456b3d', roughness: 0.72, side: THREE.DoubleSide });
  const fi = new THREE.InstancedMesh(fGeo, fMat, palmPos.length * 14);
  const dummy = new THREE.Object3D();
  let cIdx = 0;
  palmPos.forEach(([px, pz, sc, lean]) => {
    const h = 5.4 * sc;
    const tCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(px, -0.35, pz), new THREE.Vector3(px + lean * 0.7, h * 0.5, pz), new THREE.Vector3(px + lean * 1.6, h - 0.35, pz)]);
    const tr = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 12, 0.14 * sc, 8, false), mats.trunk);
    tr.castShadow = true; root.add(tr);
    const tip = tCurve.getPoint(1);
    for (let k = 0; k < 14; k++) {
      const tier = k % 2;
      dummy.position.set(tip.x, tip.y + tier * 0.14, tip.z);
      dummy.rotation.set(0, (k / 14) * Math.PI * 2 + sc, 0);
      dummy.rotateX(tier === 0 ? 0.62 : 1.04);
      dummy.scale.setScalar(sc * (tier === 0 ? 0.88 : 1.08));
      dummy.updateMatrix(); fi.setMatrixAt(cIdx++, dummy.matrix);
    }
  });
  fi.instanceMatrix.needsUpdate = true;
  root.add(fi);

  // Curved coastal street + sidewalks + lamps + neighboring villas
  const rPts = [];
  for (let i = -14; i <= 14; i++) rPts.push(new THREE.Vector3(i * 5.8, -0.34, hd + 10.5 + i * i * 0.19 * (i < 0 ? 1 : -0.72)));
  const curve = new THREE.CatmullRomCurve3(rPts);
  const segs = 90, rVerts = [], sVerts = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = curve.getPoint(t), tan = curve.getTangent(t).normalize(), nrm = new THREE.Vector3(-tan.z, 0, tan.x);
    const l = p.clone().addScaledVector(nrm, -3.1), r = p.clone().addScaledVector(nrm, 3.1);
    const sl = p.clone().addScaledVector(nrm, -4.7), sr = p.clone().addScaledVector(nrm, 4.7);
    rVerts.push(l.x, l.y, l.z, r.x, r.y, r.z);
    sVerts.push(sl.x, -0.29, sl.z, sr.x, -0.29, sr.z);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3)); rg.setIndex(idx); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.94 })); road.receiveShadow = true; root.add(road);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sVerts, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  const sw = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#b4ab9d', roughness: 0.9 })); sw.position.y = -0.015; sw.receiveShadow = true; root.add(sw);

  const lBulbMat = new THREE.MeshStandardMaterial({ color: '#fff3db', emissive: '#ffcb7f', emissiveIntensity: 0.15, roughness: 0.4 });
  streetLampMats.push(lBulbMat);
  for (let i = 1; i < 10; i++) {
    const t = i / 10, p = curve.getPoint(t), tan = curve.getTangent(t).normalize(), nrm = new THREE.Vector3(-tan.z, 0, tan.x);
    const lp = p.clone().addScaledVector(nrm, i % 2 === 0 ? -3.7 : 3.7);
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 3.6, 8), mats.frame); pl.position.set(lp.x, 1.48, lp.z); root.add(pl);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), lBulbMat); bl.position.set(lp.x, 3.35, lp.z); root.add(bl);
  }

  const nwMat = new THREE.MeshStandardMaterial({ color: '#50606a', emissive: '#ffcf88', emissiveIntensity: 0.0, roughness: 0.15 });
  nightWindowMats.push(nwMat);
  [[-17, hd + 23, 11, 6.2, 8.5, '#ebe3d5'], [0, hd + 25.5, 12.5, 5.0, 9.0, '#e3d9c8'], [15.5, hd + 22.5, 10.5, 6.8, 8.2, '#f0eae0'], [-25, 0, 9.5, 5.6, 8.5, '#e8e0d3'], [25.5, -1, 10.2, 5.2, 8.6, '#ede5d8']].forEach(([x, z, w, h, d, col]) => {
    const ng = new THREE.Group(); ng.position.set(x, -0.35 + h * 0.5, z);
    rbox(ng, w, h, d, 0, 0, 0, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }), 0.08, 2);
    rbox(ng, w + 1.1, 0.36, d + 1.1, 0, h * 0.5 + 0.1, 0, mats.trim, 0.05, 2);
    rbox(ng, w + 0.25, 0.38, d + 0.25, 0, -0.1, 0, mats.oak, 0.03, 1);
    [-3.0, 0, 3.0].forEach((wx) => {
      rbox(ng, 2.2, 1.65, 0.16, wx, h * 0.2, -d * 0.5 - 0.03, mats.frame, 0.02, 1);
      const wn = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.45, 0.18), nwMat);
      wn.position.set(wx, h * 0.2, -d * 0.5 - 0.04); ng.add(wn);
    });
    root.add(ng);
  });
}
