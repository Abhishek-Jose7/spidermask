// 3D Spider-Man Expressive Eye Frames & Honeycomb Reflector Lenses
// Anchored dynamically to 3D facial ocular markers with real-time squint morphing

import * as THREE from 'three';

// Generate honeycomb micro-mesh texture for the inner white reflector lens
function createHoneycombLensTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Draw fine hexagonal optical grid
  const hexRadius = 14;
  const h = hexRadius * Math.sqrt(3);

  ctx.strokeStyle = 'rgba(180, 190, 205, 0.45)';
  ctx.lineWidth = 1.8;

  for (let y = -h; y < size + h; y += h) {
    for (let x = -hexRadius * 3; x < size + hexRadius * 3; x += hexRadius * 3) {
      drawHex(ctx, x, y, hexRadius);
      drawHex(ctx, x + hexRadius * 1.5, y + h / 2, hexRadius);
    }
  }

  // Soft optical radial vignette
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.1, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.3)');
  grad.addColorStop(1.0, 'rgba(200, 210, 225, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function drawHex(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const px = x + r * Math.cos(angle);
    const py = y + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

/**
 * Creates a stylized 2D Spider-Man Eye Lens Shape (teardrop / flared wing).
 */
function createSpiderEyeShape(isRight = false) {
  const shape = new THREE.Shape();
  // Normalized 2D coordinates centered at (0, 0)
  // Outer corner flared up & out, inner corner pointed toward nose bridge
  const dir = isRight ? 1 : -1;

  shape.moveTo(0.0 * dir, 0.0);
  // Top arched boundary towards upper temple
  shape.bezierCurveTo(
    0.35 * dir, 0.70,
    0.95 * dir, 0.85,
    1.15 * dir, 0.45
  );
  // Outer wing sharp taper
  shape.bezierCurveTo(
    1.25 * dir, 0.15,
    1.10 * dir, -0.25,
    0.75 * dir, -0.65
  );
  // Bottom curved sweep back to inner corner
  shape.bezierCurveTo(
    0.45 * dir, -0.80,
    0.15 * dir, -0.45,
    0.0 * dir, 0.0
  );

  return shape;
}

export class EyeLensMesh {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'SpiderManEyeLenses';

    this.lensTexture = createHoneycombLensTexture();

    // Materials
    this.rimMaterial = new THREE.MeshStandardMaterial({
      color: 0x111116,
      roughness: 0.45,
      metalness: 0.15,
      side: THREE.DoubleSide
    });

    this.lensMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.25,
      map: this.lensTexture,
      side: THREE.DoubleSide
    });

    // Build Left & Right Eye Lens Assemblies
    this.leftEye = this.buildSingleEye(false);
    this.rightEye = this.buildSingleEye(true);

    this.group.add(this.leftEye.root);
    this.group.add(this.rightEye.root);
  }

  buildSingleEye(isRight) {
    const root = new THREE.Group();
    root.name = isRight ? 'RightEyeAssembly' : 'LeftEyeAssembly';

    const eyeShape = createSpiderEyeShape(isRight);

    // 1. Inner White Reflector Mesh Lens
    const lensGeo = new THREE.ShapeGeometry(eyeShape);
    const lensMesh = new THREE.Mesh(lensGeo, this.lensMaterial);
    lensMesh.position.z = 0.005; // Sit slightly in front of mask
    lensMesh.name = isRight ? 'RightLens' : 'LeftLens';

    // 2. 3D Outer Black Beveled Rim (Extrusion)
    const extrudeSettings = {
      steps: 1,
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.045,
      bevelSegments: 3
    };
    const rimGeo = new THREE.ExtrudeGeometry(eyeShape, extrudeSettings);
    // Center rim geometry slightly
    rimGeo.center();
    lensGeo.center();

    const rimMesh = new THREE.Mesh(rimGeo, this.rimMaterial);
    rimMesh.position.z = -0.01;
    rimMesh.name = isRight ? 'RightRim' : 'LeftRim';

    // Squint Pivot Group
    const squintPivot = new THREE.Group();
    squintPivot.add(lensMesh);
    squintPivot.add(rimMesh);

    root.add(squintPivot);

    return {
      root,
      squintPivot,
      lensMesh,
      rimMesh
    };
  }

  /**
   * Applies suit preset theme colors to the eye frames & lenses.
   */
  applySuit(preset) {
    this.lensMaterial.color.setHex(preset.lensColor || 0xffffff);
    this.lensMaterial.roughness = preset.lensRoughness || 0.18;
    this.lensMaterial.metalness = preset.lensMetalness || 0.25;

    if (preset.id === 'iron_spider') {
      this.rimMaterial.color.setHex(0x221800);
      this.rimMaterial.metalness = 0.6;
    } else if (preset.id === 'cyber_hologram') {
      this.rimMaterial.color.setHex(0x0a1020);
      this.lensMaterial.emissive = new THREE.Color(0x00e5ff);
      this.lensMaterial.emissiveIntensity = 0.6;
    } else if (preset.id === 'miles') {
      this.rimMaterial.color.setHex(0x101115);
      this.lensMaterial.emissive = new THREE.Color(0x330008);
      this.lensMaterial.emissiveIntensity = 0.25;
    } else {
      this.rimMaterial.color.setHex(0x111116);
      this.rimMaterial.metalness = 0.15;
      this.lensMaterial.emissive = new THREE.Color(0x000000);
      this.lensMaterial.emissiveIntensity = 0;
    }

    this.lensMaterial.needsUpdate = true;
    this.rimMaterial.needsUpdate = true;
  }

  /**
   * Updates 3D eye positions, rotations, and squint scales from world landmarks and squint data.
   */
  update(worldPoints, squintData, isMirrored = true) {
    if (!worldPoints || worldPoints.length < 468) return;

    // Left Eye Landmarks: Inner corner 133, Outer corner 33, Top 159, Bottom 145, Brow 70
    // Right Eye Landmarks: Inner corner 362, Outer corner 263, Top 386, Bottom 374, Brow 300
    const leftInner = worldPoints[133];
    const leftOuter = worldPoints[33];
    const leftTop = worldPoints[159];
    const leftBottom = worldPoints[145];

    const rightInner = worldPoints[362];
    const rightOuter = worldPoints[263];
    const rightTop = worldPoints[386];
    const rightBottom = worldPoints[374];

    // Left Eye Transform
    this.positionEyeAssembly(this.leftEye, leftInner, leftOuter, leftTop, leftBottom, false);
    // Right Eye Transform
    this.positionEyeAssembly(this.rightEye, rightInner, rightOuter, rightTop, rightBottom, true);

    // Apply Dynamic Expressive Squint Animation
    if (squintData) {
      const squintL = isMirrored ? squintData.right : squintData.left;
      const squintR = isMirrored ? squintData.left : squintData.right;

      // Vertical squish factor (1.0 down to 0.60)
      const targetScaleYL = 1.0 - Math.min(1.0, squintL * 1.3) * 0.40;
      const targetScaleYR = 1.0 - Math.min(1.0, squintR * 1.3) * 0.40;

      this.leftEye.squintPivot.scale.y += (targetScaleYL - this.leftEye.squintPivot.scale.y) * 0.35;
      this.rightEye.squintPivot.scale.y += (targetScaleYR - this.rightEye.squintPivot.scale.y) * 0.35;
    }
  }

  positionEyeAssembly(eyeObj, pInner, pOuter, pTop, pBottom, isRight) {
    // 1. Center Position (slightly in front of the cornea/pupil)
    const cx = (pInner.x + pOuter.x + pTop.x + pBottom.x) * 0.25;
    const cy = (pInner.y + pOuter.y + pTop.y + pBottom.y) * 0.25;
    const cz = (pInner.z + pOuter.z + pTop.z + pBottom.z) * 0.25 + 0.015;

    eyeObj.root.position.set(cx, cy, cz);

    // 2. Eye Scale based on physical ocular socket width
    const eyeWidth = Math.hypot(pOuter.x - pInner.x, pOuter.y - pInner.y);
    const scaleFactor = (eyeWidth / 0.18) * 0.19;
    eyeObj.root.scale.set(scaleFactor, scaleFactor, scaleFactor);

    // 3. 2D Roll Angle along eye tilt axis
    const dx = pOuter.x - pInner.x;
    const dy = pOuter.y - pInner.y;
    const angle = Math.atan2(dy, dx);
    eyeObj.root.rotation.z = angle + (isRight ? 0 : Math.PI);
  }
}
