import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import './styles.css';
import { createHighDetailTextures } from './textures.js';
import { createSkyDome } from './shaders.js';
import { buildPresetPlan } from './plans.js';
import { analyzeFloorImage, buildPlanFromUploads } from './floorplanParser.js';
import { buildCompleteResidence } from './sceneBuilder.js';
import { ResidenceAudio } from './audio.js';

const EYE_H = 1.62;
const PLAYER_R = 0.28;

const MODES = {
  day: {
    sunDir: new THREE.Vector3(0.42, 0.56, -0.71).normalize(),
    sunColor: '#fff3df', sunIntensity: 2.15,
    hemiSky: '#a8cbe8', hemiGround: '#b8a082', hemiIntensity: 0.48,
    envIntensity: 0.36, exposure: 0.78,
    fogColor: '#c4daeb', skyZ: '#295fa3', skyH: '#d2e4f3', skyG: '#9ea8ae',
    cloudColor: '#f7f5f0', cloudOp: 0.46, stars: 0.0,
    lampGlow: 0.65, streetGlow: 0.1, winGlow: 0.0, poolGlow: 0.0,
    pointIntensity: 6.5,
  },
  evening: {
    sunDir: new THREE.Vector3(0.70, 0.19, -0.69).normalize(),
    sunColor: '#ffba80', sunIntensity: 1.75,
    hemiSky: '#9f87ad', hemiGround: '#7d5f4a', hemiIntensity: 0.45,
    envIntensity: 0.28, exposure: 0.86,
    fogColor: '#b98f7c', skyZ: '#2c375e', skyH: '#e2966e', skyG: '#5e4c49',
    cloudColor: '#eba883', cloudOp: 0.5, stars: 0.18,
    lampGlow: 2.8, streetGlow: 2.2, winGlow: 1.0, poolGlow: 0.88,
    pointIntensity: 9.5,
  },
  night: {
    sunDir: new THREE.Vector3(-0.35, 0.56, -0.74).normalize(),
    sunColor: '#91ade0', sunIntensity: 0.38,
    hemiSky: '#2c4069', hemiGround: '#2f2720', hemiIntensity: 0.34,
    envIntensity: 0.16, exposure: 0.96,
    fogColor: '#0f1726', skyZ: '#081020', skyH: '#1b2b4a', skyG: '#0c1018',
    cloudColor: '#25344f', cloudOp: 0.22, stars: 1.0,
    lampGlow: 4.0, streetGlow: 3.6, winGlow: 2.2, poolGlow: 1.55,
    pointIntensity: 13.0,
  },
};

function init() {
  const loaderFill = document.getElementById('loader-fill');
  const setProg = (v) => { if (loaderFill) loaderFill.style.width = `${v}%`; };

  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfe2f0', 55, 310);

  // Rich interior+sky reflections via RoomEnvironment PMREMGenerator!
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const initAspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.PerspectiveCamera(initAspect < 1 ? 76 : 58, initAspect, 0.1, 460);
  let yaw = 0, pitch = 0;
  const setLookAt = (arr) => {
    const dir = new THREE.Vector3(...arr).sub(camera.position).normalize();
    yaw = Math.atan2(-dir.x, -dir.z);
    pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95));
  };
  const applyEuler = () => { camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, 0); };

  const sky = createSkyDome();
  scene.add(sky.mesh);

  const sunLight = new THREE.DirectionalLight('#fff6e6', 2.55);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 85;
  const sh = 20;
  sunLight.shadow.camera.left = -sh; sunLight.shadow.camera.right = sh;
  sunLight.shadow.camera.top = sh; sunLight.shadow.camera.bottom = -sh;
  sunLight.shadow.bias = -0.00045;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight('#c7dff5', '#dfd0ba', 0.92);
  scene.add(hemiLight);

  const practicalLights = [];
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  setProg(45);
  const tex = createHighDetailTextures();
  const audio = new ResidenceAudio();

  let plan = buildPresetPlan('sora3');
  let sceneState = null;
  let currentMode = 'day';
  let activeFloorCut = 'all'; // 'all' or numeric index
  let currentFloorIdx = 0;
  let minimapFloorIdx = 0;

  let tourActive = false;
  let tourTime = 0;
  let tourStopIdx = -1;
  let tourPosCurve = null;
  let tourLookCurve = null;
  let tourDuration = 48.0;
  let walkTarget = null;
  let manualMode = false;

  const brandName = document.getElementById('brand-name');
  const floorRail = document.getElementById('floor-rail');
  const roomBadge = document.getElementById('room-badge');
  const placesList = document.getElementById('places-list');
  const placesDrawer = document.getElementById('places-drawer');
  const planModal = document.getElementById('plan-modal');
  const planTabs = document.getElementById('plan-tabs');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const agentCard = document.getElementById('agent-card');
  const agentFloorTag = document.getElementById('agent-floor-tag');
  const agentRoomTitle = document.getElementById('agent-room-title');
  const agentCaption = document.getElementById('agent-caption');
  const agentFill = document.getElementById('agent-progress-fill');
  const tooltip = document.getElementById('hover-tooltip');
  const hint = document.getElementById('controls-hint');
  const btnTour = document.getElementById('btn-tour');
  const icoPlay = document.getElementById('ico-play');
  const icoPause = document.getElementById('ico-pause');

  function rebuildPracticalLights() {
    practicalLights.forEach((p) => scene.remove(p));
    practicalLights.length = 0;
    const p = MODES[currentMode];
    plan.floors.forEach((fl) => {
      if (fl.isRooftop) return;
      fl.rooms.forEach((rm) => {
        const [x0, x1, z0, z1] = rm.bounds;
        const pl = new THREE.PointLight('#fff0d6', p.pointIntensity, 12, 1.35);
        pl.position.set(0.5 * (x0 + x1), fl.elevationY + fl.height - 0.75, 0.5 * (z0 + z1));
        scene.add(pl);
        practicalLights.push(pl);
      });
    });
  }

  function applyMode(mode) {
    if (!MODES[mode]) return;
    currentMode = mode;
    const m = MODES[mode];
    sunLight.position.copy(m.sunDir).multiplyScalar(36);
    sunLight.color.set(m.sunColor); sunLight.intensity = m.sunIntensity;
    hemiLight.color.set(m.hemiSky); hemiLight.groundColor.set(m.hemiGround); hemiLight.intensity = m.hemiIntensity;
    scene.environmentIntensity = m.envIntensity;
    renderer.toneMappingExposure = m.exposure;
    scene.fog.color.set(m.fogColor);
    sky.uniforms.uSunDir.value.copy(m.sunDir);
    sky.uniforms.uZenith.value.set(m.skyZ); sky.uniforms.uHorizon.value.set(m.skyH); sky.uniforms.uGround.value.set(m.skyG);
    sky.uniforms.uCloudColor.value.set(m.cloudColor); sky.uniforms.uCloudOpacity.value = m.cloudOp;
    sky.uniforms.uStarIntensity.value = m.stars;
    practicalLights.forEach((pl) => { pl.intensity = m.pointIntensity; });
    if (sceneState) {
      sceneState.emissiveFixtures.forEach((em) => { em.emissiveIntensity = m.lampGlow; });
      sceneState.streetLampMats.forEach((sm) => { sm.emissiveIntensity = m.streetGlow; });
      sceneState.nightWindowMats.forEach((wm) => { wm.emissiveIntensity = m.winGlow; });
      sceneState.waterUniforms.forEach((wu) => {
        wu.uSunDir.value.copy(m.sunDir); wu.uSunColor.value.set(m.sunColor);
        wu.uSkyColor.value.set(m.skyH); wu.uNightGlow.value = m.poolGlow;
      });
    }
    document.querySelectorAll('.mode-pill button').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  }

  function applyFloorVisibility(val) {
    activeFloorCut = val;
    if (sceneState) {
      sceneState.floorGroups.forEach((fg, idx) => {
        fg.visible = (val === 'all') ? true : (idx <= Number(val));
      });
    }
    floorRail.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.floor === String(val)));
  }

  function loadPlanIntoScene(newPlan) {
    plan = newPlan;
    setTour(false);
    walkTarget = null;
    manualMode = false;
    hovered = null;
    if (tooltip) tooltip.hidden = true;
    brandName.textContent = plan.name;
    sceneState = buildCompleteResidence(rootGroup, tex, plan);
    rebuildPracticalLights();
    applyMode(currentMode);

    // Build vertical floor rail switcher
    floorRail.innerHTML = '';
    const mkFloorBtn = (label, val) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.floor = String(val); b.textContent = label;
      b.addEventListener('click', () => {
        applyFloorVisibility(val);
        if (val !== 'all') {
          const vp = plan.viewpoints.find((v) => v.floorIndex === Number(val));
          if (vp) jumpTo(vp);
        } else {
          const aerial = plan.viewpoints.find((v) => v.id === 'aerial');
          if (aerial) jumpTo(aerial);
        }
      });
      floorRail.appendChild(b);
    };
    plan.floors.slice().reverse().forEach((fl) => mkFloorBtn(fl.isRooftop ? 'Roof' : (fl.index === 0 ? 'G' : `F${fl.index}`), fl.index));
    if (plan.floors.length > 1) mkFloorBtn('All', 'all');
    applyFloorVisibility('all');

    // Populate Places drawer grouped by floor + Outside
    placesList.innerHTML = '';
    const groups = [...new Set(plan.viewpoints.map((v) => v.group))];
    groups.forEach((gName) => {
      const t = document.createElement('div'); t.className = 'places-group-title'; t.textContent = gName;
      placesList.appendChild(t);
      const grid = document.createElement('div'); grid.className = 'places-grid';
      plan.viewpoints.filter((v) => v.group === gName).forEach((vp) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'place-item'; b.textContent = vp.name;
        b.addEventListener('click', () => { jumpTo(vp); placesDrawer.hidden = true; });
        grid.appendChild(b);
      });
      placesList.appendChild(grid);
    });

    // Multi-floor minimap tabs
    planTabs.innerHTML = '';
    minimapFloorIdx = 0;
    plan.floors.forEach((fl, idx) => {
      const t = document.createElement('button');
      t.type = 'button'; t.className = `plan-tab${idx === 0 ? ' active' : ''}`; t.textContent = fl.name;
      t.addEventListener('click', () => {
        minimapFloorIdx = idx;
        planTabs.querySelectorAll('.plan-tab').forEach((el, k) => el.classList.toggle('active', k === idx));
        drawMinimap();
      });
      planTabs.appendChild(t);
    });

    // Continuous Real-Estate Agent Tour spline from entrance -> every room -> stairs -> every floor -> roof!
    const stops = plan.tourStops;
    tourPosCurve = new THREE.CatmullRomCurve3(stops.map((s) => new THREE.Vector3(...s.pos)), false, 'catmullrom', 0.35);
    tourLookCurve = new THREE.CatmullRomCurve3(stops.map((s) => new THREE.Vector3(...s.lookAt)), false, 'catmullrom', 0.35);
    tourDuration = Math.max(24, stops.length * 4.2);

    const startVp = plan.viewpoints.find((v) => v.id === 'gallery') || plan.viewpoints[0];
    camera.position.set(...startVp.pos);
    setLookAt(startVp.lookAt);
    currentFloorIdx = startVp.floorIndex || 0;
    applyEuler();
    updateRoomHUD();
  }

  function resolveCollisions(nx, nz, flIdx) {
    let x = THREE.MathUtils.clamp(nx, -34, 34);
    let z = THREE.MathUtils.clamp(nz, -plan.footprint.zMax - 12, plan.footprint.zMax + 18);
    const fl = plan.floors[flIdx];
    if (!fl) return [x, z];
    if (!fl.isRooftop) {
      fl.walls.forEach((w) => {
        const [sx, sz] = w.start, [ex, ez] = w.end;
        const dx = ex - sx, dz = ez - sz, len = Math.hypot(dx, dz);
        if (len < 0.01) return;
        const ux = dx / len, uz = dz / len;
        const ops = (w.openings || []).filter((o) => o.type === 'door' && o.sill <= 0.05).sort((a, b) => a.offset - b.offset);
        const segs = []; let cur = 0;
        ops.forEach((o) => { if (o.offset > cur + 0.01) segs.push([cur, o.offset]); cur = o.offset + o.width; });
        if (cur < len - 0.01) segs.push([cur, len]);
        const halfT = w.t * 0.5 + PLAYER_R;
        segs.forEach(([a, b]) => {
          const ax = sx + ux * a, az = sz + uz * a, bx = sx + ux * b, bz = sz + uz * b;
          const abx = bx - ax, abz = bz - az;
          const t = THREE.MathUtils.clamp(((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz), 0, 1);
          const ddx = x - (ax + abx * t), ddz = z - (az + abz * t);
          const dist = Math.hypot(ddx, ddz);
          if (dist < halfT && dist > 1e-5) { x += (ddx / dist) * (halfT - dist); z += (ddz / dist) * (halfT - dist); }
        });
      });
    }
    return [x, z];
  }

  function updateRoomHUD() {
    const y = camera.position.y;
    let bestFl = plan.floors[0];
    plan.floors.forEach((fl) => { if (y >= fl.elevationY - 0.4) bestFl = fl; });
    currentFloorIdx = bestFl.index;
    const x = camera.position.x, z = camera.position.z;
    const rm = bestFl.rooms.find((r) => x >= r.bounds[0] && x <= r.bounds[1] && z >= r.bounds[2] && z <= r.bounds[3]);
    if (rm) {
      roomBadge.textContent = plan.floors.length > 1 ? `${bestFl.name} · ${rm.name}` : rm.name;
      audio.setOutdoorMix(bestFl.isRooftop ? 1.0 : 0.0);
      return rm.type === 'bedroom' || rm.type === 'dining' || rm.type === 'master_bedroom' ? 'wood' : 'stone';
    }
    roomBadge.textContent = z < -plan.footprint.zMax ? 'Pool Terrace' : 'Coastal Lane';
    audio.setOutdoorMix(1.0);
    return 'outdoor';
  }

  function setTour(active, startFrom = null) {
    tourActive = active;
    btnTour.classList.toggle('active', active);
    icoPlay.style.display = active ? 'none' : '';
    icoPause.style.display = active ? '' : 'none';
    agentCard.hidden = !active;
    if (active) {
      applyFloorVisibility('all');
      walkTarget = null;
      dismissHint();
      if (startFrom !== null) tourTime = startFrom;
      else if (tourStopIdx < 0) tourTime = 0;
      tourStopIdx = -1;
      syncTourUI(tourTime / tourDuration);
    } else {
      audio.stopSpeech();
    }
  }

  function syncTourUI(u) {
    const stops = plan.tourStops;
    const idx = Math.min(stops.length - 1, Math.floor(u * stops.length));
    agentFill.style.width = `${Math.round(u * 100)}%`;
    if (idx !== tourStopIdx) {
      tourStopIdx = idx;
      const st = stops[idx];
      const flName = plan.floors[st.floorIndex]?.name || 'Exterior';
      agentFloorTag.textContent = flName;
      agentRoomTitle.textContent = st.room;
      agentCaption.textContent = st.caption;
      roomBadge.textContent = `${flName} · ${st.room}`;
      if (st.openDrawers && sceneState) {
        sceneState.interactables.forEach((it) => { if (it.labelOpen.includes('drawer')) it.open = true; });
      }
      audio.speak(`${st.room}. ${st.caption}`);
    }
  }

  function jumpTo(vp) {
    setTour(false); walkTarget = null;
    applyFloorVisibility('all');
    camera.position.set(...vp.pos);
    setLookAt(vp.lookAt);
    currentFloorIdx = vp.floorIndex || 0;
    applyEuler(); updateRoomHUD();
  }

  function drawMinimap() {
    if (planModal.hidden) return;
    const ctx = minimapCanvas.getContext('2d');
    const W = minimapCanvas.width, H = minimapCanvas.height;
    const fp = plan.footprint;
    const pad = 2.6;
    const x0 = fp.xMin - pad, x1 = fp.xMax + pad, z0 = fp.zMin - pad, z1 = fp.zMax + pad;
    const sx = (x) => ((x - x0) / (x1 - x0)) * W;
    const sz = (z) => ((z - z0) / (z1 - z0)) * H;

    ctx.fillStyle = '#f7f4ee'; ctx.fillRect(0, 0, W, H);
    const fl = plan.floors[minimapFloorIdx] || plan.floors[0];
    fl.rooms.forEach((r) => {
      ctx.fillStyle = r.floorMat === 'oak' ? '#e5d4bc' : r.floorMat === 'deck' ? '#dfd4c1' : '#efe9df';
      ctx.fillRect(sx(r.bounds[0]), sz(r.bounds[2]), sx(r.bounds[1]) - sx(r.bounds[0]), sz(r.bounds[3]) - sz(r.bounds[2]));
    });
    if (fl.stairHole) {
      const h = fl.stairHole;
      ctx.fillStyle = '#d3c8b6';
      ctx.fillRect(sx(h.xMin), sz(h.zMin), sx(h.xMax) - sx(h.xMin), sz(h.zMax) - sz(h.zMin));
      ctx.strokeStyle = '#6c6052'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 7; k++) {
        const yy = sz(h.zMin + (k / 7) * (h.zMax - h.zMin));
        ctx.beginPath(); ctx.moveTo(sx(h.xMin), yy); ctx.lineTo(sx(h.xMax), yy); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#25211d'; ctx.lineCap = 'square';
    fl.walls.forEach((w) => {
      ctx.lineWidth = Math.max(4, w.t * 22);
      ctx.beginPath(); ctx.moveTo(sx(w.start[0]), sz(w.start[1])); ctx.lineTo(sx(w.end[0]), sz(w.end[1])); ctx.stroke();
      (w.openings || []).forEach((o) => {
        const dx = w.end[0] - w.start[0], dz = w.end[1] - w.start[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
        ctx.strokeStyle = o.type === 'window' ? '#5ea3b0' : '#bc6d49'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx(w.start[0] + ux * o.offset), sz(w.start[1] + uz * o.offset));
        ctx.lineTo(sx(w.start[0] + ux * (o.offset + o.width)), sz(w.start[1] + uz * (o.offset + o.width))); ctx.stroke();
        ctx.strokeStyle = '#25211d';
      });
    });
    ctx.fillStyle = '#2e2923'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    fl.rooms.forEach((r) => ctx.fillText(r.name, sx(0.5 * (r.bounds[0] + r.bounds[1])), sz(0.5 * (r.bounds[2] + r.bounds[3]))));

    // Live player marker
    const px = sx(camera.position.x), pz = sz(camera.position.z);
    const ang = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    ctx.fillStyle = 'rgba(184,100,67,0.28)';
    ctx.beginPath(); ctx.moveTo(px, pz); ctx.arc(px, pz, 30, ang - 0.5, ang + 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b86443'; ctx.beginPath(); ctx.arc(px, pz, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }

  minimapCanvas.addEventListener('click', (e) => {
    const rect = minimapCanvas.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width, v = (e.clientY - rect.top) / rect.height;
    const fp = plan.footprint, pad = 2.6;
    const wx = (fp.xMin - pad) + u * (fp.xMax - fp.xMin + pad * 2);
    const wz = (fp.zMin - pad) + v * (fp.zMax - fp.zMin + pad * 2);
    const fl = plan.floors[minimapFloorIdx] || plan.floors[0];
    const [cx, cz] = resolveCollisions(wx, wz, fl.index);
    setTour(false); walkTarget = null;
    applyFloorVisibility('all');
    camera.position.set(cx, fl.elevationY + EYE_H, cz);
    updateRoomHUD();
    planModal.hidden = true;
  });

  // ── UPLOAD FLOOR PLAN STUDIO (Multi-Floor Real Client-Side CV Parser) ──
  const uploadModal = document.getElementById('upload-modal');
  const floorSlotsEl = document.getElementById('floor-slots');
  const floorCountEl = document.getElementById('floor-count');
  const previewCanvas = document.getElementById('upload-preview-canvas');
  const parseStatus = document.getElementById('parse-status');
  const inpThresh = document.getElementById('inp-thresh');
  const inpWidth = document.getElementById('inp-width');
  const inpHeight = document.getElementById('inp-height');
  const inpRooftop = document.getElementById('inp-rooftop');
  const inpName = document.getElementById('inp-name');
  const inpStyle = document.getElementById('inp-style');

  const uploadedFloors = [{ label: 'Ground floor', fileName: '', img: null, spec: null }];

  async function reparseSlot(idx) {
    const slot = uploadedFloors[idx];
    if (!slot || !slot.img) return;
    slot.spec = await analyzeFloorImage(slot.img, {
      threshold: Number(inpThresh.value),
      widthM: Number(inpWidth.value),
      floorIndex: idx,
    });
    slot.spec.label = slot.label;
    drawUploadPreview(slot);
  }

  function drawUploadPreview(slot) {
    const ctx = previewCanvas.getContext('2d');
    const W = previewCanvas.width, H = previewCanvas.height;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    if (slot.img) ctx.drawImage(slot.img, 0, 0, W, H);
    if (!slot.spec) return;
    const hw = slot.spec.widthM * 0.5, hd = slot.spec.depthM * 0.5;
    const sx = (x) => ((x + hw) / slot.spec.widthM) * W;
    const sz = (z) => ((z + hd) / slot.spec.depthM) * H;
    ctx.fillStyle = 'rgba(212,148,104,0.22)';
    slot.spec.rooms.forEach((r) => {
      const rx0 = sx(r.bounds[0]), rz0 = sz(r.bounds[2]);
      const rw = sx(r.bounds[1]) - rx0, rh = sz(r.bounds[3]) - rz0;
      ctx.fillRect(rx0, rz0, rw, rh);
      ctx.strokeStyle = 'rgba(184,108,70,0.75)'; ctx.lineWidth = 1.5; ctx.strokeRect(rx0, rz0, rw, rh);
      ctx.fillStyle = '#1f1b17'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(r.name, rx0 + rw * 0.5, rz0 + rh * 0.5);
      ctx.fillStyle = 'rgba(212,148,104,0.22)';
    });
    ctx.strokeStyle = '#1b1713'; ctx.lineWidth = 3.5;
    slot.spec.walls.forEach((w) => {
      ctx.beginPath(); ctx.moveTo(sx(w.start[0]), sz(w.start[1])); ctx.lineTo(sx(w.end[0]), sz(w.end[1])); ctx.stroke();
    });
    parseStatus.textContent = `Detected ${slot.spec.rawPreviewStats.wallCount} walls & ${slot.spec.rawPreviewStats.roomCount} rooms on ${slot.label}`;
  }

  function renderFloorSlots() {
    floorCountEl.textContent = String(uploadedFloors.length);
    floorSlotsEl.innerHTML = '';
    uploadedFloors.forEach((slot, idx) => {
      const row = document.createElement('div');
      row.className = `floor-slot${slot.img ? ' has-file' : ''}`;
      row.innerHTML = `
        <div class="floor-slot-left">
          <span class="floor-slot-name">${slot.label}</span>
          <span class="floor-slot-file">${slot.fileName || 'No image selected (uses auto layout)'}</span>
        </div>
        <div class="floor-slot-actions">
          <label class="slot-upload-btn">Upload<input type="file" accept="image/*" /></label>
          ${idx > 0 ? '<button type="button" class="slot-del-btn" title="Remove floor">×</button>' : ''}
        </div>
      `;
      row.querySelector('input[type="file"]').addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = async () => {
            slot.img = img; slot.fileName = f.name;
            await reparseSlot(idx);
            renderFloorSlots();
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(f);
      });
      const del = row.querySelector('.slot-del-btn');
      if (del) del.addEventListener('click', () => { uploadedFloors.splice(idx, 1); renderFloorSlots(); });
      floorSlotsEl.appendChild(row);
    });
  }
  renderFloorSlots();

  document.getElementById('btn-add-floor').addEventListener('click', () => {
    if (uploadedFloors.length >= 4) return;
    uploadedFloors.push({ label: `Floor ${uploadedFloors.length + 1}`, fileName: '', img: null, spec: null });
    renderFloorSlots();
  });
  [inpThresh, inpWidth].forEach((el) => el.addEventListener('input', () => {
    document.getElementById('lbl-thresh').textContent = inpThresh.value;
    document.getElementById('lbl-width').textContent = inpWidth.value;
    uploadedFloors.forEach((_, i) => reparseSlot(i));
  }));
  inpHeight.addEventListener('input', () => { document.getElementById('lbl-height').textContent = inpHeight.value; });

  document.querySelectorAll('.preset-btn').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    loadPlanIntoScene(buildPresetPlan(btn.dataset.preset));
    uploadModal.hidden = true;
  }));

  document.getElementById('btn-build-3d').addEventListener('click', async () => {
    const specs = [];
    for (let i = 0; i < uploadedFloors.length; i++) {
      const slot = uploadedFloors[i];
      if (slot.img && !slot.spec) await reparseSlot(i);
      if (slot.spec) specs.push(slot.spec);
      else {
        // Fallback template matching uploaded floor count cleanly
        const p = buildPresetPlan('sora3');
        const srcFl = p.floors[Math.min(i, 1)];
        specs.push({
          label: slot.label,
          widthM: Number(inpWidth.value),
          depthM: 10.0,
          walls: srcFl.walls,
          rooms: srcFl.rooms,
        });
      }
    }
    const customPlan = buildPlanFromUploads({
      name: inpName.value.trim() || 'Custom Residence',
      style: inpStyle.value,
      includeRooftop: inpRooftop.checked,
      floorHeight: Number(inpHeight.value),
      floorSpecs: specs,
    });
    loadPlanIntoScene(customPlan);
    uploadModal.hidden = true;
  });

  // Wire HUD buttons
  document.getElementById('btn-upload-open').addEventListener('click', () => { uploadModal.hidden = false; });
  document.getElementById('close-upload').addEventListener('click', () => { uploadModal.hidden = true; });
  document.querySelectorAll('.mode-pill button').forEach((b) => b.addEventListener('click', () => applyMode(b.dataset.mode)));
  btnTour.addEventListener('click', () => setTour(!tourActive));
  document.getElementById('agent-stop').addEventListener('click', () => setTour(false));
  document.getElementById('agent-prev').addEventListener('click', () => {
    const step = tourDuration / plan.tourStops.length;
    tourTime = Math.max(0, tourTime - step);
    tourStopIdx = -1; syncTourUI(tourTime / tourDuration);
  });
  document.getElementById('agent-next').addEventListener('click', () => {
    const step = tourDuration / plan.tourStops.length;
    tourTime = (tourTime + step) % tourDuration;
    tourStopIdx = -1; syncTourUI(tourTime / tourDuration);
  });
  document.getElementById('btn-sound').addEventListener('click', () => {
    const on = audio.toggle();
    document.getElementById('ico-sound-on').style.display = on ? '' : 'none';
    document.getElementById('ico-sound-off').style.display = on ? 'none' : '';
  });
  document.getElementById('btn-places').addEventListener('click', () => { placesDrawer.hidden = !placesDrawer.hidden; });
  document.getElementById('close-places').addEventListener('click', () => { placesDrawer.hidden = true; });
  document.getElementById('btn-plan').addEventListener('click', () => { planModal.hidden = false; drawMinimap(); });
  document.getElementById('close-plan').addEventListener('click', () => { planModal.hidden = true; });
  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });

  // Pointer & Keyboard navigation + Interactive drawers/doors
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const keys = new Set();
  let dragging = false, dragDist = 0, lastX = 0, lastY = 0, hovered = null;
  const dismissHint = () => hint.classList.add('hidden');

  function checkHover(cx, cy) {
    if (!sceneState) return;
    ndc.x = (cx / window.innerWidth) * 2 - 1;
    ndc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const meshes = sceneState.interactables.flatMap((it) => it.hitMeshes);
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length && hits[0].distance < 7.5) {
      hovered = hits[0].object.userData.interactable;
      tooltip.textContent = hovered.open ? hovered.labelClose : hovered.labelOpen;
      tooltip.style.left = `${cx}px`; tooltip.style.top = `${cy}px`;
      tooltip.hidden = false; canvas.classList.add('pointer-interact');
    } else {
      hovered = null; tooltip.hidden = true; canvas.classList.remove('pointer-interact');
    }
  }

  canvas.addEventListener('pointerdown', (e) => { dragging = true; dragDist = 0; lastX = e.clientX; lastY = e.clientY; dismissHint(); });
  window.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      dragDist += Math.hypot(dx, dy); lastX = e.clientX; lastY = e.clientY;
      if (dragDist > 3) {
        setTour(false);
        yaw -= dx * 0.0042;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0038, -1.25, 1.25);
        renderer.setPixelRatio(1.0);
      }
    }
    checkHover(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => {
    if (!dragging) return; dragging = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (dragDist < 6) {
      checkHover(e.clientX, e.clientY);
      if (hovered) { hovered.open = !hovered.open; audio.playCabinet(hovered.open); }
      else {
        const flY = plan.floors[currentFloorIdx]?.elevationY || 0;
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -flY);
        ndc.x = (e.clientX / window.innerWidth) * 2 - 1; ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(plane, pt) && pt.distanceTo(camera.position) < 22) {
          const [cx, cz] = resolveCollisions(pt.x, pt.z, currentFloorIdx);
          setTour(false); walkTarget = new THREE.Vector3(cx, flY + EYE_H, cz);
        }
      }
    }
  });
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      dismissHint(); setTour(false); walkTarget = null;
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('resize', () => {
    const a = window.innerWidth / window.innerHeight;
    camera.aspect = a; camera.fov = a < 1 ? 76 : 58; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function stepFrame(dt, elapsed) {
    sky.uniforms.uTime.value = elapsed;
    if (sceneState) {
      sceneState.waterUniforms.forEach((wu) => { wu.uTime.value = elapsed; });
      sceneState.interactables.forEach((it) => it.update(dt));
    }

    if (tourActive && !manualMode && tourPosCurve) {
      tourTime += dt;
      if (tourTime >= tourDuration) tourTime = 0;
      const u = tourTime / tourDuration;
      camera.position.copy(tourPosCurve.getPointAt(u));
      const lk = tourLookCurve.getPointAt(u);
      setLookAt([lk.x, lk.y, lk.z]);
      syncTourUI(u);
      applyEuler();
      updateRoomHUD();
    } else if (!manualMode) {
      const px0 = camera.position.x, pz0 = camera.position.z;
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const mv = new THREE.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) mv.add(fwd);
      if (keys.has('KeyS') || keys.has('ArrowDown')) mv.sub(fwd);
      if (keys.has('KeyD') || keys.has('ArrowRight')) mv.add(right);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mv.sub(right);
      if (mv.lengthSq() > 0) {
        mv.normalize().multiplyScalar(3.5 * dt);
        const [cx, cz] = resolveCollisions(camera.position.x + mv.x, camera.position.z + mv.z, currentFloorIdx);
        camera.position.x = cx; camera.position.z = cz;
      } else if (walkTarget) {
        const to = new THREE.Vector3().subVectors(walkTarget, camera.position); to.y = 0;
        if (to.length() < 0.08) walkTarget = null;
        else {
          to.normalize().multiplyScalar(Math.min(to.length(), 3.6 * dt));
          const [cx, cz] = resolveCollisions(camera.position.x + to.x, camera.position.z + to.z, currentFloorIdx);
          camera.position.x = cx; camera.position.z = cz;
        }
      }
      applyEuler();
      const surf = updateRoomHUD();
      const dist = Math.hypot(camera.position.x - px0, camera.position.z - pz0);
      if (dist > 0.001) audio.updateWalk(dist, surf);
    }
    if (!planModal.hidden) drawMinimap();
    renderer.render(scene, camera);
  }

  // Deterministic QA hooks
  window.setMode = (m) => applyMode(m);
  window.setFloor = (f) => applyFloorVisibility(f);
  window.setViewpoint = (id) => {
    const vp = plan.viewpoints.find((v) => v.id === id);
    if (!vp) return;
    dismissHint(); setTour(false); manualMode = true;
    applyFloorVisibility('all');
    camera.position.set(...vp.pos); setLookAt(vp.lookAt); applyEuler(); updateRoomHUD();
  };
  window.openDrawers = (open = true) => {
    sceneState?.interactables.forEach((it) => { if (it.labelOpen.includes('drawer')) { it.open = open; it.progress = open ? 0.85 : 0; it.update(1.0); } });
  };
  window.triggerTourStop = (idx) => {
    dismissHint(); manualMode = true;
    setTour(true, (idx / plan.tourStops.length) * tourDuration);
    const st = plan.tourStops[Math.min(idx, plan.tourStops.length - 1)];
    camera.position.set(...st.pos); setLookAt(st.lookAt); applyEuler();
    syncTourUI(idx / plan.tourStops.length);
  };
  window.renderFrame = (t = 0) => stepFrame(0.016, t);

  loadPlanIntoScene(plan);
  setProg(100);
  document.getElementById('loading-overlay').classList.add('done');
  window.__ready = true;

  let lastTs = performance.now();
  const tStart = lastTs;
  const loop = (ts) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
    if (!manualMode) stepFrame(dt, (ts - tStart) / 1000);
  };
  requestAnimationFrame(loop);
}

init();
