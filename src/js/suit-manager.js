// Spider-Man PS4 Suit Presets, PBR Materials & 32-Point GPU Cloth Skinning Shaders

import * as THREE from 'three';
import { CLOTH_CONTROL_IDS, CLOTH_CONTROL_POINTS } from './pose-solver.js';

const GLB_TO_METERS = 0.206;
const GLB_OFFSET_Y = -0.226;
const GLB_OFFSET_Z = -0.046;
const METERS_TO_GLB = 1.0 / GLB_TO_METERS;

// Canonical eye centers in meters (from EYES/S_OUT geometry transformed by GLB_TO_METERS)
const CANON_EYE_LEFT = new THREE.Vector3(-0.0494, 0.0260, 0.0537);
const CANON_EYE_RIGHT = new THREE.Vector3(0.0494, 0.0260, 0.0537);

// Jaw/mouth control indices inside CLOTH_CONTROL_IDS (indices 4, 5 and 20..27)
const JAW_CTRL_INDICES = new Set([4, 5, 20, 21, 22, 23, 24, 25, 26, 27]);

export const SUIT_PRESETS = {
  classic: {
    id: 'classic',
    name: 'Classic',
    subtitle: 'PS4 Advanced Spandex',
    swatchColor: '#d91e2a',
    swatchAccent: '#1d4ed8',
    useColorMap: true,
    suitColor: 0xffffff,
    suitRoughness: 0.86,
    suitMetalness: 0.0,
    sheenColor: 0xff8080,
    sheenIntensity: 0.65,
    webColor: 0x16171d,
    webRoughness: 0.45,
    webMetalness: 0.10,
    webEmissive: 0x000000,
    webEmissiveIntensity: 0.0,
    shutterColor: 0x121318,
    shutterRoughness: 0.36,
    shutterMetalness: 0.24,
    lensColor: 0xffffff,
    lensRoughness: 0.16,
    lensMetalness: 0.12,
    lensEmissive: 0x000000,
    lensEmissiveIntensity: 0.0
  },
  miles: {
    id: 'miles',
    name: 'Miles',
    subtitle: 'Brooklyn Stealth Weave',
    swatchColor: '#181920',
    swatchAccent: '#e11d48',
    useColorMap: false,
    suitColor: 0x22242d,
    suitRoughness: 0.90,
    suitMetalness: 0.02,
    sheenColor: 0x55202e,
    sheenIntensity: 0.55,
    webColor: 0xd9142c,
    webRoughness: 0.32,
    webMetalness: 0.28,
    webEmissive: 0x7a0818,
    webEmissiveIntensity: 0.50,
    shutterColor: 0x101116,
    shutterRoughness: 0.34,
    shutterMetalness: 0.25,
    lensColor: 0xff4055,
    lensRoughness: 0.18,
    lensMetalness: 0.15,
    lensEmissive: 0x4d0610,
    lensEmissiveIntensity: 0.42
  },
  iron_spider: {
    id: 'iron_spider',
    name: 'Iron Spider',
    subtitle: 'Nano-Armor Crimson & Gold',
    swatchColor: '#9e0b14',
    swatchAccent: '#eab308',
    useColorMap: true,
    suitColor: 0xaa1116,
    suitRoughness: 0.42,
    suitMetalness: 0.36,
    sheenColor: 0xff9d47,
    sheenIntensity: 0.38,
    webColor: 0xf0c238,
    webRoughness: 0.22,
    webMetalness: 0.80,
    webEmissive: 0x3b2a00,
    webEmissiveIntensity: 0.22,
    shutterColor: 0x1e1912,
    shutterRoughness: 0.28,
    shutterMetalness: 0.55,
    lensColor: 0x8ef2ff,
    lensRoughness: 0.10,
    lensMetalness: 0.25,
    lensEmissive: 0x008cb8,
    lensEmissiveIntensity: 0.55
  },
  symbiote: {
    id: 'symbiote',
    name: 'Symbiote',
    subtitle: 'Organic Obsidian Suit',
    swatchColor: '#111218',
    swatchAccent: '#f8fafc',
    useColorMap: false,
    suitColor: 0x16171f,
    suitRoughness: 0.58,
    suitMetalness: 0.10,
    sheenColor: 0x454d63,
    sheenIntensity: 0.72,
    webColor: 0x262936,
    webRoughness: 0.22,
    webMetalness: 0.36,
    webEmissive: 0x000000,
    webEmissiveIntensity: 0.0,
    shutterColor: 0x0c0d12,
    shutterRoughness: 0.26,
    shutterMetalness: 0.20,
    lensColor: 0xffffff,
    lensRoughness: 0.12,
    lensMetalness: 0.10,
    lensEmissive: 0x101218,
    lensEmissiveIntensity: 0.10
  },
  cyber_2099: {
    id: 'cyber_2099',
    name: '2099',
    subtitle: 'Miguel Nano-Mesh',
    swatchColor: '#12386e',
    swatchAccent: '#06b6d4',
    useColorMap: false,
    suitColor: 0x18427a,
    suitRoughness: 0.74,
    suitMetalness: 0.16,
    sheenColor: 0x38bdf8,
    sheenIntensity: 0.65,
    webColor: 0x00d8f0,
    webRoughness: 0.22,
    webMetalness: 0.55,
    webEmissive: 0x0088aa,
    webEmissiveIntensity: 0.65,
    shutterColor: 0x0e1424,
    shutterRoughness: 0.30,
    shutterMetalness: 0.38,
    lensColor: 0x52f2ff,
    lensRoughness: 0.08,
    lensMetalness: 0.20,
    lensEmissive: 0x00a8cc,
    lensEmissiveIntensity: 0.65
  }
};

function createSpandexBumpTexture() {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const wx = Math.sin((x / 3.0) * Math.PI);
      const wy = Math.sin((y / 3.0) * Math.PI);
      const micro = ((x + y) % 4 < 2) ? 1.0 : 0.75;
      const val = Math.floor(128 + 48 * (wx * wy) * micro);
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  return texture;
}

function createLuminanceMap(sourceTexture) {
  if (!sourceTexture || !sourceTexture.image || typeof document === 'undefined') return null;
  const img = sourceTexture.image;
  const w = img.width || 1024;
  const h = img.height || 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.min(255, Math.round(d[i] * 1.15 + d[i + 1] * 0.25 + d[i + 2] * 0.10));
    d[i] = lum;
    d[i + 1] = lum;
    d[i + 2] = lum;
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = sourceTexture.flipY;
  tex.wrapS = sourceTexture.wrapS;
  tex.wrapT = sourceTexture.wrapT;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Finds the 4 nearest control landmarks and normalized Gaussian RBF weights for a point in meters.
 */
function computeRbf4Weights(px, py, pz) {
  const bestIdx = [0, 0, 0, 0];
  const bestD2 = [Infinity, Infinity, Infinity, Infinity];

  for (let c = 0; c < CLOTH_CONTROL_POINTS.length; c++) {
    const cp = CLOTH_CONTROL_POINTS[c];
    const dx = px - cp.x;
    const dy = py - cp.y;
    const dz = pz - cp.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestD2[3]) {
      let pos = 3;
      while (pos > 0 && d2 < bestD2[pos - 1]) {
        bestD2[pos] = bestD2[pos - 1];
        bestIdx[pos] = bestIdx[pos - 1];
        pos--;
      }
      bestD2[pos] = d2;
      bestIdx[pos] = c;
    }
  }

  const sigma2 = 0.032 * 0.032;
  const w = [0, 0, 0, 0];
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    w[k] = Math.exp(-bestD2[k] / sigma2) + 1e-5;
    sum += w[k];
  }
  for (let k = 0; k < 4; k++) w[k] /= sum;
  return { idx: bestIdx, w };
}

export class SuitManager {
  constructor() {
    this.currentSuitId = 'classic';
    this.meshes = new Map();
    this.fabricBumpTexture = null;
    this.originalHeadMap = null;
    this.grayscaleHeadMap = null;

    // Shared GPU shader uniforms updated smoothly at 60-120 FPS
    this.uniforms = {
      uJawOpen: { value: 0.0 },
      uAspectFit: { value: new THREE.Vector2(1.0, 1.0) },
      uConform: { value: 0.90 },
      uSquintLeft: { value: 0.0 },
      uSquintRight: { value: 0.0 },
      uBrowRaise: { value: 0.0 },
      uCtrlDelta: { value: CLOTH_CONTROL_IDS.map(() => new THREE.Vector3()) }
    };
  }

  registerModel(model) {
    this.meshes.clear();
    if (!this.fabricBumpTexture) {
      this.fabricBumpTexture = createSpandexBumpTexture();
    }

    model.traverse((child) => {
      if (!child.isMesh) return;
      const name = child.name.toUpperCase();

      child.material = child.material.clone();
      this.meshes.set(name, child);

      const isEyeAssembly = name === 'S_OUT' || name === 'S_INNER' || name === 'EYES';
      this.prepareClothSkinning(child.geometry, isEyeAssembly);

      if (name === 'HEAD') {
        this.originalHeadMap = child.material.map;
        this.grayscaleHeadMap = createLuminanceMap(this.originalHeadMap);
        child.material = this.upgradeHeadMaterial(child.material);
      } else if (name === 'WEBS') {
        this.attachClothMorphShader(child.material, 'WEBS', false);
      } else if (name === 'S_INNER') {
        this.prepareShutterAttribute(child.geometry);
        this.attachClothMorphShader(child.material, 'S_INNER', true);
      } else if (name === 'S_OUT' || name === 'EYES') {
        this.attachClothMorphShader(child.material, name, false);
      }
    });

    this.applySuit(this.currentSuitId);
  }

  upgradeHeadMaterial(origMat) {
    const mat = new THREE.MeshPhysicalMaterial({
      map: origMat.map,
      bumpMap: this.fabricBumpTexture,
      bumpScale: 0.008,
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xff8080),
      sheenRoughness: 0.65,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: true
    });
    this.attachClothMorphShader(mat, 'HEAD', false);
    return mat;
  }

  /**
   * Precomputes 4-nearest landmark RBF skinning attributes (aCtrlIdx, aCtrlWt) on GLB geometry.
   * Eye assemblies translate rigidly per socket; HEAD/WEBS smoothly couple at the eye rim to stay sealed.
   */
  prepareClothSkinning(geometry, isEyeAssembly = false) {
    const pos = geometry.attributes.position;
    if (!pos) return;
    const count = pos.count;

    const ctrlIdx = new Float32Array(count * 4);
    const ctrlWt = new Float32Array(count * 4);

    const eyeL = computeRbf4Weights(CANON_EYE_LEFT.x, CANON_EYE_LEFT.y, CANON_EYE_LEFT.z);
    const eyeR = computeRbf4Weights(CANON_EYE_RIGHT.x, CANON_EYE_RIGHT.y, CANON_EYE_RIGHT.z);

    for (let i = 0; i < count; i++) {
      const gx = pos.getX(i);
      const gy = pos.getY(i);
      const gz = pos.getZ(i);

      if (isEyeAssembly) {
        const ref = gx < 0 ? eyeL : eyeR;
        for (let k = 0; k < 4; k++) {
          ctrlIdx[i * 4 + k] = ref.idx[k];
          ctrlWt[i * 4 + k] = ref.w[k];
        }
        continue;
      }

      const mx = gx * GLB_TO_METERS;
      const my = gy * GLB_TO_METERS + GLB_OFFSET_Y;
      const mz = gz * GLB_TO_METERS + GLB_OFFSET_Z;

      // Couple orbital rim vertices on HEAD/WEBS cleanly to the corresponding eye socket center
      const eyeC = mx < 0 ? CANON_EYE_LEFT : CANON_EYE_RIGHT;
      let lx = mx;
      let ly = my;
      let lz = mz;
      if (mz > 0.015) {
        const normEyeR = Math.hypot((mx - eyeC.x) / 0.040, (my - eyeC.y) / 0.044);
        const eyeBlend = 1.0 - THREE.MathUtils.smoothstep(normEyeR, 0.72, 1.18);
        if (eyeBlend > 0) {
          lx = THREE.MathUtils.lerp(mx, eyeC.x, eyeBlend);
          ly = THREE.MathUtils.lerp(my, eyeC.y, eyeBlend);
          lz = THREE.MathUtils.lerp(mz, eyeC.z, eyeBlend);
        }
      }

      const rbf = computeRbf4Weights(lx, ly, lz);

      // Smooth cranial & neck collar falloff so back skull and collar keep full 3D volume
      const fZ = THREE.MathUtils.smoothstep(mz, -0.042, 0.015);
      const fBot = THREE.MathUtils.smoothstep(my, -0.115, -0.078);
      const fTop = 1.0 - THREE.MathUtils.smoothstep(my, 0.085, 0.125);
      const falloff = fZ * fBot * fTop;

      for (let k = 0; k < 4; k++) {
        ctrlIdx[i * 4 + k] = rbf.idx[k];
        ctrlWt[i * 4 + k] = rbf.w[k] * falloff;
      }
    }

    geometry.setAttribute('aCtrlIdx', new THREE.BufferAttribute(ctrlIdx, 4));
    geometry.setAttribute('aCtrlWt', new THREE.BufferAttribute(ctrlWt, 4));
  }

  /**
   * Computes curved eye-centerline closure targets and lip weights for S_INNER.
   */
  prepareShutterAttribute(geometry) {
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    if (!pos || !uv) return;

    const count = pos.count;
    const numBins = 40;
    const minAx = 0.04;
    const maxAx = 0.41;
    const binMinY = new Float32Array(numBins).fill(Infinity);
    const binMaxY = new Float32Array(numBins).fill(-Infinity);
    const binMaxZ = new Float32Array(numBins).fill(-Infinity);

    for (let i = 0; i < count; i++) {
      if (uv.getY(i) < 0.70) continue;
      const ax = Math.abs(pos.getX(i));
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const b = Math.min(numBins - 1, Math.max(0, Math.floor(((ax - minAx) / (maxAx - minAx)) * numBins)));
      if (y < binMinY[b]) binMinY[b] = y;
      if (y > binMaxY[b]) binMaxY[b] = y;
      if (z > binMaxZ[b]) binMaxZ[b] = z;
    }

    const smoothArr = (arr, fallback) => {
      const out = new Float32Array(numBins);
      for (let b = 0; b < numBins; b++) {
        let sum = 0;
        let cnt = 0;
        for (let k = -2; k <= 2; k++) {
          const nb = b + k;
          if (nb >= 0 && nb < numBins && Number.isFinite(arr[nb]) && Math.abs(arr[nb]) < 1e6) {
            sum += arr[nb];
            cnt++;
          }
        }
        out[b] = cnt > 0 ? sum / cnt : fallback;
      }
      return out;
    };
    const sMinY = smoothArr(binMinY, 1.15);
    const sMaxY = smoothArr(binMaxY, 1.30);
    const sMaxZ = smoothArr(binMaxZ, 0.50);

    const shutterTarget = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const ax = Math.abs(pos.getX(i));
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const v = uv.getY(i);

      const fBin = THREE.MathUtils.clamp(((ax - minAx) / (maxAx - minAx)) * (numBins - 1), 0, numBins - 1);
      const b0 = Math.floor(fBin);
      const b1 = Math.min(numBins - 1, b0 + 1);
      const frac = fBin - b0;

      const minY = THREE.MathUtils.lerp(sMinY[b0], sMinY[b1], frac);
      const maxY = THREE.MathUtils.lerp(sMaxY[b0], sMaxY[b1], frac);
      const maxZ = THREE.MathUtils.lerp(sMaxZ[b0], sMaxZ[b1], frac);

      const hasSpan = maxY > minY;
      const targetY = hasSpan ? (minY * 0.58 + maxY * 0.42) : y;
      const targetZ = hasSpan ? Math.max(z, maxZ) + 0.022 : z;

      const lipW = THREE.MathUtils.smoothstep(v, 0.04, 0.92);
      const cornerIn = THREE.MathUtils.smoothstep(ax, 0.055, 0.11);
      const cornerOut = 1.0 - THREE.MathUtils.smoothstep(ax, 0.30, 0.375);
      const weight = lipW * cornerIn * cornerOut;

      shutterTarget[i * 3 + 0] = targetY;
      shutterTarget[i * 3 + 1] = targetZ;
      shutterTarget[i * 3 + 2] = weight;
    }

    geometry.setAttribute('aShutterData', new THREE.BufferAttribute(shutterTarget, 3));
  }

  /**
   * Attaches unified GPU vertex-shader morphing (aspect fit, 32-point RBF cloth conforming,
   * fallback jaw flex when conform is dialed down, and optional S_INNER shutter squint).
   */
  attachClothMorphShader(material, meshTag, hasShutter = false) {
    const uniforms = this.uniforms;
    const isClothMesh = meshTag === 'HEAD' || meshTag === 'WEBS';

    material.customProgramCacheKey = () => `spidey_cloth_v3_${meshTag}`;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uJawOpen = uniforms.uJawOpen;
      shader.uniforms.uAspectFit = uniforms.uAspectFit;
      shader.uniforms.uConform = uniforms.uConform;
      shader.uniforms.uCtrlDelta = uniforms.uCtrlDelta;
      if (hasShutter) {
        shader.uniforms.uSquintLeft = uniforms.uSquintLeft;
        shader.uniforms.uSquintRight = uniforms.uSquintRight;
        shader.uniforms.uBrowRaise = uniforms.uBrowRaise;
      }

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 aCtrlIdx;
          attribute vec4 aCtrlWt;
          ${hasShutter ? 'attribute vec3 aShutterData;' : ''}
          uniform float uJawOpen;
          uniform vec2 uAspectFit;
          uniform float uConform;
          uniform vec3 uCtrlDelta[32];
          ${hasShutter ? `
          uniform float uSquintLeft;
          uniform float uSquintRight;
          uniform float uBrowRaise;
          ` : ''}`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          ${hasShutter ? `
          float shSide = step(0.0, transformed.x);
          float shSquint = clamp(mix(uSquintLeft, uSquintRight, shSide) - uBrowRaise * 0.12, -0.08, 0.92);
          float shW = aShutterData.z;
          transformed.y = mix(transformed.y, aShutterData.x, shSquint * shW * 0.88);
          float shZBlend = smoothstep(0.0, 0.4, max(0.0, shSquint)) * shW;
          transformed.z = mix(transformed.z, aShutterData.y, shZBlend);
          transformed.x += sign(transformed.x) * 0.008 * shZBlend;
          ` : ''}

          float headMask = ${isClothMesh ? 'smoothstep(0.34, 0.58, transformed.y)' : '1.0'};
          transformed.x *= mix(1.0, uAspectFit.x, headMask);
          transformed.y = 1.15 + (transformed.y - 1.15) * mix(1.0, uAspectFit.y, headMask);

          vec3 clothDisp =
            uCtrlDelta[int(aCtrlIdx.x)] * aCtrlWt.x +
            uCtrlDelta[int(aCtrlIdx.y)] * aCtrlWt.y +
            uCtrlDelta[int(aCtrlIdx.z)] * aCtrlWt.z +
            uCtrlDelta[int(aCtrlIdx.w)] * aCtrlWt.w;
          transformed += clothDisp * (uConform * ${METERS_TO_GLB.toFixed(6)});

          ${isClothMesh ? `
          // Blend fallback jaw drop smoothly when Cloth Conform is below 1.0
          float jawFallback = max(0.0, 1.0 - uConform * 0.90);
          if (jawFallback > 0.001 && uJawOpen > 0.001) {
            float jawUpper = 1.0 - smoothstep(0.64, 0.98, transformed.y);
            float jawLower = smoothstep(0.35, 0.56, transformed.y);
            float jawFront = smoothstep(-0.15, 0.28, transformed.z);
            float jawW = jawUpper * jawLower * jawFront * jawFallback;
            transformed.y -= uJawOpen * 0.085 * jawW;
            transformed.z -= uJawOpen * 0.022 * jawW;
          }
          ` : ''}`
        );
    };
  }

  updateMorphs({
    jawOpen = 0,
    jawFlex = true,
    aspectX = 1,
    aspectY = 1,
    clothConform = 0.90,
    ctrlDeltas = null,
    squintLeft = 0,
    squintRight = 0,
    browRaise = 0
  }) {
    this.uniforms.uJawOpen.value = jawFlex ? jawOpen : 0.0;
    this.uniforms.uAspectFit.value.set(aspectX, aspectY);
    this.uniforms.uConform.value = clothConform;
    this.uniforms.uSquintLeft.value = squintLeft;
    this.uniforms.uSquintRight.value = squintRight;
    this.uniforms.uBrowRaise.value = browRaise;

    if (ctrlDeltas) {
      const targetArr = this.uniforms.uCtrlDelta.value;
      for (let i = 0; i < targetArr.length; i++) {
        if (!jawFlex && JAW_CTRL_INDICES.has(i)) {
          targetArr[i].set(0, 0, 0);
        } else {
          targetArr[i].copy(ctrlDeltas[i]);
        }
      }
    }
  }

  applySuit(suitId) {
    const preset = SUIT_PRESETS[suitId] || SUIT_PRESETS.classic;
    this.currentSuitId = preset.id;

    const head = this.meshes.get('HEAD');
    if (head && head.material) {
      const m = head.material;
      m.map = preset.useColorMap ? this.originalHeadMap : (this.grayscaleHeadMap || this.originalHeadMap);
      m.color.setHex(preset.suitColor);
      m.roughness = preset.suitRoughness;
      m.metalness = preset.suitMetalness;
      if ('sheen' in m) {
        m.sheen = preset.sheenIntensity;
        m.sheenColor.setHex(preset.sheenColor);
      }
      m.needsUpdate = true;
    }

    const webs = this.meshes.get('WEBS');
    if (webs && webs.material) {
      const m = webs.material;
      m.map = null;
      m.color.setHex(preset.webColor);
      m.roughness = preset.webRoughness;
      m.metalness = preset.webMetalness;
      m.emissive.setHex(preset.webEmissive);
      m.emissiveIntensity = preset.webEmissiveIntensity;
      m.needsUpdate = true;
    }

    for (const shutterName of ['S_OUT', 'S_INNER']) {
      const sMesh = this.meshes.get(shutterName);
      if (sMesh && sMesh.material) {
        const m = sMesh.material;
        m.map = null;
        m.color.setHex(preset.shutterColor);
        m.roughness = preset.shutterRoughness;
        m.metalness = preset.shutterMetalness;
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
        m.needsUpdate = true;
      }
    }

    const eyes = this.meshes.get('EYES');
    if (eyes && eyes.material) {
      const m = eyes.material;
      m.color.setHex(preset.lensColor);
      m.roughness = preset.lensRoughness;
      m.metalness = preset.lensMetalness;
      m.emissive.setHex(preset.lensEmissive);
      m.emissiveIntensity = preset.lensEmissiveIntensity;
      m.needsUpdate = true;
    }

    return preset;
  }

  getCurrentPreset() {
    return SUIT_PRESETS[this.currentSuitId] || SUIT_PRESETS.classic;
  }
}
