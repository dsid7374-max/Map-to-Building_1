import * as THREE from 'three';

export function createSkyDome() {
  const geo = new THREE.SphereGeometry(340, 48, 32);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.56, -0.68).normalize() },
    uZenith: { value: new THREE.Color('#2f6ab3') },
    uHorizon: { value: new THREE.Color('#dae9f6') },
    uGround: { value: new THREE.Color('#adb5b8') },
    uSunColor: { value: new THREE.Color('#fff5e0') },
    uCloudColor: { value: new THREE.Color('#ffffff') },
    uCloudOpacity: { value: 0.45 },
    uStarIntensity: { value: 0.0 },
    uRoseGlow: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      uniform float uCloudOpacity;
      uniform float uStarIntensity;
      uniform float uRoseGlow;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 lowSky = mix(uHorizon, mix(uHorizon, uZenith, 0.42), smoothstep(0.0, 0.24, max(h, 0.0)));
        vec3 col = h >= 0.0
          ? mix(lowSky, uZenith, pow(max(h, 0.0), 0.72))
          : mix(uHorizon, uGround, pow(max(-h, 0.0), 0.45));

        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 5.5) * 0.34;
        col += uSunColor * pow(sunAmt, 36.0) * 0.48;
        col += uSunColor * smoothstep(0.9985, 0.9996, sunAmt) * 2.4;

        // Warm sunset coral-peach horizon + rose-pink mid-band glow
        float hBand = exp(-abs(h - 0.03) * 7.0);
        col += mix(uHorizon, uSunColor, 0.42) * hBand * (0.24 + 0.16 * uRoseGlow);
        float roseBand = exp(-abs(h - 0.17) * 5.2) * (0.45 + 0.55 * pow(sunAmt, 1.5));
        col += vec3(0.86, 0.42, 0.52) * roseBand * uRoseGlow * 0.38;

        if (h > 0.02 && uCloudOpacity > 0.01) {
          vec2 uv = d.xz / (h + 0.14) * 1.4 + vec2(uTime * 0.006, uTime * 0.002);
          float cl = smoothstep(0.42, 0.78, fbm(uv));
          float fade = smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.84, 1.0, h));
          col = mix(col, mix(uCloudColor, uSunColor, pow(sunAmt, 2.0) * 0.55 + 0.25), cl * fade * uCloudOpacity);
        }

        if (h > 0.05 && uStarIntensity > 0.01) {
          vec2 sp = floor(d.xz / (h + 0.05) * 210.0);
          float s = hash(sp);
          if (s > 0.9942) {
            float tw = 0.65 + 0.35 * sin(uTime * 2.4 + s * 320.0);
            col += vec3(0.9, 0.95, 1.0) * tw * uStarIntensity * smoothstep(0.05, 0.22, h);
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function createWaterMaterial({ shallowColor = '#56cbd4', deepColor = '#0c526b', opacity = 0.8, scale = 1.0, isPool = true } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.56, -0.68).normalize() },
    uSunColor: { value: new THREE.Color('#fff5e0') },
    uSkyColor: { value: new THREE.Color('#a4cbe8') },
    uShallow: { value: new THREE.Color(shallowColor) },
    uDeep: { value: new THREE.Color(deepColor) },
    uNightGlow: { value: 0.0 },
    uOpacity: { value: opacity },
    uScale: { value: scale },
    uIsPool: { value: isPool ? 1.0 : 0.0 },
  };
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 1.3 * uScale + uTime * 1.2) * 0.01 + cos(wp.z * 1.7 * uScale - uTime * 1.0) * 0.008;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform float uNightGlow;
      uniform float uOpacity;
      uniform float uScale;
      uniform float uIsPool;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float wave(vec2 p) {
        return sin(p.x * 1.57 + p.y * 0.89 + uTime * 1.1) * 0.34
             + cos(p.x * -0.92 + p.y * 2.11 - uTime * 0.92) * 0.28
             + sin(p.x * 3.17 - p.y * 1.43 + uTime * 1.5) * 0.20
             + cos(p.x * 2.23 + p.y * 3.61 - uTime * 1.35) * 0.18;
      }
      void main() {
        vec2 p = vWorldPos.xz * (uIsPool > 0.5 ? uScale : uScale * 1.75);
        float e = uIsPool > 0.5 ? 0.07 : 0.14;
        float h0 = wave(p), hx = wave(p + vec2(e, 0.0)), hz = wave(p + vec2(0.0, e));
        float bs = uIsPool > 0.5 ? 1.4 : 0.58;
        vec3 n = normalize(vec3((h0 - hx) * bs, 1.0, (h0 - hz) * bs));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float dist = length(cameraPosition - vWorldPos);
        float fres = mix(0.06, 0.92, pow(1.0 - max(dot(n, V), 0.0), 4.2));
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float caustic = pow(max(0.0, wave(p * 1.7 + uTime * 0.18) * 0.5 + 0.5), 3.2);
        vec3 body = mix(uDeep, uShallow, uIsPool > 0.5 ? (0.48 + 0.35 * (1.0 - smoothstep(0.0, 0.3, edge))) : 0.25);
        body += vec3(0.28, 0.45, 0.48) * caustic * (uIsPool > 0.5 ? 0.44 : 0.05);
        if (uIsPool > 0.5 && uNightGlow > 0.01) {
          float g = exp(-length(vWorldPos.xz - vec2(-2.2, -8.2)) * 0.45) + exp(-length(vWorldPos.xz - vec2(2.2, -8.2)) * 0.45);
          body += vec3(0.20, 0.85, 0.96) * g * uNightGlow * 0.98;
        }
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(n, H), 0.0), uIsPool > 0.5 ? 180.0 : 240.0);
        vec3 col = mix(body, uSkyColor, fres * (uIsPool > 0.5 ? 0.72 : 0.80)) + uSunColor * spec * (uIsPool > 0.5 ? 1.5 : 0.95);
        if (uIsPool < 0.5) col = mix(col, uSkyColor, smoothstep(45.0, 235.0, dist) * 0.85);
        if (uIsPool > 0.5) col = mix(col, vec3(0.92, 0.97, 0.98), (1.0 - smoothstep(0.0, 0.04, edge)) * 0.36);
        gl_FragColor = vec4(col, mix(uOpacity, 0.96, fres));
      }
    `,
  });
}
