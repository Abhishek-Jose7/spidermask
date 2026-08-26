// Spider-Man Suit Variants with Procedural Fabric Micro-Weave & Velvet Sheen

import * as THREE from 'three';

// Generate procedural micro-woven spandex fabric normal/bump texture
function createProceduralFabricTexture() {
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
      // Woven spandex cross-weave pattern with micro-dots
      const wx = Math.sin((x / 3.0) * Math.PI);
      const wy = Math.sin((y / 3.0) * Math.PI);
      const dot = (x % 6 < 3 && y % 6 < 3) ? 1.0 : 0.7;
      const val = Math.floor(128 + 55 * (wx * wy) * dot);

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

export const SUIT_PRESETS = {
  classic: {
    id: 'classic',
    name: 'PS4 Classic Spandex',
    desc: 'Authentic flexible red & blue woven cloth fabric with rubberized webs',
    colorHex: '#e62429',
    accentHex: '#0055ff',
    lensColor: 0xffffff,
    lensRoughness: 0.15,
    lensMetalness: 0.2,
    suitRoughness: 0.92,
    suitMetalness: 0.0,
    sheenColor: 0xff6666,
    sheenIntensity: 1.0,
    webColor: 0x222228,
    webRoughness: 0.45,
    webMetalness: 0.1,
    suitTint: null,
    badge: 'CLASSIC'
  },
  miles: {
    id: 'miles',
    name: 'Miles Morales Stealth',
    desc: 'Matte carbon fabric with crimson bio-electric webbing',
    colorHex: '#14151b',
    accentHex: '#ff0033',
    lensColor: 0xff2244,
    lensRoughness: 0.18,
    lensMetalness: 0.3,
    suitRoughness: 0.94,
    suitMetalness: 0.0,
    sheenColor: 0x441122,
    sheenIntensity: 0.8,
    webColor: 0xff0033,
    webRoughness: 0.3,
    webMetalness: 0.4,
    webEmissive: 0xaa0022,
    webEmissiveIntensity: 0.6,
    suitTint: 0x14151c,
    badge: 'SHADOW'
  },
  iron_spider: {
    id: 'iron_spider',
    name: 'Iron Spider Nano-Cloth',
    desc: 'High-tech nano-weave crimson with gold trim and cyan optics',
    colorHex: '#990c09',
    accentHex: '#ffd700',
    lensColor: 0x00e5ff,
    lensRoughness: 0.1,
    lensMetalness: 0.5,
    suitRoughness: 0.65,
    suitMetalness: 0.25,
    sheenColor: 0xffaa00,
    sheenIntensity: 0.5,
    webColor: 0xffd700,
    webRoughness: 0.25,
    webMetalness: 0.7,
    webEmissive: 0x664400,
    webEmissiveIntensity: 0.3,
    suitTint: 0x880806,
    badge: 'NANO-WEAVE'
  },
  symbiote: {
    id: 'symbiote',
    name: 'Symbiote Organic Suit',
    desc: 'Liquid organic matte-satin fabric with predatory white lenses',
    colorHex: '#0d0d14',
    accentHex: '#800080',
    lensColor: 0xffffff,
    lensRoughness: 0.1,
    lensMetalness: 0.2,
    suitRoughness: 0.80,
    suitMetalness: 0.05,
    sheenColor: 0x332244,
    sheenIntensity: 0.9,
    webColor: 0x1a1a24,
    webRoughness: 0.5,
    webMetalness: 0.1,
    suitTint: 0x0c0d15,
    badge: 'SYMBIOTE'
  },
  cyber_hologram: {
    id: 'cyber_hologram',
    name: '2099 Cyber Weave',
    desc: 'Futuristic cyan cloth mesh with glowing cyber optic sensors',
    colorHex: '#00d0e8',
    accentHex: '#ff00aa',
    lensColor: 0x00ffff,
    lensRoughness: 0.05,
    lensMetalness: 0.4,
    suitRoughness: 0.82,
    suitMetalness: 0.1,
    sheenColor: 0x00ffff,
    sheenIntensity: 0.8,
    webColor: 0x00ffff,
    webRoughness: 0.2,
    webMetalness: 0.6,
    webEmissive: 0x00b4cc,
    webEmissiveIntensity: 0.8,
    suitTint: 0x002b4d,
    badge: '2099 WEAVE'
  }
};

export class SuitManager {
  constructor() {
    this.currentSuitId = 'classic';
    this.materialsMap = new Map();
    this.originalMaterials = new Map();
    this.fabricBumpTexture = null;
  }

  registerModel(model) {
    if (!this.fabricBumpTexture && typeof document !== 'undefined') {
      this.fabricBumpTexture = createProceduralFabricTexture();
    }

    this.materialsMap.clear();
    this.originalMaterials.clear();

    model.traverse((child) => {
      if (child.isMesh && child.material) {
        this.originalMaterials.set(child.uuid, {
          material: child.material,
          color: child.material.color ? child.material.color.clone() : new THREE.Color(0xffffff),
          map: child.material.map
        });
        this.materialsMap.set(child.uuid, child);
      }
    });

    this.applySuit(this.currentSuitId);
  }

  applySuit(suitId) {
    const preset = SUIT_PRESETS[suitId] || SUIT_PRESETS.classic;
    this.currentSuitId = suitId;

    this.materialsMap.forEach((mesh, uuid) => {
      const orig = this.originalMaterials.get(uuid);
      if (!orig || !mesh.material) return;

      const mat = mesh.material;
      const meshName = mesh.name.toUpperCase();
      const matName = (mat.name || '').toUpperCase();

      // 1. EYES & LENSES
      if (meshName.includes('EYE') || matName.includes('EYE') || matName.includes('LENS')) {
        mat.color.setHex(preset.lensColor);
        mat.roughness = preset.lensRoughness;
        mat.metalness = preset.lensMetalness;
        if (preset.webEmissive && preset.id === 'miles') {
          mat.emissive = new THREE.Color(0x330008);
          mat.emissiveIntensity = 0.3;
        } else if (preset.id === 'cyber_hologram') {
          mat.emissive = new THREE.Color(0x00e5ff);
          mat.emissiveIntensity = 0.6;
        } else {
          mat.emissive = new THREE.Color(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
      // 2. RAISED WEBS
      else if (meshName.includes('WEB') || matName.includes('WEB')) {
        mat.color.setHex(preset.webColor);
        mat.roughness = preset.webRoughness || 0.45;
        mat.metalness = preset.webMetalness || 0.1;
        if (preset.webEmissive) {
          mat.emissive = new THREE.Color(preset.webEmissive);
          mat.emissiveIntensity = preset.webEmissiveIntensity || 0.4;
        } else {
          mat.emissive = new THREE.Color(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
      // 3. SUIT CLOTH FABRIC (MAT1_D & HEAD)
      else {
        if (preset.suitTint) {
          mat.color.setHex(preset.suitTint);
        } else {
          mat.color.copy(orig.color);
        }
        // Soft woven cloth properties: high roughness, 0 metalness, fabric bump map
        mat.roughness = preset.suitRoughness;
        mat.metalness = preset.suitMetalness;
        if (this.fabricBumpTexture) {
          mat.bumpMap = this.fabricBumpTexture;
          mat.bumpScale = 0.035;
        }
        mat.emissive = new THREE.Color(0x000000);
        mat.emissiveIntensity = 0;
      }

      mat.side = THREE.DoubleSide;
      mat.needsUpdate = true;
    });

    return preset;
  }

  getCurrentPreset() {
    return SUIT_PRESETS[this.currentSuitId] || SUIT_PRESETS.classic;
  }
}
