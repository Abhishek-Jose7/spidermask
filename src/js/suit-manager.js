// Spider-Man PS4 Suit Presets, PBR Fabric Materials & GPU Shader Morphs

import * as THREE from 'three';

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

/**
 * Generates a neutral grayscale fabric-weave + shading map from the original red mask texture
 * so dark/blue suits keep full fabric micro-detail instead of multiplying with red.
 */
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
    // Boost red channel contribution so fabric pattern stays high-contrast in grayscale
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
      uSquintLeft: { value: 0.0 },
      uSquintRight: { value: 0.0 },
      uBrowRaise: { value: 0.0 }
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

      // Clone material per mesh so WEBS, S_OUT, S_INNER never collide on shared GLB materials
      child.material = child.material.clone();
      this.meshes.set(name, child);

      if (name === 'HEAD') {
        this.originalHeadMap = child.material.map;
        this.grayscaleHeadMap = createLuminanceMap(this.originalHeadMap);
        child.material = this.upgradeHeadMaterial(child.material);
      } else if (name === 'WEBS') {
        this.attachClothMorphShader(child.material);
      } else if (name === 'S_INNER') {
        this.prepareShutterAttribute(child.geometry);
        this.attachShutterShader(child.material);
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
    this.attachClothMorphShader(mat);
    return mat;
  }

  /**
   * Adds anatomical aspect-fit and natural jaw/chin cloth flex on the GPU.
   */
  attachClothMorphShader(material) {
    const uniforms = this.uniforms;
    material.customProgramCacheKey = () => 'spidey_cloth_morph_v1';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uJawOpen = uniforms.uJawOpen;
      shader.uniforms.uAspectFit = uniforms.uAspectFit;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uJawOpen;
          uniform vec2 uAspectFit;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float headMask = smoothstep(0.34, 0.58, transformed.y);
          transformed.x *= mix(1.0, uAspectFit.x, headMask);
          transformed.y = 1.15 + (transformed.y - 1.15) * mix(1.0, uAspectFit.y, headMask);

          float jawUpper = 1.0 - smoothstep(0.64, 0.98, transformed.y);
          float jawLower = smoothstep(0.35, 0.56, transformed.y);
          float jawFront = smoothstep(-0.15, 0.28, transformed.z);
          float jawWeight = jawUpper * jawLower * jawFront;
          transformed.y -= uJawOpen * 0.095 * jawWeight;
          transformed.z -= uJawOpen * 0.025 * jawWeight;`
        );
    };
  }

  /**
   * Computes curved eye-centerline closure targets and lip weights for S_INNER so mechanical
   * shutter blades glide smoothly across the lens without corner overshoot or gaps.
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

    // Smooth bin values across neighboring slices to eliminate bin-step discontinuities
    const smoothArr = (arr, fallback) => {
      const out = new Float32Array(numBins);
      for (let b = 0; b < numBins; b++) {
        let sum = 0, cnt = 0;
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

    const shutterTarget = new Float32Array(count * 3); // (targetY, targetZ, weight)

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const ax = Math.abs(x);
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
   * Animates left & right PS4 mechanical eye shutters independently along the curved lens dome.
   */
  attachShutterShader(material) {
    const uniforms = this.uniforms;
    material.customProgramCacheKey = () => 'spidey_shutter_morph_v3';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSquintLeft = uniforms.uSquintLeft;
      shader.uniforms.uSquintRight = uniforms.uSquintRight;
      shader.uniforms.uBrowRaise = uniforms.uBrowRaise;
      shader.uniforms.uAspectFit = uniforms.uAspectFit;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec3 aShutterData;
          uniform float uSquintLeft;
          uniform float uSquintRight;
          uniform float uBrowRaise;
          uniform vec2 uAspectFit;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float side = step(0.0, transformed.x);
          float squint = clamp(mix(uSquintLeft, uSquintRight, side) - uBrowRaise * 0.12, -0.08, 0.92);
          float targetY = aShutterData.x;
          float targetZ = aShutterData.y;
          float w = aShutterData.z;

          float amt = squint * w * 0.88;
          transformed.y = mix(transformed.y, targetY, amt);
          // Push shutter blade smoothly over the curved lens dome to prevent Z-fighting
          float zBlend = smoothstep(0.0, 0.4, max(0.0, squint)) * w;
          transformed.z = mix(transformed.z, targetZ, zBlend);
          transformed.x += sign(transformed.x) * 0.008 * zBlend;

          transformed.x *= uAspectFit.x;
          transformed.y = 1.15 + (transformed.y - 1.15) * uAspectFit.y;`
        );
    };
  }

  updateMorphs({ jawOpen = 0, aspectX = 1, aspectY = 1, squintLeft = 0, squintRight = 0, browRaise = 0 }) {
    this.uniforms.uJawOpen.value = jawOpen;
    this.uniforms.uAspectFit.value.set(aspectX, aspectY);
    this.uniforms.uSquintLeft.value = squintLeft;
    this.uniforms.uSquintRight.value = squintRight;
    this.uniforms.uBrowRaise.value = browRaise;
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
