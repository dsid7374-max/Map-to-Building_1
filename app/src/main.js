import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import './styles.css';
import { createHighDetailTextures } from './textures.js';
import { createSkyDome } from './shaders.js';
import { buildPresetPlan } from './plans.js';
import { isPdfFile, scanPdfDocument, loadImageToCanvas } from './pdfScanner.js';
import { analyzeFloorSource, buildPlanFromUploads, computeSharedPlotBox, ROOM_TYPE_OPTIONS } from './floorplanParser.js';
import { buildCompleteResidence } from './sceneBuilder.js';
import { ResidenceAudio } from './audio.js';

const PLAYER_R = 0.28;

// Continuous solar keyframes (6:00 AM -> 10:00 PM) with +Z sunset azimuth behind the villa & skyline!
const TIME_KEYS = [
  {
    h: 6.0,
    sunDir: [-0.72, 0.16, 0.67], sunCol: '#ffbe98', sunInt: 1.40,
    fillCol: '#8fb4e4', fillInt: 0.60,
    hemiSky: '#a4bee6', hemiGnd: '#72757e', hemiInt: 0.80,
    envInt: 0.34, exp: 0.90, fogCol: '#cfaeb0',
    skyZ: '#294072', skyH: '#e6b29a', skyG: '#6e5c5c', cloudCol: '#f2ccb8', cloudOp: 0.46,
    stars: 0.10, rose: 0.55, lampGlow: 1.8, streetGlow: 1.4, winGlow: 0.7, poolGlow: 0.55, pointInt: 7.5,
  },
  {
    h: 12.0,
    sunDir: [0.30, 0.86, -0.42], sunCol: '#fff8ef', sunInt: 1.98,
    fillCol: '#bddcf7', fillInt: 0.58,
    hemiSky: '#aad0f4', hemiGnd: '#959da6', hemiInt: 0.94,
    envInt: 0.48, exp: 0.84, fogCol: '#cadde9',
    skyZ: '#2764b2', skyH: '#d5e6f4', skyG: '#a5b0b6', cloudCol: '#fafaf7', cloudOp: 0.45,
    stars: 0.0, rose: 0.0, lampGlow: 0.45, streetGlow: 0.08, winGlow: 0.0, poolGlow: 0.0, pointInt: 5.5,
  },
  {
    h: 15.5,
    sunDir: [0.46, 0.58, -0.67], sunCol: '#fff3e2', sunInt: 1.92,
    fillCol: '#b6d8f5', fillInt: 0.58,
    hemiSky: '#a6ccf0', hemiGnd: '#8c959e', hemiInt: 0.92,
    envInt: 0.46, exp: 0.85, fogCol: '#c6dae8',
    skyZ: '#2d62a8', skyH: '#dbe5ef', skyG: '#9ea6ab', cloudCol: '#fff7ee', cloudOp: 0.42,
    stars: 0.0, rose: 0.08, lampGlow: 0.55, streetGlow: 0.1, winGlow: 0.0, poolGlow: 0.0, pointInt: 6.2,
  },
  {
    h: 18.75,
    sunDir: [-0.36, 0.14, 0.92], sunCol: '#ffa973', sunInt: 1.82,
    fillCol: '#bfa8cb', fillInt: 0.72,
    hemiSky: '#a88bb4', hemiGnd: '#6b646d', hemiInt: 0.78,
    envInt: 0.34, exp: 0.95, fogCol: '#8a5d6d',
    skyZ: '#222b58', skyH: '#ef9c7b', skyG: '#47363e', cloudCol: '#f29e88', cloudOp: 0.52,
    stars: 0.16, rose: 1.0, lampGlow: 2.85, streetGlow: 2.45, winGlow: 1.35, poolGlow: 1.15, pointInt: 12.5,
  },
  {
    h: 22.0,
    sunDir: [-0.35, 0.56, 0.75], sunCol: '#8ca9e0', sunInt: 0.45,
    fillCol: '#48608e', fillInt: 0.36,
    hemiSky: '#2d416d', hemiGnd: '#2c251f', hemiInt: 0.46,
    envInt: 0.20, exp: 1.06, fogCol: '#101829',
    skyZ: '#070e1d', skyH: '#1b2c4c', skyG: '#0c1119', cloudCol: '#24344f', cloudOp: 0.24,
    stars: 1.0, rose: 0.0, lampGlow: 3.9, streetGlow: 3.6, winGlow: 2.2, poolGlow: 1.7, pointInt: 16.5,
  },
];

const lerp = (a, b, t) => a + (b - a) * t;
const colA = new THREE.Color();
const colB = new THREE.Color();
const lerpHex = (h1, h2, t, out) => out.copy(colA.set(h1)).lerp(colB.set(h2), t);

function formatClock(hour) {
  const totalMin = Math.round(hour * 60);
  const hh24 = Math.floor(totalMin / 60) % 24;
  const mm = totalMin % 60;
  const suf = hh24 >= 12 ? 'PM' : 'AM';
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${hh12}:${String(mm).padStart(2, '0')} ${suf}`;
}

function init() {
  const loaderFill = document.getElementById('loader-fill');
  const setProg = (v) => { if (loaderFill) loaderFill.style.width = `${v}%`; };

  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#8a5d6d', 62, 330);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const getBaseFov = () => (window.innerWidth / window.innerHeight < 1 ? 68 : 50);
  const camera = new THREE.PerspectiveCamera(getBaseFov(), window.innerWidth / window.innerHeight, 0.1, 480);

  let yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0;
  let camGoalPos = null, camGoalLook = null;
  let roomZoomFov = 58;

  const setLookAt = (arr, instant = true) => {
    const dir = new THREE.Vector3(...arr).sub(camera.position).normalize();
    const ny = Math.atan2(-dir.x, -dir.z);
    const np = Math.asin(THREE.MathUtils.clamp(dir.y, -0.98, 0.98));
    targetYaw = ny; targetPitch = np;
    if (instant) { yaw = ny; pitch = np; }
  };
  const applyEuler = () => { camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, 0); };

  const sky = createSkyDome();
  scene.add(sky.mesh);

  const sunLight = new THREE.DirectionalLight('#ffa973', 1.95);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 90;
  const sh = 22;
  sunLight.shadow.camera.left = -sh; sunLight.shadow.camera.right = sh;
  sunLight.shadow.camera.top = sh; sunLight.shadow.camera.bottom = -sh;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  // Soft shadowless waterfront bounce light so backlit sunset arrival & cutaway stay luminous!
  const fillLight = new THREE.DirectionalLight('#e4a6b5', 0.68);
  fillLight.position.set(8, 10, -28);
  scene.add(fillLight);

  const hemiLight = new THREE.HemisphereLight('#b87e9e', '#7a5948', 0.62);
  scene.add(hemiLight);

  const practicalLights = [];
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  setProg(40);
  const tex = createHighDetailTextures();
  const audio = new ResidenceAudio();

  let plan = buildPresetPlan('proposed2');
  let sceneState = null;
  let currentHour = 15.5; // 3:30 PM crisp architectural daylight!
  let currentView = 'f0'; // Start on Ground Floor dollhouse so non-square layout & zero pool are unmistakably clear!
  let prevViewBeforeRoom = 'arrival';
  let activeRoomItem = null;
  let roomItemsList = [];
  let roomThumbs = {};

  // Orbit state for EXTERIOR aerial view
  let orbitTheta = -0.68;
  let orbitPhi = 0.92;
  let orbitRadius = 28.0;
  let targetOrbitTheta = orbitTheta, targetOrbitPhi = orbitPhi, targetOrbitRadius = orbitRadius;

  let tourActive = false, tourTime = 0, tourStopIdx = -1, tourPosCurve = null, tourLookCurve = null, tourDuration = 46;
  let manualMode = false;
  let hoveredInteractable = null;
  let buildAnim = null;

  // DOM refs
  const brandName = document.getElementById('brand-name');
  const brandTagline = document.getElementById('brand-tagline');
  const arrivalTitle = document.getElementById('arrival-title');
  const arrivalStrip = document.getElementById('arrival-strip');
  const arrivalCards = document.getElementById('arrival-cards');
  const viewTabs = document.getElementById('view-tabs');
  const floorDropdown = document.getElementById('floor-dropdown');
  const fdTrigger = document.getElementById('fd-trigger');
  const fdMenu = document.getElementById('fd-menu');
  const fdCurCode = document.getElementById('fd-cur-code');
  const fdCurName = document.getElementById('fd-cur-name');
  const hotspotLayer = document.getElementById('hotspot-layer');
  const hotspotPreview = document.getElementById('hotspot-preview');
  const hpThumb = document.getElementById('hp-thumb');
  const hpNum = document.getElementById('hp-num');
  const hpTitle = document.getElementById('hp-title');
  const hpSub = document.getElementById('hp-sub');
  const timeSlider = document.getElementById('time-slider');
  const timePill = document.getElementById('time-pill');
  const roomModal = document.getElementById('room-modal');
  const roomBackdrop = document.getElementById('room-modal-backdrop');
  const rmCrumb = document.getElementById('rm-crumb');
  const rmTitle = document.getElementById('rm-title');
  const rmSub = document.getElementById('rm-sub');
  const compassWedge = document.getElementById('compass-wedge');
  const compassDeg = document.getElementById('compass-deg');
  const agentCard = document.getElementById('agent-card');
  const agentFloorTag = document.getElementById('agent-floor-tag');
  const agentRoomTitle = document.getElementById('agent-room-title');
  const agentCaption = document.getElementById('agent-caption');
  const agentFill = document.getElementById('agent-progress-fill');
  const tooltip = document.getElementById('hover-tooltip');
  const hint = document.getElementById('controls-hint');
  const buildToast = document.getElementById('build-toast');
  const buildToastText = document.getElementById('build-toast-text');
  const btnTour = document.getElementById('btn-tour');
  const icoPlay = document.getElementById('ico-play');
  const icoPause = document.getElementById('ico-pause');
  const tourBtnLabel = document.getElementById('tour-btn-label');

  function sampleLighting(hour) {
    const h = THREE.MathUtils.clamp(hour, 6, 22);
    let a = TIME_KEYS[0], b = TIME_KEYS[TIME_KEYS.length - 1];
    for (let i = 0; i < TIME_KEYS.length - 1; i++) {
      if (h >= TIME_KEYS[i].h && h <= TIME_KEYS[i + 1].h) { a = TIME_KEYS[i]; b = TIME_KEYS[i + 1]; break; }
    }
    const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h);
    const s = t * t * (3 - 2 * t);
    return { a, b, t: s };
  }

  function applyTimeOfDay(hour) {
    currentHour = THREE.MathUtils.clamp(Number(hour), 6, 22);
    timeSlider.value = String(currentHour);
    timePill.textContent = formatClock(currentHour);
    const pct = ((currentHour - 6) / 16) * 100;
    timePill.style.left = `${THREE.MathUtils.clamp(pct, 10, 90)}%`;

    const { a, b, t } = sampleLighting(currentHour);
    const sunDir = new THREE.Vector3(
      lerp(a.sunDir[0], b.sunDir[0], t),
      lerp(a.sunDir[1], b.sunDir[1], t),
      lerp(a.sunDir[2], b.sunDir[2], t)
    ).normalize();
    sunLight.position.copy(sunDir).multiplyScalar(38);
    lerpHex(a.sunCol, b.sunCol, t, sunLight.color);
    sunLight.intensity = lerp(a.sunInt, b.sunInt, t);

    lerpHex(a.fillCol, b.fillCol, t, fillLight.color);
    fillLight.intensity = lerp(a.fillInt, b.fillInt, t);

    lerpHex(a.hemiSky, b.hemiSky, t, hemiLight.color);
    lerpHex(a.hemiGnd, b.hemiGnd, t, hemiLight.groundColor);
    hemiLight.intensity = lerp(a.hemiInt, b.hemiInt, t);

    scene.environmentIntensity = lerp(a.envInt, b.envInt, t);
    renderer.toneMappingExposure = lerp(a.exp, b.exp, t);
    lerpHex(a.fogCol, b.fogCol, t, scene.fog.color);

    sky.uniforms.uSunDir.value.copy(sunDir);
    lerpHex(a.skyZ, b.skyZ, t, sky.uniforms.uZenith.value);
    lerpHex(a.skyH, b.skyH, t, sky.uniforms.uHorizon.value);
    lerpHex(a.skyG, b.skyG, t, sky.uniforms.uGround.value);
    lerpHex(a.cloudCol, b.cloudCol, t, sky.uniforms.uCloudColor.value);
    sky.uniforms.uCloudOpacity.value = lerp(a.cloudOp, b.cloudOp, t);
    sky.uniforms.uStarIntensity.value = lerp(a.stars, b.stars, t);
    sky.uniforms.uRoseGlow.value = lerp(a.rose, b.rose, t);

    const pInt = lerp(a.pointInt, b.pointInt, t);
    practicalLights.forEach((pl) => { pl.intensity = pInt; });

    if (sceneState) {
      const lGlow = lerp(a.lampGlow, b.lampGlow, t);
      const stGlow = lerp(a.streetGlow, b.streetGlow, t);
      const wGlow = lerp(a.winGlow, b.winGlow, t);
      const pGlow = lerp(a.poolGlow, b.poolGlow, t);
      sceneState.emissiveFixtures.forEach((em) => { em.emissiveIntensity = lGlow; });
      sceneState.streetLampMats.forEach((sm) => { sm.emissiveIntensity = stGlow; });
      sceneState.nightWindowMats.forEach((wm) => { wm.emissiveIntensity = wGlow; });
      sceneState.waterUniforms.forEach((wu) => {
        wu.uSunDir.value.copy(sunDir);
        wu.uSunColor.value.copy(sunLight.color);
        wu.uSkyColor.value.copy(sky.uniforms.uHorizon.value);
        wu.uNightGlow.value = pGlow;
      });
    }
  }

  function rebuildPracticalLights() {
    practicalLights.forEach((p) => scene.remove(p));
    practicalLights.length = 0;
    const fp = plan.footprint;
    const cx = 0.5 * (fp.xMin + fp.xMax);
    const cz = 0.5 * (fp.zMin + fp.zMax);
    const hw = Math.max(4, (fp.xMax - fp.xMin) * 0.5);
    const maxFloors = plan.floors.filter((f) => !f.isRooftop).slice(0, 2);
    maxFloors.forEach((fl) => {
      const ly = fl.elevationY + fl.height - 0.65;
      [-hw * 0.55, 0, hw * 0.55].forEach((ox) => {
        const pl = new THREE.PointLight('#ffebd0', 12.5, 19, 1.25);
        pl.position.set(cx + ox, ly, cz - 0.6);
        scene.add(pl);
        practicalLights.push(pl);
      });
    });
  }

  function buildRoomItemsList() {
    const items = [];
    plan.floors.forEach((fl) => {
      fl.rooms.forEach((rm) => {
        const [x0, x1, z0, z1] = rm.bounds;
        const cx = 0.5 * (x0 + x1), cz = 0.5 * (z0 + z1);
        items.push({
          id: rm.id,
          num: rm.num || '01',
          name: rm.name,
          subtitle: rm.subtitle || fl.name,
          floorIndex: fl.index,
          floorLabel: fl.shortLabel || fl.name.toUpperCase(),
          isExterior: false,
          hero: Boolean(rm.hero),
          hotspotPos: [cx, fl.elevationY + 0.9, cz],
          arrivalPos: [cx, fl.elevationY + 1.45, Math.min(plan.footprint.zMin + 0.1, cz)],
          camPos: rm.camPos || [cx - 0.8, fl.elevationY + 1.62, z1 - 0.9],
          lookAt: rm.lookAt || [cx, fl.elevationY + 1.35, z0 + 0.6],
          openDrawers: Boolean(rm.openDrawers || rm.type === 'kitchen'),
        });
      });
    });
    (plan.exteriorHotspots || []).forEach((eh) => {
      items.push({
        id: eh.id,
        num: eh.num || '03',
        name: eh.name,
        subtitle: eh.subtitle || 'Waterfront terrace',
        floorIndex: eh.floorIndex ?? 0,
        floorLabel: 'OUTSIDE',
        isExterior: true,
        hero: Boolean(eh.hero),
        hotspotPos: eh.pos,
        arrivalPos: eh.pos,
        camPos: eh.camPos,
        lookAt: eh.lookAt,
        openDrawers: false,
      });
    });
    items.sort((a, b) => Number(a.num) - Number(b.num));
    return items;
  }

  function applyCutawayForView(view) {
    if (!sceneState) return;
    if (view === 'arrival' || view === 'exterior' || activeRoomItem) {
      sceneState.floorGroups.forEach((fg) => { fg.visible = true; fg.scale.y = 1; });
      sceneState.ceilingGroups.forEach((cg) => { cg.visible = true; });
      sceneState.stairGroups.forEach((sg) => { sg.visible = true; sg.scale.y = 1; });
      return;
    }
    const flIdx = Number(view.slice(1));
    sceneState.floorGroups.forEach((fg, idx) => { fg.visible = idx <= flIdx; fg.scale.y = 1; });
    sceneState.ceilingGroups.forEach((cg, idx) => {
      // Hide selected floor's ceiling so top-down dollhouse reveals EVERY room cleanly!
      cg.visible = idx < flIdx;
    });
    sceneState.stairGroups.forEach((sg) => {
      const ff = sg.userData?.fromFloor ?? 0;
      sg.visible = ff <= flIdx;
      sg.scale.y = 1;
    });
  }

  function getViewCamera(view) {
    const fp = plan.footprint;
    const hw = Math.max(Math.abs(fp.xMin), Math.abs(fp.xMax));
    const hd = Math.max(Math.abs(fp.zMin), Math.abs(fp.zMax));
    const topFl = plan.floors[plan.floors.length - 1];
    const topY = topFl.elevationY + (topFl.isRooftop ? 2.4 : topFl.height);

    if (view === 'arrival') {
      const vp = plan.viewpoints.find((v) => v.id === 'arrival');
      return {
        pos: vp ? [...vp.pos] : [0, 2.7, -hd - 17.8],
        lookAt: vp ? [...vp.lookAt] : [0, Math.max(2.6, topY * 0.42), 0],
        fov: getBaseFov(),
      };
    }
    if (view === 'exterior') {
      const x = Math.sin(orbitTheta) * Math.sin(orbitPhi) * orbitRadius;
      const y = Math.max(2.5, Math.cos(orbitPhi) * orbitRadius + 2.5);
      const z = Math.cos(orbitTheta) * Math.sin(orbitPhi) * orbitRadius;
      return { pos: [x, y, z], lookAt: [0, topY * 0.36, -0.5], fov: getBaseFov() };
    }
    const flIdx = Math.min(plan.floors.length - 1, Math.max(0, Number(view.slice(1)) || 0));
    const fl = plan.floors[flIdx];
    const aspect = window.innerWidth / window.innerHeight;
    const fovRad = (aspect < 1 ? 58 : 48) * Math.PI / 180;
    const halfSpanW = hw + (plan.siteMode === 'urban_plot' ? 3.4 : 3.2);
    const halfSpanD = hd + (plan.siteMode === 'urban_plot' ? 6.6 : 4.4);
    const distByH = halfSpanD / Math.tan(fovRad * 0.5);
    const distByW = halfSpanW / (Math.tan(fovRad * 0.5) * Math.max(0.4, aspect));
    const dist = Math.max(distByH, distByW);
    return {
      pos: [0.0, fl.elevationY + dist + 0.9, (plan.siteMode === 'urban_plot' ? 3.1 : 3.8) + flIdx * 0.3],
      lookAt: [0.0, fl.elevationY + 0.2, plan.siteMode === 'urban_plot' ? 1.05 : -0.4],
      fov: aspect < 1 ? 58 : 48,
    };
  }

  function buildHotspotDOM() {
    hotspotLayer.innerHTML = '';
    roomItemsList.forEach((it) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hotspot-pin${it.hero ? ' hero' : ''}`;
      btn.dataset.id = it.id;
      btn.textContent = it.num;
      btn.title = `${it.num} · ${it.name}`;
      btn.addEventListener('pointerenter', () => showHotspotPreview(it, btn));
      btn.addEventListener('pointerleave', () => { hotspotPreview.hidden = true; });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        hotspotPreview.hidden = true;
        openRoom(it.id);
      });
      hotspotLayer.appendChild(btn);
    });
  }

  function showHotspotPreview(it, pinEl) {
    if (activeRoomItem || tourActive) return;
    const r = pinEl.getBoundingClientRect();
    hpThumb.src = roomThumbs[it.id] || '';
    hpNum.textContent = it.num;
    hpTitle.textContent = it.name;
    hpSub.textContent = it.subtitle;
    const px = THREE.MathUtils.clamp(r.left + r.width * 0.5, 118, window.innerWidth - 118);
    const py = r.top < 200 ? r.bottom + 210 : r.top - 8;
    hotspotPreview.style.left = `${px}px`;
    hotspotPreview.style.top = `${py}px`;
    hotspotPreview.hidden = false;
  }

  function updateHotspotPositions() {
    if (activeRoomItem || tourActive || currentView === 'exterior' || buildAnim) {
      hotspotLayer.style.display = 'none';
      return;
    }
    hotspotLayer.style.display = '';
    const v = new THREE.Vector3();
    const w = window.innerWidth, h = window.innerHeight;
    const curFlIdx = currentView.startsWith('f') ? Number(currentView.slice(1)) : -1;

    hotspotLayer.querySelectorAll('.hotspot-pin').forEach((btn) => {
      const it = roomItemsList.find((x) => x.id === btn.dataset.id);
      if (!it) { btn.style.display = 'none'; return; }

      let show = false;
      if (currentView === 'arrival') {
        show = it.hero;
        if (show) {
          if (it.isExterior) v.set(it.arrivalPos[0], 0.05, it.arrivalPos[2]);
          else if (plan.siteMode === 'urban_plot') v.set(it.hotspotPos[0] * 0.72, it.hotspotPos[1] + 0.65, plan.footprint.zMax + 0.35);
          else v.set(it.hotspotPos[0] * 0.72, it.hotspotPos[1] + 0.85, plan.footprint.zMin - 0.5);
        }
      } else {
        show = it.floorIndex === curFlIdx || (curFlIdx === 0 && it.isExterior);
        if (show) v.set(...it.hotspotPos);
      }

      if (!show) { btn.style.display = 'none'; return; }
      v.project(camera);
      if (v.z > 1 || v.z < -1) { btn.style.display = 'none'; return; }
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < 16 || sx > w - 16 || sy < 56 || sy > h - 66) { btn.style.display = 'none'; return; }
      btn.style.display = 'inline-flex';
      btn.style.left = `${sx}px`;
      btn.style.top = `${sy}px`;
    });
  }

  function renderArrivalCards() {
    arrivalCards.innerHTML = '';
    const heroes = roomItemsList.filter((x) => x.hero).slice(0, 3);
    const list = heroes.length ? heroes : roomItemsList.slice(0, 3);
    list.forEach((it) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'arrival-card';
      c.innerHTML = `
        <div class="ac-img-wrap">
          <img src="${roomThumbs[it.id] || ''}" alt="${it.name}" />
          <span class="ac-num">${it.num}</span>
        </div>
        <div class="ac-meta">
          <div class="ac-name">${it.name}</div>
          <div class="ac-sub">${it.subtitle}</div>
        </div>
      `;
      c.addEventListener('click', () => openRoom(it.id));
      arrivalCards.appendChild(c);
    });
  }

  function captureRoomThumbnails() {
    if (!sceneState || !roomItemsList.length) return;
    const savedPos = camera.position.clone();
    const savedYaw = yaw, savedPitch = pitch, savedFov = camera.fov, savedAspect = camera.aspect;
    const savedFloorVis = sceneState.floorGroups.map((g) => g.visible);
    const savedCeilVis = sceneState.ceilingGroups.map((g) => g.visible);
    const savedStairVis = sceneState.stairGroups.map((g) => g.visible);
    const savedAutoShadow = renderer.shadowMap.autoUpdate;
    const savedPR = renderer.getPixelRatio();

    sceneState.floorGroups.forEach((g) => { g.visible = true; g.scale.y = 1; });
    sceneState.ceilingGroups.forEach((g) => { g.visible = true; });
    sceneState.stairGroups.forEach((g) => { g.visible = true; g.scale.y = 1; });

    // Compute shadows once, then render all room thumbnails cheaply at 288x176
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.setPixelRatio(1);
    renderer.setSize(288, 176, false);

    camera.aspect = 288 / 176;
    camera.fov = 62;
    camera.updateProjectionMatrix();

    roomItemsList.forEach((it) => {
      camera.position.set(...it.camPos);
      setLookAt(it.lookAt, true);
      applyEuler();
      renderer.render(scene, camera);
      roomThumbs[it.id] = canvas.toDataURL('image/jpeg', 0.76);
    });

    // Restore exact full-resolution viewport & state
    renderer.setPixelRatio(savedPR);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.autoUpdate = savedAutoShadow;
    camera.position.copy(savedPos);
    yaw = targetYaw = savedYaw; pitch = targetPitch = savedPitch;
    camera.aspect = savedAspect;
    camera.fov = savedFov; camera.updateProjectionMatrix();
    applyEuler();
    sceneState.floorGroups.forEach((g, i) => { g.visible = savedFloorVis[i]; });
    sceneState.ceilingGroups.forEach((g, i) => { g.visible = savedCeilVis[i]; });
    sceneState.stairGroups.forEach((g, i) => { g.visible = savedStairVis[i]; });
    renderArrivalCards();
  }

  function buildNavAndDropdown() {
    viewTabs.innerHTML = '';
    const mkTab = (label, viewId) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.view = viewId;
      b.textContent = label;
      b.addEventListener('click', () => setView(viewId, false));
      viewTabs.appendChild(b);
    };
    mkTab('EXTERIOR', 'exterior');
    plan.floors.forEach((fl) => mkTab(fl.shortLabel || (fl.isRooftop ? 'ROOF' : `F${fl.index}`), `f${fl.index}`));
    mkTab('ARRIVAL', 'arrival');

    fdMenu.innerHTML = '';
    plan.floors.slice().reverse().forEach((fl) => {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'fd-option';
      opt.dataset.view = `f${fl.index}`;
      const shortName = fl.shortLabel ? (fl.shortLabel[0] + fl.shortLabel.slice(1).toLowerCase()) : fl.name;
      opt.innerHTML = `<span class="fd-code">${fl.code || (fl.isRooftop ? 'R' : fl.index)}</span><span>${shortName}</span>`;
      opt.addEventListener('click', () => {
        fdMenu.hidden = true;
        setView(`f${fl.index}`, false);
      });
      fdMenu.appendChild(opt);
    });
  }

  function syncViewChrome() {
    const hudTop = document.getElementById('hud-top');
    const timeWrap = document.getElementById('time-slider-wrap');
    const inRoom = Boolean(activeRoomItem);
    hudTop.hidden = inRoom;
    timeWrap.hidden = inRoom;
    viewTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.view === currentView));
    const isCutaway = currentView.startsWith('f');
    arrivalStrip.hidden = currentView !== 'arrival' || inRoom || tourActive;
    floorDropdown.hidden = !isCutaway || inRoom || tourActive;
    hint.style.display = (currentView !== 'exterior' || inRoom || tourActive) ? 'none' : '';
    if (isCutaway) {
      const flIdx = Number(currentView.slice(1));
      const fl = plan.floors[flIdx];
      if (fl) {
        fdCurCode.textContent = fl.code || (fl.isRooftop ? 'R' : String(fl.index));
        fdCurName.textContent = fl.shortLabel ? (fl.shortLabel[0] + fl.shortLabel.slice(1).toLowerCase()) : fl.name;
      }
      fdMenu.querySelectorAll('.fd-option').forEach((o) => o.classList.toggle('active', o.dataset.view === currentView));
    }
    hotspotPreview.hidden = true;
  }

  function setView(view, instant = false) {
    setTour(false);
    buildAnim = null;
    buildToast.hidden = true;
    fdMenu.hidden = true;
    if (activeRoomItem) closeRoom(true);
    currentView = view;
    manualMode = instant;
    applyCutawayForView(view);
    const gc = getViewCamera(view);
    camera.fov = gc.fov;
    camera.updateProjectionMatrix();
    if (instant) {
      camGoalPos = null; camGoalLook = null;
      camera.position.set(...gc.pos);
      setLookAt(gc.lookAt, true);
      applyEuler();
    } else {
      camGoalPos = new THREE.Vector3(...gc.pos);
      camGoalLook = new THREE.Vector3(...gc.lookAt);
    }
    syncViewChrome();
    updateHotspotPositions();
  }

  function openRoom(roomId, instant = false) {
    const item = roomItemsList.find((x) => x.id === roomId);
    if (!item) return;
    setTour(false);
    dismissHint();
    hotspotPreview.hidden = true;
    if (!activeRoomItem) prevViewBeforeRoom = currentView;
    activeRoomItem = item;
    manualMode = instant;
    applyCutawayForView('arrival'); // show full ceiling & chandelier inside 360° room!
    if (item.openDrawers && sceneState) {
      sceneState.interactables.forEach((it) => { if (it.labelOpen.includes('drawer')) { it.open = true; if (instant) { it.progress = 0.85; it.update(1); } } });
    }
    roomZoomFov = window.innerWidth / window.innerHeight < 1 ? 68 : 58;
    camera.fov = roomZoomFov; camera.updateProjectionMatrix();
    camGoalPos = null; camGoalLook = null;
    camera.position.set(...item.camPos);
    setLookAt(item.lookAt, true);
    applyEuler();

    rmCrumb.textContent = `${plan.name.toUpperCase()} · ${item.floorLabel} · ROOM ${item.num}`;
    rmTitle.textContent = item.name;
    rmSub.textContent = item.subtitle;
    roomModal.hidden = false;
    roomBackdrop.hidden = false;
    syncViewChrome();
    hotspotLayer.style.display = 'none';
    updateCompass();
  }

  function closeRoom(skipRestore = false) {
    activeRoomItem = null;
    roomModal.hidden = true;
    roomBackdrop.hidden = true;
    if (!skipRestore) setView(prevViewBeforeRoom, false);
  }

  function stepRoom(delta) {
    if (!activeRoomItem) return;
    const idx = roomItemsList.findIndex((x) => x.id === activeRoomItem.id);
    const next = roomItemsList[(idx + delta + roomItemsList.length) % roomItemsList.length];
    if (next) openRoom(next.id, false);
  }

  function updateCompass() {
    if (!activeRoomItem) return;
    const deg = ((-yaw * 180) / Math.PI % 360 + 360) % 360;
    compassDeg.textContent = `${Math.round(deg)}°`;
    compassWedge.setAttribute('transform', `rotate(${deg.toFixed(1)} 32 32)`);
  }

  function loadPlanIntoScene(newPlan, animateBuild = false) {
    plan = newPlan;
    setTour(false);
    activeRoomItem = null;
    roomModal.hidden = true;
    roomBackdrop.hidden = true;
    hoveredInteractable = null;
    tooltip.hidden = true;
    hotspotPreview.hidden = true;
    camGoalPos = null; camGoalLook = null;

    brandName.textContent = plan.name;
    brandTagline.textContent = plan.tagline || `${plan.floors.length}-LEVEL RESIDENCE`;
    arrivalTitle.textContent = `Explore ${plan.name}`;

    sceneState = buildCompleteResidence(rootGroup, tex, plan);
    rebuildPracticalLights();
    roomItemsList = buildRoomItemsList();
    roomThumbs = {};
    buildNavAndDropdown();
    buildHotspotDOM();

    const fp = plan.footprint;
    const hw = Math.max(Math.abs(fp.xMin), Math.abs(fp.xMax));
    const hd = Math.max(Math.abs(fp.zMin), Math.abs(fp.zMax));
    orbitRadius = Math.max(24, Math.hypot(hw, hd) * 2.75);
    targetOrbitRadius = orbitRadius;

    applyTimeOfDay(currentHour);
    captureRoomThumbnails();

    // Tour spline
    const stops = plan.tourStops;
    tourPosCurve = new THREE.CatmullRomCurve3(stops.map((s) => new THREE.Vector3(...s.pos)), false, 'catmullrom', 0.35);
    tourLookCurve = new THREE.CatmullRomCurve3(stops.map((s) => new THREE.Vector3(...s.lookAt)), false, 'catmullrom', 0.35);
    tourDuration = Math.max(26, stops.length * 4.4);

    if (animateBuild) {
      currentView = 'exterior';
      sceneState.floorGroups.forEach((fg) => { fg.visible = false; fg.scale.y = 0.01; });
      sceneState.ceilingGroups.forEach((cg) => { cg.visible = true; });
      sceneState.stairGroups.forEach((sg) => { sg.visible = false; sg.scale.y = 0.01; });
      const topY = plan.floors[plan.floors.length - 1].elevationY + 3;
      camera.position.set(-hw - 8.5, topY + 6.5, -hd - 11.0);
      setLookAt([0, topY * 0.35, 0], true);
      applyEuler();
      buildToast.hidden = false;
      buildToastText.textContent = `Building ${plan.floors[0].name}…`;
      buildAnim = { elapsed: 0, perFloor: 0.95, total: plan.floors.length };
      syncViewChrome();
    } else {
      const startView = plan.siteMode === 'urban_plot' ? 'f0' : 'arrival';
      setView(startView, false);
      const gc = getViewCamera(startView);
      camera.position.set(...gc.pos);
      setLookAt(gc.lookAt, true);
      applyEuler();
      camGoalPos = null; camGoalLook = null;
      updateHotspotPositions();
    }
  }

  function setTour(active) {
    tourActive = active;
    btnTour.classList.toggle('active', active);
    icoPlay.style.display = active ? 'none' : '';
    icoPause.style.display = active ? '' : 'none';
    tourBtnLabel.textContent = active ? 'Pause' : 'Tour';
    agentCard.hidden = !active;
    if (active) {
      buildAnim = null; buildToast.hidden = true;
      if (activeRoomItem) { activeRoomItem = null; roomModal.hidden = true; roomBackdrop.hidden = true; }
      applyCutawayForView('arrival');
      arrivalStrip.hidden = true;
      floorDropdown.hidden = true;
      hotspotPreview.hidden = true;
      camGoalPos = null; camGoalLook = null;
      dismissHint();
      if (tourStopIdx < 0) tourTime = 0;
      tourStopIdx = -1;
      syncTourUI(tourTime / tourDuration);
    } else {
      audio.stopSpeech();
      syncViewChrome();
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
      if (st.openDrawers && sceneState) {
        sceneState.interactables.forEach((it) => { if (it.labelOpen.includes('drawer')) it.open = true; });
      }
      audio.speak(`${st.room}. ${st.caption}`);
    }
  }

  // ── SCAN PDF & FLOOR PLAN STUDIO ──────────────────────────────────────────
  const uploadModal = document.getElementById('upload-modal');
  const floorSlotsEl = document.getElementById('floor-slots');
  const floorCountEl = document.getElementById('floor-count');
  const previewCanvas = document.getElementById('upload-preview-canvas');
  const parseStatus = document.getElementById('parse-status');
  const detectedRoomsEl = document.getElementById('detected-rooms');
  const mainDropzone = document.getElementById('main-dropzone');
  const multiInput = document.getElementById('inp-multi-file');
  const inpThresh = document.getElementById('inp-thresh');
  const inpWidth = document.getElementById('inp-width');
  const inpHeight = document.getElementById('inp-height');
  const inpRooftop = document.getElementById('inp-rooftop');
  const inpName = document.getElementById('inp-name');
  const inpStyle = document.getElementById('inp-style');

  const scannedFloors = [];
  let selectedSlotIdx = 0;

  async function reparseAllSlots() {
    const sharedPlotBox = computeSharedPlotBox(scannedFloors);
    for (let i = 0; i < scannedFloors.length; i++) {
      const slot = scannedFloors[i];
      if (!slot?.canvas) continue;
      slot.spec = await analyzeFloorSource(slot.canvas, {
        threshold: Number(inpThresh.value),
        widthM: Number(inpWidth.value),
        floorIndex: i,
        textItems: slot.textItems || [],
        cadData: slot.cadData || null,
        sharedPlotBox,
      });
      slot.spec.label = slot.label;
    }
    const sel = scannedFloors[selectedSlotIdx];
    if (sel?.canvas) {
      drawUploadPreview(sel);
      renderDetectedRooms(sel);
    }
  }

  function drawUploadPreview(slot) {
    const ctx = previewCanvas.getContext('2d');
    const W = previewCanvas.width, H = previewCanvas.height;
    ctx.fillStyle = '#faf7f2'; ctx.fillRect(0, 0, W, H);
    if (!slot?.canvas) return;
    const srcCanvas = slot.spec?.previewCanvas || slot.canvas;
    const [cx0, cy0, cw, ch] = slot.spec?.cropNorm || [0, 0, 1, 1];
    // Preserve exact aspect ratio of the architectural plan inside the preview box
    const pad = 16;
    const aspect = (cw * srcCanvas.width) / Math.max(1, ch * srcCanvas.height);
    let dw = W - pad * 2, dh = dw / aspect;
    if (dh > H - pad * 2) { dh = H - pad * 2; dw = dh * aspect; }
    const ox = (W - dw) * 0.5, oy = (H - dh) * 0.5;
    ctx.drawImage(srcCanvas, cx0 * srcCanvas.width, cy0 * srcCanvas.height, cw * srcCanvas.width, ch * srcCanvas.height, ox, oy, dw, dh);
    if (!slot.spec) return;
    const hw = slot.spec.widthM * 0.5, hd = slot.spec.depthM * 0.5;
    const sx = (x) => ox + ((x + hw) / slot.spec.widthM) * dw;
    const sz = (z) => oy + ((z + hd) / slot.spec.depthM) * dh;

    // Detected rooms shaded subtly
    slot.spec.rooms.forEach((r) => {
      const rx0 = sx(r.bounds[0]), rz0 = sz(r.bounds[2]);
      const rw = sx(r.bounds[1]) - rx0, rh = sz(r.bounds[3]) - rz0;
      ctx.fillStyle = r.isOutdoor
        ? 'rgba(72,110,138,0.16)'
        : r.type === 'lift'
        ? 'rgba(90,98,108,0.22)'
        : r.type === 'hall'
        ? 'rgba(65,160,175,0.15)'
        : 'rgba(212,148,104,0.16)';
      ctx.fillRect(rx0, rz0, rw, rh);
      ctx.strokeStyle = 'rgba(165,98,58,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(rx0, rz0, rw, rh);
    });
    // Structural walls drawn sharp (including true angled walls!)
    ctx.strokeStyle = '#14110e'; ctx.lineWidth = 2.4; ctx.lineCap = 'square';
    slot.spec.walls.forEach((w) => {
      ctx.beginPath(); ctx.moveTo(sx(w.start[0]), sz(w.start[1])); ctx.lineTo(sx(w.end[0]), sz(w.end[1])); ctx.stroke();
    });
    // True non-square outer plot boundary outline
    if (slot.spec.plotPolygon?.length >= 3) {
      ctx.save();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.0; ctx.setLineDash([5, 4]);
      ctx.beginPath();
      slot.spec.plotPolygon.forEach(([px, pz], idx) => {
        if (idx === 0) ctx.moveTo(sx(px), sz(pz));
        else ctx.lineTo(sx(px), sz(pz));
      });
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    // Exact RCC columns highlighted in terracotta
    if (slot.spec.columns?.length) {
      ctx.fillStyle = '#c84b2a';
      slot.spec.columns.forEach((col) => {
        ctx.fillRect(sx(col.x - col.w * 0.5), sz(col.z - col.d * 0.5), Math.max(3, col.w * (dw / slot.spec.widthM)), Math.max(3, col.d * (dh / slot.spec.depthM)));
      });
    }
    // Crisp room labels only inside rooms wide enough to read cleanly
    ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
    slot.spec.rooms.forEach((r) => {
      const rw = sx(r.bounds[1]) - sx(r.bounds[0]);
      const rh = sz(r.bounds[3]) - sz(r.bounds[2]);
      if (rw < 34 || rh < 18) return;
      const lx = sx(0.5 * (r.bounds[0] + r.bounds[1]));
      const ly = sz(0.5 * (r.bounds[2] + r.bounds[3]));
      const short = r.name.length > 13 ? r.name.slice(0, 12) + '…' : r.name;
      const tw = ctx.measureText(short).width + 6;
      ctx.fillStyle = 'rgba(255,252,247,0.88)'; ctx.fillRect(lx - tw * 0.5, ly - 6, tw, 12);
      ctx.fillStyle = '#1b1713'; ctx.fillText(short, lx, ly + 3);
    });

    const st = slot.spec.rawPreviewStats;
    const extras = [];
    if (st.isCad) extras.push('CAD Vectors');
    if (st.angledCount) extras.push(`${st.angledCount} angled`);
    if (st.columnCount) extras.push(`${st.columnCount} columns`);
    if (st.stairCount) extras.push(`${st.stairCount} stair${st.stairCount > 1 ? 's' : ''}`);
    if (st.carCount) extras.push(`${st.carCount} cars`);
    if (st.windowCount) extras.push(`${st.windowCount} windows`);
    extras.push(st.hasPool ? 'Pool detected' : 'No pool');
    if (st.textLabelsMatched) extras.push(`${st.textLabelsMatched} PDF labels`);
    parseStatus.textContent = `${slot.label}: ${st.wallCount} walls · ${st.roomCount} rooms (${slot.spec.widthM}×${slot.spec.depthM} m)${extras.length ? ' · ' + extras.join(' · ') : ''}`;
  }

  function renderDetectedRooms(slot) {
    detectedRoomsEl.innerHTML = '';
    if (!slot?.spec) return;
    slot.spec.rooms.forEach((rm) => {
      const chip = document.createElement('div'); chip.className = 'room-chip';
      const span = document.createElement('span'); span.textContent = rm.name;
      const sel = document.createElement('select');
      ROOM_TYPE_OPTIONS.forEach((opt) => {
        const o = document.createElement('option'); o.value = opt.value; o.textContent = opt.label;
        if (rm.type === opt.value) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => {
        rm.type = sel.value;
        rm.floorMat = (rm.type === 'garage' || rm.type === 'lift')
          ? 'darkstone'
          : (rm.type === 'bedroom' || rm.type === 'master_bedroom' || rm.type === 'dining' || rm.type === 'office' || rm.type === 'lounge' || rm.type === 'closet')
          ? 'oak'
          : (rm.type === 'rooftop' ? 'deck' : 'travertine');
        const labelOpt = ROOM_TYPE_OPTIONS.find((o) => o.value === rm.type);
        if (labelOpt) { rm.name = labelOpt.label; span.textContent = rm.name; }
        drawUploadPreview(slot);
      });
      chip.append(span, sel);
      detectedRoomsEl.appendChild(chip);
    });
  }

  function renderFloorSlots() {
    floorCountEl.textContent = String(scannedFloors.length);
    floorSlotsEl.innerHTML = '';
    if (!scannedFloors.length) {
      floorSlotsEl.innerHTML = '<div class="floor-slot"><span class="floor-slot-file">No files yet — drop Ground &amp; First floor PDFs (one or multiple)</span></div>';
      return;
    }
    scannedFloors.forEach((slot, idx) => {
      const row = document.createElement('div');
      row.className = `floor-slot${slot.canvas ? ' has-file' : ''}${idx === selectedSlotIdx ? ' selected' : ''}`;
      row.innerHTML = `
        <div class="floor-slot-left">
          <span class="floor-slot-name">${slot.label}${slot.cadData?.hasCadLayers ? ' · CAD' : ''}</span>
          <span class="floor-slot-file">${slot.fileName || 'Empty slot — upload PDF or image'}</span>
        </div>
        <div class="floor-slot-actions">
          <label class="slot-upload-btn">PDF/Img<input type="file" accept=".pdf,application/pdf,image/*" /></label>
          <button type="button" class="slot-del-btn" title="Remove floor">×</button>
        </div>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.closest('label')) return;
        selectedSlotIdx = idx;
        renderFloorSlots();
        drawUploadPreview(slot);
        renderDetectedRooms(slot);
      });
      row.querySelector('input[type="file"]').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (f) await ingestFileIntoSlot(f, idx);
      });
      row.querySelector('.slot-del-btn').addEventListener('click', async () => {
        scannedFloors.splice(idx, 1);
        selectedSlotIdx = Math.max(0, Math.min(selectedSlotIdx, scannedFloors.length - 1));
        if (scannedFloors.length) await reparseAllSlots();
        renderFloorSlots();
        if (!scannedFloors.length) {
          const ctx = previewCanvas.getContext('2d');
          ctx.fillStyle = '#faf7f2'; ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
          detectedRoomsEl.innerHTML = '';
          parseStatus.textContent = 'Drop a PDF or image to preview detected walls & rooms';
        }
      });
      floorSlotsEl.appendChild(row);
    });
  }

  async function ingestFileIntoSlot(file, idx) {
    try {
      parseStatus.textContent = `Scanning ${file.name}…`;
      if (isPdfFile(file)) {
        const buf = await file.arrayBuffer();
        const pages = await scanPdfDocument(buf, { singlePageOnly: true, fileName: file.name, onProgress: (_, __, msg) => { parseStatus.textContent = msg; } });
        const pg = pages[0];
        scannedFloors[idx] = { label: pg.suggestedLabel || scannedFloors[idx]?.label, sortRank: pg.sortRank ?? idx, fileName: `${file.name} (p.1)`, canvas: pg.canvas, textItems: pg.textItems, cadData: pg.cadData, spec: null };
      } else {
        const imgData = await loadImageToCanvas(file);
        scannedFloors[idx] = { label: imgData.suggestedLabel || `Floor ${idx + 1}`, sortRank: imgData.sortRank ?? idx, fileName: file.name, canvas: imgData.canvas, textItems: [], cadData: imgData.cadData, spec: null };
      }
      selectedSlotIdx = idx;
      await reparseAllSlots();
      renderFloorSlots();
    } catch (err) {
      parseStatus.textContent = `Error reading file: ${err.message}`;
    }
  }

  async function ingestMultiFiles(fileList) {
    const files = [...fileList];
    if (!files.length) return;
    try {
      for (let i = scannedFloors.length - 1; i >= 0; i--) {
        if (!scannedFloors[i].canvas) scannedFloors.splice(i, 1);
      }
      for (const file of files) {
        if (scannedFloors.length >= 6) break;
        if (isPdfFile(file)) {
          parseStatus.textContent = `Scanning CAD vectors in ${file.name}…`;
          const buf = await file.arrayBuffer();
          const pages = await scanPdfDocument(buf, { maxPages: 5, fileName: file.name, onProgress: (_, __, msg) => { parseStatus.textContent = msg; } });
          pages.forEach((pg) => {
            scannedFloors.push({
              label: pg.suggestedLabel,
              sortRank: pg.sortRank ?? scannedFloors.length,
              fileName: `${file.name} · Page ${pg.pageNumber}/${pg.totalPages}`,
              canvas: pg.canvas,
              textItems: pg.textItems,
              cadData: pg.cadData,
              spec: null,
            });
          });
        } else {
          parseStatus.textContent = `Scanning image ${file.name}…`;
          const imgData = await loadImageToCanvas(file);
          scannedFloors.push({
            label: imgData.suggestedLabel || (scannedFloors.length === 0 ? 'Ground floor' : `Floor ${scannedFloors.length + 1}`),
            sortRank: imgData.sortRank ?? scannedFloors.length,
            fileName: file.name,
            canvas: imgData.canvas,
            textItems: [],
            cadData: imgData.cadData,
            spec: null,
          });
        }
      }
      scannedFloors.sort((a, b) => (a.sortRank ?? 0) - (b.sortRank ?? 0));
      if (scannedFloors.length === 1) {
        inpName.value = files[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 32) || 'My PDF Residence';
      } else if (/my pdf|residence|ground[\s_]*floor|first[\s_]*floor/i.test(inpName.value)) {
        inpName.value = 'Custom Residence';
      }
      selectedSlotIdx = Math.min(selectedSlotIdx, scannedFloors.length - 1);
      await reparseAllSlots();
      renderFloorSlots();
      multiInput.value = '';
    } catch (err) {
      parseStatus.textContent = `Scan error: ${err.message}`;
    }
  }

  multiInput.addEventListener('change', (e) => { if (e.target.files?.length) ingestMultiFiles(e.target.files); });
  ['dragover', 'dragenter'].forEach((ev) => mainDropzone.addEventListener(ev, (e) => { e.preventDefault(); mainDropzone.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((ev) => mainDropzone.addEventListener(ev, (e) => { e.preventDefault(); mainDropzone.classList.remove('dragover'); }));
  mainDropzone.addEventListener('drop', (e) => { if (e.dataTransfer?.files?.length) ingestMultiFiles(e.dataTransfer.files); });

  document.getElementById('btn-clear-floors').addEventListener('click', () => {
    scannedFloors.length = 0;
    selectedSlotIdx = 0;
    renderFloorSlots();
    const ctx = previewCanvas.getContext('2d');
    ctx.fillStyle = '#faf7f2'; ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
    detectedRoomsEl.innerHTML = '';
    parseStatus.textContent = 'Drop a PDF or image to preview detected walls & rooms';
  });
  document.getElementById('btn-add-floor').addEventListener('click', () => {
    if (scannedFloors.length >= 6) return;
    scannedFloors.push({ label: scannedFloors.length === 0 ? 'Ground floor' : `Floor ${scannedFloors.length + 1}`, sortRank: scannedFloors.length, fileName: '', canvas: null, textItems: [], cadData: null, spec: null });
    selectedSlotIdx = scannedFloors.length - 1;
    renderFloorSlots();
  });
  [inpThresh, inpWidth].forEach((el) => el.addEventListener('input', async () => {
    document.getElementById('lbl-thresh').textContent = inpThresh.value;
    document.getElementById('lbl-width').textContent = inpWidth.value;
    await reparseAllSlots();
  }));
  inpHeight.addEventListener('input', () => { document.getElementById('lbl-height').textContent = inpHeight.value; });

  document.querySelectorAll('.preset-btn').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    uploadModal.hidden = true;
    loadPlanIntoScene(buildPresetPlan(btn.dataset.preset), true);
  }));

  document.getElementById('btn-build-3d').addEventListener('click', async () => {
    const validSlots = scannedFloors.filter((s) => s.canvas !== null);
    if (!validSlots.length) {
      parseStatus.textContent = 'Please upload a PDF or floor-plan image first (or pick a demo preset above).';
      return;
    }
    const sharedPlotBox = computeSharedPlotBox(validSlots);
    const specs = [];
    for (let i = 0; i < validSlots.length; i++) {
      const slot = validSlots[i];
      if (!slot.spec) {
        slot.spec = await analyzeFloorSource(slot.canvas, {
          threshold: Number(inpThresh.value),
          widthM: Number(inpWidth.value),
          floorIndex: i,
          textItems: slot.textItems || [],
          cadData: slot.cadData || null,
          sharedPlotBox,
        });
      }
      slot.spec.label = slot.label;
      specs.push(slot.spec);
    }
    const customPlan = buildPlanFromUploads({
      name: inpName.value.trim() || 'Custom Residence',
      style: inpStyle.value,
      includeRooftop: inpRooftop.checked,
      floorHeight: Number(inpHeight.value),
      floorSpecs: specs,
    });
    uploadModal.hidden = true;
    applyTimeOfDay(15.5);
    loadPlanIntoScene(customPlan, true);
  });

  renderFloorSlots();

  // Wire primary HUD
  document.getElementById('brand-lockup').addEventListener('click', () => setView('arrival', false));
  document.getElementById('btn-upload-open').addEventListener('click', () => { uploadModal.hidden = false; uploadModal.scrollTop = 0; });
  document.getElementById('close-upload').addEventListener('click', () => { uploadModal.hidden = true; });
  fdTrigger.addEventListener('click', (e) => { e.stopPropagation(); fdMenu.hidden = !fdMenu.hidden; });
  window.addEventListener('click', (e) => { if (!floorDropdown.contains(e.target)) fdMenu.hidden = true; });
  timeSlider.addEventListener('input', () => { dismissHint(); applyTimeOfDay(Number(timeSlider.value)); });
  timeSlider.addEventListener('change', () => { if (!activeRoomItem && !buildAnim) captureRoomThumbnails(); });
  btnTour.addEventListener('click', () => setTour(!tourActive));
  document.getElementById('agent-stop').addEventListener('click', () => setTour(false));
  document.getElementById('agent-prev').addEventListener('click', () => { tourTime = Math.max(0, tourTime - tourDuration / plan.tourStops.length); tourStopIdx = -1; syncTourUI(tourTime / tourDuration); });
  document.getElementById('agent-next').addEventListener('click', () => { tourTime = (tourTime + tourDuration / plan.tourStops.length) % tourDuration; tourStopIdx = -1; syncTourUI(tourTime / tourDuration); });
  document.getElementById('rm-close').addEventListener('click', () => closeRoom(false));
  document.getElementById('rm-prev').addEventListener('click', () => stepRoom(-1));
  document.getElementById('rm-next').addEventListener('click', () => stepRoom(1));
  document.getElementById('btn-sound').addEventListener('click', () => {
    const on = audio.toggle();
    document.getElementById('ico-sound-on').style.display = on ? '' : 'none';
    document.getElementById('ico-sound-off').style.display = on ? 'none' : '';
  });

  // Pointer & wheel interaction
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let dragging = false, dragDist = 0, lastX = 0, lastY = 0;
  const dismissHint = () => hint.classList.add('hidden');

  canvas.addEventListener('wheel', (e) => {
    if (!uploadModal.hidden) return;
    e.preventDefault();
    dismissHint();
    if (activeRoomItem) {
      roomZoomFov = THREE.MathUtils.clamp(roomZoomFov + e.deltaY * 0.025, 38, 76);
      camera.fov = roomZoomFov; camera.updateProjectionMatrix();
    } else if (currentView === 'exterior') {
      targetOrbitRadius = THREE.MathUtils.clamp(targetOrbitRadius + e.deltaY * 0.03, 13, 62);
    } else if (currentView.startsWith('f')) {
      camera.position.y = THREE.MathUtils.clamp(camera.position.y + e.deltaY * 0.02, 10, 42);
    }
  }, { passive: false });

  function checkInteractHover(cx, cy) {
    if (!sceneState || !activeRoomItem) { hoveredInteractable = null; tooltip.hidden = true; canvas.classList.remove('pointer-interact'); return; }
    ndc.x = (cx / window.innerWidth) * 2 - 1;
    ndc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const meshes = sceneState.interactables.flatMap((it) => it.hitMeshes);
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length && hits[0].distance < 7.5) {
      hoveredInteractable = hits[0].object.userData.interactable;
      tooltip.textContent = hoveredInteractable.open ? hoveredInteractable.labelClose : hoveredInteractable.labelOpen;
      tooltip.style.left = `${cx}px`; tooltip.style.top = `${cy}px`;
      tooltip.hidden = false; canvas.classList.add('pointer-interact');
    } else {
      hoveredInteractable = null; tooltip.hidden = true; canvas.classList.remove('pointer-interact');
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; dragDist = 0; lastX = e.clientX; lastY = e.clientY;
    dismissHint();
  });
  window.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      dragDist += Math.hypot(dx, dy); lastX = e.clientX; lastY = e.clientY;
      if (dragDist > 2) {
        if (activeRoomItem) {
          targetYaw -= dx * 0.0052;
          targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0044, -1.15, 1.15);
        } else if (currentView === 'exterior') {
          setTour(false); manualMode = false;
          targetOrbitTheta -= dx * 0.0055;
          targetOrbitPhi = THREE.MathUtils.clamp(targetOrbitPhi - dy * 0.0048, 0.25, 1.42);
        } else {
          // Gentle look tilt on arrival/dollhouse
          setTour(false); camGoalPos = null; camGoalLook = null; manualMode = false;
          targetYaw -= dx * 0.0028;
          targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0022, -1.45, 0.45);
        }
      }
    }
    checkInteractHover(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (dragDist < 6 && activeRoomItem) {
      checkInteractHover(e.clientX, e.clientY);
      if (hoveredInteractable) { hoveredInteractable.open = !hoveredInteractable.open; audio.playCabinet(hoveredInteractable.open); }
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!uploadModal.hidden) uploadModal.hidden = true;
      else if (activeRoomItem) closeRoom(false);
    } else if (activeRoomItem && e.key === 'ArrowRight') stepRoom(1);
    else if (activeRoomItem && e.key === 'ArrowLeft') stepRoom(-1);
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    if (!activeRoomItem) camera.fov = currentView.startsWith('f') ? (camera.aspect < 1 ? 58 : 48) : getBaseFov();
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateHotspotPositions();
  });

  function stepFrame(dt, elapsed) {
    sky.uniforms.uTime.value = elapsed;
    if (sceneState) {
      sceneState.waterUniforms.forEach((wu) => { wu.uTime.value = elapsed; });
      sceneState.interactables.forEach((it) => it.update(dt));
    }

    if (buildAnim && sceneState) {
      buildAnim.elapsed += dt;
      const curFl = Math.floor(buildAnim.elapsed / buildAnim.perFloor);
      sceneState.floorGroups.forEach((fg, idx) => {
        const lt = (buildAnim.elapsed - idx * buildAnim.perFloor) / buildAnim.perFloor;
        if (lt <= 0) fg.visible = false;
        else { fg.visible = true; fg.scale.y = Math.max(0.01, 1 - Math.pow(1 - Math.min(1, lt * 1.15), 3)); }
      });
      sceneState.stairGroups.forEach((sg, idx) => {
        const lt = (buildAnim.elapsed - (idx + 0.55) * buildAnim.perFloor) / (buildAnim.perFloor * 0.7);
        sg.visible = lt > 0;
        if (lt > 0) sg.scale.y = Math.max(0.01, 1 - Math.pow(1 - Math.min(1, lt), 3));
      });
      if (curFl < buildAnim.total) {
        buildToastText.textContent = `Building ${plan.floors[curFl].name} (${curFl + 1}/${buildAnim.total})…`;
      } else {
        sceneState.floorGroups.forEach((fg) => { fg.visible = true; fg.scale.y = 1; });
        sceneState.stairGroups.forEach((sg) => { sg.visible = true; sg.scale.y = 1; });
        buildAnim = null;
        buildToastText.textContent = `${plan.name} ready!`;
        setView(plan.siteMode === 'urban_plot' ? 'f0' : 'arrival', false);
        setTimeout(() => { if (!buildAnim) buildToast.hidden = true; }, 2200);
      }
    }

    const damp = 1 - Math.exp(-dt * 11);
    yaw += (targetYaw - yaw) * damp;
    pitch += (targetPitch - pitch) * damp;

    if (tourActive && !manualMode && tourPosCurve) {
      tourTime += dt;
      if (tourTime >= tourDuration) tourTime = 0;
      const u = tourTime / tourDuration;
      camera.position.lerp(tourPosCurve.getPointAt(u), 1 - Math.exp(-dt * 6.5));
      const lk = tourLookCurve.getPointAt(u);
      setLookAt([lk.x, lk.y, lk.z], false);
      syncTourUI(u);
      applyEuler();
    } else if (!manualMode && !buildAnim) {
      if (activeRoomItem) {
        applyEuler();
        updateCompass();
      } else if (currentView === 'exterior') {
        orbitTheta += (targetOrbitTheta - orbitTheta) * damp;
        orbitPhi += (targetOrbitPhi - orbitPhi) * damp;
        orbitRadius += (targetOrbitRadius - orbitRadius) * damp;
        const gc = getViewCamera('exterior');
        camera.position.lerp(new THREE.Vector3(...gc.pos), 1 - Math.exp(-dt * 6.5));
        setLookAt(gc.lookAt, false);
        applyEuler();
      } else {
        if (camGoalPos) {
          camera.position.lerp(camGoalPos, 1 - Math.exp(-dt * 5.2));
          if (camGoalLook) setLookAt([camGoalLook.x, camGoalLook.y, camGoalLook.z], false);
          if (camera.position.distanceTo(camGoalPos) < 0.08) camGoalPos = null;
        }
        applyEuler();
      }
    }

    updateHotspotPositions();
    renderer.render(scene, camera);
  }

  // Deterministic QA hooks
  window.setView = (v) => setView(v, true);
  window.setTimeOfDay = (h) => applyTimeOfDay(h);
  window.openRoom = (id) => openRoom(id, true);
  window.closeRoom = () => closeRoom(false);
  window.hoverHotspot = (id) => {
    const it = roomItemsList.find((x) => x.id === id);
    const pin = hotspotLayer.querySelector(`.hotspot-pin[data-id="${id}"]`);
    if (it && pin) showHotspotPreview(it, pin);
  };
  window.getFloorCount = () => plan.floors.length;
  window.getHotspotIds = () => roomItemsList.map((r) => r.id);
  window.finishBuild = () => {
    if (buildAnim && sceneState) {
      sceneState.floorGroups.forEach((fg) => { fg.visible = true; fg.scale.y = 1; });
      sceneState.stairGroups.forEach((sg) => { sg.visible = true; sg.scale.y = 1; });
      buildAnim = null;
      buildToast.hidden = true;
      setView(plan.siteMode === 'urban_plot' ? 'f0' : 'arrival', true);
    }
  };
  window.renderFrame = (t = 0) => stepFrame(0.016, t);

  loadPlanIntoScene(plan, false);
  setProg(100);
  document.getElementById('loading-overlay').classList.add('done');
  window.__ready = true;

  let lastTs = performance.now();
  const tStart = lastTs;
  const loop = (ts) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
    if (!manualMode && uploadModal.hidden) stepFrame(dt, (ts - tStart) / 1000);
  };
  requestAnimationFrame(loop);
}

init();
