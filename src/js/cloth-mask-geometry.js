// Dynamic 468-Point Face-Fitting Cloth Mask Geometry with Cowl Depth Skirt
// Built with MediaPipe FaceMesh Triangulation

import * as THREE from 'three';
import { FACEMESH_TRIANGLES, FACE_OVAL_RING } from './face-mesh-topology.js';

export class ClothMaskGeometry extends THREE.BufferGeometry {
  constructor() {
    super();

    this.numFaceLandmarks = 468;
    this.numOvalVertices = FACE_OVAL_RING.length;
    // Base 468 face landmarks + 36 extruded cowl skirt vertices = 504 total vertices
    this.totalVertices = this.numFaceLandmarks + this.numOvalVertices;

    // Allocate typed arrays
    this.positions = new Float32Array(this.totalVertices * 3);
    this.normals = new Float32Array(this.totalVertices * 3);
    this.uvs = new Float32Array(this.totalVertices * 2);

    // Build indices (Face Mesh Triangles + Cowl Skirt Quad Triangles)
    const allIndices = Array.from(FACEMESH_TRIANGLES);

    // Add quad triangles connecting the perimeter oval to the extruded cowl skirt
    for (let i = 0; i < this.numOvalVertices; i++) {
      const nextI = (i + 1) % this.numOvalVertices;
      
      const v0 = FACE_OVAL_RING[i];
      const v1 = FACE_OVAL_RING[nextI];
      const v0_skirt = this.numFaceLandmarks + i;
      const v1_skirt = this.numFaceLandmarks + nextI;

      // Triangle 1: (v0, v1, v1_skirt)
      allIndices.push(v0, v1, v1_skirt);
      // Triangle 2: (v0, v1_skirt, v0_skirt)
      allIndices.push(v0, v1_skirt, v0_skirt);
    }

    this.setIndex(allIndices);
    this.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.setAttribute('normal', new THREE.BufferAttribute(this.normals, 3));
    this.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));

    this.initCanonicalUVs();
  }

  /**
   * Initializes canonical UV coordinates for the 468 landmarks + cowl skirt.
   * Maps facial landmarks smoothly across [0, 1] x [0, 1] texture coordinates.
   */
  initCanonicalUVs() {
    // MediaPipe canonical normalization anchors
    // Landmark 10 (Forehead) ~ (0.5, 0.95), Landmark 152 (Chin) ~ (0.5, 0.05)
    // Landmark 234 (Left Cheek) ~ (0.08, 0.45), Landmark 454 (Right Cheek) ~ (0.92, 0.45)
    // We will initialize default UVs, and calibrate from normalized landmark positions
    for (let i = 0; i < this.numFaceLandmarks; i++) {
      this.uvs[i * 2 + 0] = 0.5;
      this.uvs[i * 2 + 1] = 0.5;
    }

    // Initialize skirt UVs to outer edge border
    for (let i = 0; i < this.numOvalVertices; i++) {
      const idx = this.numFaceLandmarks + i;
      this.uvs[idx * 2 + 0] = 0.5;
      this.uvs[idx * 2 + 1] = 0.5;
    }

    this.attributes.uv.needsUpdate = true;
    this.uvsInitialized = false;
  }

  /**
   * Calibrates UV coordinates from normalized landmark coordinates (0 to 1).
   */
  calibrateUVsFromLandmarks(normalizedLandmarks) {
    if (!normalizedLandmarks || normalizedLandmarks.length < 468) return;

    // Face bounds in normalized space
    let minX = 1.0, maxX = 0.0, minY = 1.0, maxY = 0.0;
    for (let i = 0; i < 468; i++) {
      const lm = normalizedLandmarks[i];
      if (lm.x < minX) minX = lm.x;
      if (lm.x > maxX) maxX = lm.x;
      if (lm.y < minY) minY = lm.y;
      if (lm.y > maxY) maxY = lm.y;
    }

    const rangeX = (maxX - minX) || 1.0;
    const rangeY = (maxY - minY) || 1.0;

    for (let i = 0; i < 468; i++) {
      const lm = normalizedLandmarks[i];
      // Normalize u: 0.05 to 0.95
      const u = THREE.MathUtils.clamp(0.05 + ((lm.x - minX) / rangeX) * 0.90, 0.0, 1.0);
      // Normalize v: Invert Y (0 at bottom/chin, 1 at top/forehead)
      const v = THREE.MathUtils.clamp(0.05 + (1.0 - (lm.y - minY) / rangeY) * 0.90, 0.0, 1.0);

      this.uvs[i * 2 + 0] = u;
      this.uvs[i * 2 + 1] = v;
    }

    // Set Skirt UVs slightly extended outward
    for (let i = 0; i < this.numOvalVertices; i++) {
      const baseIdx = FACE_OVAL_RING[i];
      const skirtIdx = this.numFaceLandmarks + i;
      const bu = this.uvs[baseIdx * 2 + 0];
      const bv = this.uvs[baseIdx * 2 + 1];

      // Push UV slightly outward from center (0.5, 0.5)
      const dirU = bu - 0.5;
      const dirV = bv - 0.5;
      this.uvs[skirtIdx * 2 + 0] = THREE.MathUtils.clamp(0.5 + dirU * 1.15, 0.0, 1.0);
      this.uvs[skirtIdx * 2 + 1] = THREE.MathUtils.clamp(0.5 + dirV * 1.15, 0.0, 1.0);
    }

    this.attributes.uv.needsUpdate = true;
    this.uvsInitialized = true;
  }

  /**
   * Updates real-time 3D vertex positions from world-space facial landmarks.
   * @param {Array<{x: number, y: number, z: number}>} worldPoints - Array of 468 3D points
   * @param {number} clothDepth - Extrusion depth factor for the rear cowl wrap
   */
  updateVertices(worldPoints, rawNormLandmarks = null, clothDepth = 1.0) {
    if (!worldPoints || worldPoints.length < 468) return;

    // Calibrate UVs on initial valid frame
    if (!this.uvsInitialized && rawNormLandmarks) {
      this.calibrateUVsFromLandmarks(rawNormLandmarks);
    }

    const posArray = this.positions;

    // 1. Calculate Face Centroid for Radial Depth Extrusion
    let sumX = 0, sumY = 0, sumZ = 0;
    for (let i = 0; i < 468; i++) {
      const p = worldPoints[i];
      sumX += p.x;
      sumY += p.y;
      sumZ += p.z;
    }
    const cenX = sumX / 468;
    const cenY = sumY / 468;
    const cenZ = sumZ / 468;

    // 2. Set Face Landmark Positions (468 vertices)
    for (let i = 0; i < 468; i++) {
      const p = worldPoints[i];
      const idx = i * 3;
      posArray[idx + 0] = p.x;
      posArray[idx + 1] = p.y;
      posArray[idx + 2] = p.z;
    }

    // 3. Set Extruded Cowl Skirt Positions (36 vertices wrapping around the head)
    // Scale distance based on face width
    const pLeft = worldPoints[234];
    const pRight = worldPoints[454];
    const faceWidth = Math.hypot(pRight.x - pLeft.x, pRight.y - pLeft.y) || 1.0;
    const depthOffset = -faceWidth * 0.38 * clothDepth;

    for (let i = 0; i < this.numOvalVertices; i++) {
      const baseLmIdx = FACE_OVAL_RING[i];
      const p = worldPoints[baseLmIdx];
      const skirtIdx = (this.numFaceLandmarks + i) * 3;

      // Extrude backward in Z and slightly flared outward from center
      const radX = (p.x - cenX) * 0.18;
      const radY = (p.y - cenY) * 0.18;

      posArray[skirtIdx + 0] = p.x + radX;
      posArray[skirtIdx + 1] = p.y + radY;
      posArray[skirtIdx + 2] = p.z + depthOffset;
    }

    // 4. Mark buffer for GPU upload & Recompute Vertex Normals for Dynamic Lighting
    this.attributes.position.needsUpdate = true;
    this.computeVertexNormals();
    this.attributes.normal.needsUpdate = true;
    this.computeBoundingSphere();
  }
}
