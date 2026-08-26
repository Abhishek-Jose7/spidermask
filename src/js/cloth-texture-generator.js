// High-Resolution Procedural Spider-Man Fabric & Webbing Texture Generator
// Creates realistic woven spandex textures, radial spider-webs, and physical bump maps

import * as THREE from 'three';

export class ClothTextureGenerator {
  constructor() {
    this.textureCache = new Map();
    this.bumpTexture = null;
  }

  /**
   * Generates or retrieves a cached high-res diffuse cloth texture for a given suit preset.
   */
  getClothTexture(preset) {
    if (this.textureCache.has(preset.id)) {
      return this.textureCache.get(preset.id);
    }

    const canvas = this.renderClothCanvas(preset);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;

    this.textureCache.set(preset.id, texture);
    return texture;
  }

  /**
   * Generates or retrieves the universal woven spandex bump/normal texture.
   */
  getBumpTexture() {
    if (this.bumpTexture) return this.bumpTexture;

    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 1. Base Neutral Gray
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // 2. Micro-Knit Spandex Thread Weave
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;

        // Diamond-honeycomb spandex weave formula
        const wx = Math.sin((x / 2.5) * Math.PI);
        const wy = Math.sin((y / 2.5) * Math.PI);
        const diag1 = Math.sin(((x + y) / 3.0) * Math.PI);
        const diag2 = Math.sin(((x - y) / 3.0) * Math.PI);

        const weave = (wx * wy * 0.5 + (diag1 + diag2) * 0.25) * 35;
        const val = THREE.MathUtils.clamp(128 + Math.floor(weave), 0, 255);

        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // 3. Draw Raised Spider-Web Ridges onto Bump Map
    this.drawSpiderWebGrid(ctx, size, {
      webColor: 'rgba(255, 255, 255, 0.95)',
      shadowColor: 'rgba(0, 0, 0, 0.6)',
      lineWidth: 5.5,
      isBumpMap: true
    });

    this.bumpTexture = new THREE.CanvasTexture(canvas);
    this.bumpTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.bumpTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.bumpTexture.minFilter = THREE.LinearMipmapLinearFilter;
    this.bumpTexture.magFilter = THREE.LinearFilter;
    this.bumpTexture.generateMipmaps = true;

    return this.bumpTexture;
  }

  /**
   * Renders the complete diffuse Spider-Man mask map onto an off-screen 2048x2048 canvas.
   */
  renderClothCanvas(preset) {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const baseHex = preset.colorHex || '#d51020';
    const accentHex = preset.accentHex || '#0055ff';

    // 1. Radial Fabric Gradient (Vibrant center, shadowed anatomical edges)
    const radGrad = ctx.createRadialGradient(
      size * 0.5, size * 0.56, size * 0.05,
      size * 0.5, size * 0.50, size * 0.70
    );
    radGrad.addColorStop(0.0, this.adjustBrightness(baseHex, 1.15));
    radGrad.addColorStop(0.55, baseHex);
    radGrad.addColorStop(0.85, this.adjustBrightness(baseHex, 0.75));
    radGrad.addColorStop(1.0, this.adjustBrightness(baseHex, 0.40));

    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, size, size);

    // 2. Micro Spandex Fabric Cross-Stitch Texture
    this.drawSpandexFabricGrain(ctx, size, preset);

    // 3. Subtle Anatomical Shading (Cheek Hollows & Jawline)
    this.drawAnatomicalContours(ctx, size, accentHex, preset.id);

    // 4. Iconic Spider-Man Radial Web Grid (Hub between eyes)
    const webColor = preset.webColor ? '#' + new THREE.Color(preset.webColor).getHexString() : '#1e1f26';
    const webGlow = preset.webEmissive ? '#' + new THREE.Color(preset.webEmissive).getHexString() : null;

    this.drawSpiderWebGrid(ctx, size, {
      webColor: webColor,
      webGlow: webGlow,
      shadowColor: 'rgba(0, 0, 0, 0.65)',
      lineWidth: 6.0,
      isBumpMap: false
    });

    // 5. Edge Vignette for smooth wrap-around blending
    const edgeGrad = ctx.createRadialGradient(
      size * 0.5, size * 0.50, size * 0.40,
      size * 0.5, size * 0.50, size * 0.65
    );
    edgeGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    edgeGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.15)');
    edgeGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.75)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, size, size);

    return canvas;
  }

  /**
   * Draws fine athletic spandex fiber weave into the canvas.
   */
  drawSpandexFabricGrain(ctx, size, preset) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';

    const step = 4;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
    ctx.lineWidth = 1;

    // Cross-hatching micro-weave
    ctx.beginPath();
    for (let x = 0; x < size; x += step * 2) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + size, size);
    }
    for (let x = -size; x < size; x += step * 2) {
      ctx.moveTo(x + size, 0);
      ctx.lineTo(x, size);
    }
    ctx.stroke();

    // Micro-porous knit dots
    for (let y = 0; y < size; y += step * 4) {
      for (let x = (y % 8 === 0 ? 0 : step * 2); x < size; x += step * 4) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    ctx.restore();
  }

  /**
   * Draws facial contour shadows for cheekbones, nose, and jaw.
   */
  drawAnatomicalContours(ctx, size, accentHex, suitId) {
    ctx.save();

    // Nose Bridge Highlight
    const noseGlow = ctx.createLinearGradient(size * 0.47, 0, size * 0.53, 0);
    noseGlow.addColorStop(0, 'rgba(255, 255, 255, 0)');
    noseGlow.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
    noseGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = noseGlow;
    ctx.fillRect(size * 0.46, size * 0.35, size * 0.08, size * 0.35);

    // Cheek Contour Shadows
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    // Left cheekbone shadow
    ctx.ellipse(size * 0.28, size * 0.65, size * 0.12, size * 0.06, Math.PI / 6, 0, Math.PI * 2);
    // Right cheekbone shadow
    ctx.ellipse(size * 0.72, size * 0.65, size * 0.12, size * 0.06, -Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();

    // Classic Suit Blue Accents around lower jaw/temple border
    if (suitId === 'classic') {
      const blueGrad = ctx.createRadialGradient(
        size * 0.5, size * 0.95, size * 0.1,
        size * 0.5, size * 0.95, size * 0.45
      );
      blueGrad.addColorStop(0.0, 'rgba(0, 30, 90, 0.4)');
      blueGrad.addColorStop(1.0, 'rgba(0, 30, 90, 0.0)');
      ctx.fillStyle = blueGrad;
      ctx.fillRect(0, size * 0.7, size, size * 0.3);
    }

    ctx.restore();
  }

  /**
   * Draws the iconic Spider-Man radial webs radiating from the nose bridge hub.
   */
  drawSpiderWebGrid(ctx, size, options) {
    const hubX = size * 0.50;
    const hubY = size * 0.56; // Hub at bridge of nose / between eyes

    // 20 Radial Spoke Angles radiating 360 degrees
    const numSpokes = 20;
    const spokeAngles = [];
    for (let i = 0; i < numSpokes; i++) {
      spokeAngles.push((i / numSpokes) * Math.PI * 2 - Math.PI / 2);
    }

    // 8 Concentric Web Rings expanding outward
    const ringRadii = [
      size * 0.065,
      size * 0.125,
      size * 0.195,
      size * 0.280,
      size * 0.380,
      size * 0.490,
      size * 0.610,
      size * 0.740
    ];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Draw Web Drop Shadow (Simulates 3D raised rubber webbing)
    if (!options.isBumpMap) {
      ctx.strokeStyle = options.shadowColor;
      ctx.lineWidth = options.lineWidth + 2.5;
      this.renderWebPass(ctx, hubX, hubY + 3.0, spokeAngles, ringRadii);
    }

    // 2. Draw Web Glow (For Miles Morales / Iron Spider / 2099)
    if (options.webGlow && !options.isBumpMap) {
      ctx.strokeStyle = options.webGlow;
      ctx.lineWidth = options.lineWidth + 4.0;
      ctx.shadowColor = options.webGlow;
      ctx.shadowBlur = 12;
      this.renderWebPass(ctx, hubX, hubY, spokeAngles, ringRadii);
      ctx.shadowBlur = 0;
    }

    // 3. Draw Core Crisp Web Lines
    ctx.strokeStyle = options.webColor;
    ctx.lineWidth = options.lineWidth;
    this.renderWebPass(ctx, hubX, hubY, spokeAngles, ringRadii);

    // 4. Subtle Specular Highlight along upper edge of web lines
    if (!options.isBumpMap) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = options.lineWidth * 0.35;
      this.renderWebPass(ctx, hubX, hubY - 1.2, spokeAngles, ringRadii);
    }

    ctx.restore();
  }

  /**
   * Helper to draw the radial spokes and inward-curved scalloped concentric rings.
   */
  renderWebPass(ctx, hubX, hubY, spokeAngles, ringRadii) {
    const maxRadius = ringRadii[ringRadii.length - 1] * 1.15;

    // A. Draw Straight Radial Spokes
    for (let i = 0; i < spokeAngles.length; i++) {
      const angle = spokeAngles[i];
      const endX = hubX + Math.cos(angle) * maxRadius;
      const endY = hubY + Math.sin(angle) * maxRadius;

      ctx.beginPath();
      ctx.moveTo(hubX, hubY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    // B. Draw Scalloped Concentric Rings (Inward curving catenary arcs)
    for (let r = 0; r < ringRadii.length; r++) {
      const radius = ringRadii[r];

      for (let i = 0; i < spokeAngles.length; i++) {
        const nextI = (i + 1) % spokeAngles.length;
        const a1 = spokeAngles[i];
        const a2 = spokeAngles[nextI];

        // Endpoints of the arc on adjacent spokes
        const p1x = hubX + Math.cos(a1) * radius;
        const p1y = hubY + Math.sin(a1) * radius;
        const p2x = hubX + Math.cos(a2) * radius;
        const p2y = hubY + Math.sin(a2) * radius;

        // Control point curved inward towards the hub (classic Spider-Man web curve)
        const midAngle = (a1 + a2) / 2 + (Math.abs(a2 - a1) > Math.PI ? Math.PI : 0);
        const sagRadius = radius * 0.88; // 12% inward sag
        const ctrlX = hubX + Math.cos(midAngle) * sagRadius;
        const ctrlY = hubY + Math.sin(midAngle) * sagRadius;

        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, p2x, p2y);
        ctx.stroke();
      }
    }
  }

  /**
   * Helper to lighten or darken a hex color.
   */
  adjustBrightness(hex, factor) {
    const color = new THREE.Color(hex);
    color.multiplyScalar(factor);
    color.r = Math.min(1.0, color.r);
    color.g = Math.min(1.0, color.g);
    color.b = Math.min(1.0, color.b);
    return '#' + color.getHexString();
  }
}
