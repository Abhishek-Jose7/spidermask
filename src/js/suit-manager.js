// Spider-Man Suit Variants with High-Resolution Procedural Fabric Textures & Sheen

import * as THREE from 'three';
import { ClothTextureGenerator } from './cloth-texture-generator.js';

export const SUIT_PRESETS = {
  classic: {
    id: 'classic',
    name: 'PS4 Classic Spandex',
    desc: 'Authentic flexible red & blue woven cloth fabric with rubberized webs',
    colorHex: '#d51020',
    accentHex: '#0055ff',
    lensColor: 0xffffff,
    lensRoughness: 0.15,
    lensMetalness: 0.25,
    suitRoughness: 0.90,
    suitMetalness: 0.02,
    sheenColor: 0xff7777,
    sheenIntensity: 1.0,
    webColor: 0x1e1f26,
    webRoughness: 0.45,
    webMetalness: 0.1,
    badge: 'CLASSIC'
  },
  miles: {
    id: 'miles',
    name: 'Miles Morales Stealth',
    desc: 'Matte carbon fabric with crimson bio-electric webbing',
    colorHex: '#101116',
    accentHex: '#ff0033',
    lensColor: 0xff1e38,
    lensRoughness: 0.18,
    lensMetalness: 0.3,
    suitRoughness: 0.94,
    suitMetalness: 0.0,
    sheenColor: 0x551122,
    sheenIntensity: 0.85,
    webColor: 0xff0033,
    webRoughness: 0.3,
    webMetalness: 0.4,
    webEmissive: 0xaa0022,
    badge: 'SHADOW'
  },
  iron_spider: {
    id: 'iron_spider',
    name: 'Iron Spider Nano-Cloth',
    desc: 'High-tech nano-weave crimson with gold trim and cyan optics',
    colorHex: '#8f0907',
    accentHex: '#ffd700',
    lensColor: 0x00e5ff,
    lensRoughness: 0.1,
    lensMetalness: 0.5,
    suitRoughness: 0.65,
    suitMetalness: 0.22,
    sheenColor: 0xffaa00,
    sheenIntensity: 0.65,
    webColor: 0xffd700,
    webRoughness: 0.25,
    webMetalness: 0.7,
    webEmissive: 0x664400,
    badge: 'NANO-WEAVE'
  },
  symbiote: {
    id: 'symbiote',
    name: 'Symbiote Organic Suit',
    desc: 'Liquid organic matte-satin fabric with predatory white lenses',
    colorHex: '#08080d',
    accentHex: '#800080',
    lensColor: 0xffffff,
    lensRoughness: 0.08,
    lensMetalness: 0.15,
    suitRoughness: 0.78,
    suitMetalness: 0.06,
    sheenColor: 0x332244,
    sheenIntensity: 0.95,
    webColor: 0x181822,
    webRoughness: 0.5,
    webMetalness: 0.1,
    badge: 'SYMBIOTE'
  },
  cyber_hologram: {
    id: 'cyber_hologram',
    name: '2099 Cyber Weave',
    desc: 'Futuristic cyan cloth mesh with glowing cyber optic sensors',
    colorHex: '#00d4ea',
    accentHex: '#ff00aa',
    lensColor: 0x00ffff,
    lensRoughness: 0.05,
    lensMetalness: 0.4,
    suitRoughness: 0.80,
    suitMetalness: 0.12,
    sheenColor: 0x00ffff,
    sheenIntensity: 0.90,
    webColor: 0x00ffff,
    webRoughness: 0.2,
    webMetalness: 0.6,
    webEmissive: 0x00b4cc,
    badge: '2099 WEAVE'
  }
};

export class SuitManager {
  constructor() {
    this.currentSuitId = 'classic';
    this.textureGen = new ClothTextureGenerator();
  }

  applySuit(suitId, clothMaterial, eyeLensMesh) {
    const preset = SUIT_PRESETS[suitId] || SUIT_PRESETS.classic;
    this.currentSuitId = suitId;

    // 1. Update Cloth Face Mesh Material
    if (clothMaterial) {
      const diffuseTex = this.textureGen.getClothTexture(preset);
      const bumpTex = this.textureGen.getBumpTexture();

      clothMaterial.map = diffuseTex;
      clothMaterial.bumpMap = bumpTex;
      clothMaterial.bumpScale = 0.040;

      clothMaterial.roughness = preset.suitRoughness;
      clothMaterial.metalness = preset.suitMetalness;

      if ('sheen' in clothMaterial) {
        clothMaterial.sheen = preset.sheenIntensity;
        clothMaterial.sheenColor = new THREE.Color(preset.sheenColor);
        clothMaterial.sheenRoughness = 0.5;
      }

      clothMaterial.side = THREE.DoubleSide;
      clothMaterial.needsUpdate = true;
    }

    // 2. Update 3D Eye Lenses
    if (eyeLensMesh) {
      eyeLensMesh.applySuit(preset);
    }

    return preset;
  }

  getCurrentPreset() {
    return SUIT_PRESETS[this.currentSuitId] || SUIT_PRESETS.classic;
  }
}
