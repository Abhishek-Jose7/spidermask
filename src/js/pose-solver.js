// High-Precision 6-DoF Perspective Pose Solver & 32-Point 3D Landmark Cloth Fitting
// Aligns canonical 3D metric face coordinates (meters) directly to Three.js camera rays.

import * as THREE from 'three';

/**
 * Exact MediaPipe canonical 3D face landmarks converted from centimeters to meters.
 * Extracted from face_landmarker.task geometry_pipeline_metadata (bilaterally symmetric).
 */
export const CANONICAL_FACE_METERS = {
  1: [0.0, -0.011269, 0.074756],
  4: [0.0, -0.004632, 0.075866],
  6: [0.0, 0.024733, 0.057886],
  9: [0.0, 0.04886, 0.053853],
  10: [0.0, 0.082618, 0.044815],
  13: [0.0, -0.039944, 0.052195],
  14: [0.0, -0.045424, 0.054048],
  33: [-0.044459, 0.02664, 0.031734],
  50: [-0.047655, -0.007016, 0.035346],
  61: [-0.024562, -0.043426, 0.042839],
  70: [-0.05721, 0.042546, 0.028309],
  93: [-0.075422, -0.010493, -0.024313],
  105: [-0.039866, 0.051095, 0.044663],
  107: [-0.013956, 0.05012, 0.05316],
  109: [-0.018914, 0.082364, 0.04275],
  127: [-0.077431, 0.02365, -0.020052],
  129: [-0.017858, -0.009783, 0.048505],
  132: [-0.072709, -0.028909, -0.022525],
  133: [-0.018564, 0.025852, 0.037579],
  145: [-0.031772, 0.022943, 0.037757],
  149: [-0.032107, -0.085333, 0.02802],
  152: [0.0, -0.094034, 0.042645],
  159: [-0.031772, 0.029641, 0.03877],
  168: [0.0, 0.03271, 0.05236],
  172: [-0.059405, -0.062236, -0.006315],
  195: [0.0, 0.010594, 0.067746],
  197: [0.0, 0.017284, 0.063168],
  205: [-0.038329, -0.015373, 0.041377],
  234: [-0.076642, 0.006731, -0.024359],
  263: [0.044459, 0.02664, 0.031734],
  280: [0.047655, -0.007016, 0.035346],
  291: [0.024562, -0.043426, 0.042839],
  300: [0.05721, 0.042546, 0.028309],
  323: [0.075422, -0.010493, -0.024313],
  334: [0.039866, 0.051095, 0.044663],
  336: [0.013956, 0.05012, 0.05316],
  338: [0.018914, 0.082364, 0.04275],
  356: [0.077431, 0.02365, -0.020052],
  358: [0.017858, -0.009783, 0.048505],
  361: [0.072709, -0.028909, -0.022525],
  362: [0.018564, 0.025852, 0.037579],
  374: [0.031772, 0.022943, 0.037757],
  378: [0.032107, -0.085333, 0.02802],
  386: [0.031772, 0.029641, 0.03877],
  397: [0.059405, -0.062236, -0.006315],
  425: [0.038329, -0.015373, 0.041377],
  454: [0.076642, 0.006731, -0.024359]
};

// Rigid upper-face / cranial anchors (bilaterally symmetric, unaffected by jaw/mouth motion)
export const RIGID_ANCHOR_INDICES = [
  10, 9, 168, 6, 197, 195, 4, 1,
  109, 338, 107, 336, 70, 300,
  33, 263, 133, 362,
  234, 454, 127, 356, 93, 323, 50, 280
];

const ANCHOR_WEIGHTS = RIGID_ANCHOR_INDICES.map((id) => {
  if (id === 168 || id === 6 || id === 33 || id === 263 || id === 133 || id === 362) return 1.6;
  if (id === 234 || id === 454 || id === 127 || id === 356) return 1.25;
  return 1.0;
});

export const RIGID_CANONICAL_POINTS = RIGID_ANCHOR_INDICES.map((id) => {
  const [x, y, z] = CANONICAL_FACE_METERS[id];
  return new THREE.Vector3(x, y, z);
});

// 32 bilaterally symmetric control landmarks driving GPU cloth conforming
// First 6 are midline (x=0), followed by 13 left/right symmetric pairs
export const CLOTH_CONTROL_IDS = [
  10, 9, 6, 1, 13, 152,
  109, 338, 105, 334, 70, 300,
  127, 356, 234, 454, 93, 323,
  50, 280, 132, 361, 172, 397,
  149, 378, 61, 291, 205, 425,
  129, 358
];

export const CLOTH_CONTROL_POINTS = CLOTH_CONTROL_IDS.map((id) => {
  const [x, y, z] = CANONICAL_FACE_METERS[id];
  return new THREE.Vector3(x, y, z);
});

// Bilateral mirror partner indices inside CLOTH_CONTROL_IDS
export const CLOTH_MIRROR_MAP = CLOTH_CONTROL_IDS.map((_, idx) => {
  if (idx < 6) return idx;
  return idx % 2 === 0 ? idx + 1 : idx - 1;
});

// Jaw/mouth-sensitive control point flags (zeroed dynamically when Jaw Cloth Flex is disabled)
const JAW_SENSITIVE_IDS = new Set([13, 152, 149, 378, 172, 397, 61, 291]);

function det3(M) {
  return (
    M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
    M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
    M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0])
  );
}

// One-sided Jacobi 3x3 SVD with singular-value sorting and rank-2 orthonormal completion
function svd3x3(A) {
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const U = [
    [A[0][0], A[0][1], A[0][2]],
    [A[1][0], A[1][1], A[1][2]],
    [A[2][0], A[2][1], A[2][2]]
  ];

  for (let sweep = 0; sweep < 10; sweep++) {
    for (let p = 0; p < 2; p++) {
      for (let q = p + 1; q < 3; q++) {
        let alpha = 0;
        let beta = 0;
        let gamma = 0;
        for (let i = 0; i < 3; i++) {
          alpha += U[i][p] * U[i][p];
          beta += U[i][q] * U[i][q];
          gamma += U[i][p] * U[i][q];
        }
        if (Math.abs(gamma) < 1e-12) continue;

        const zeta = (beta - alpha) / (2 * gamma);
        const t = (zeta >= 0 ? 1 : -1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        for (let i = 0; i < 3; i++) {
          const uip = U[i][p];
          const uiq = U[i][q];
          U[i][p] = c * uip - s * uiq;
          U[i][q] = s * uip + c * uiq;

          const vip = V[i][p];
          const viq = V[i][q];
          V[i][p] = c * vip - s * viq;
          V[i][q] = s * vip + c * viq;
        }
      }
    }
  }

  const norms = [0, 1, 2].map((j) => Math.hypot(U[0][j], U[1][j], U[2][j]));
  const order = [0, 1, 2].sort((a, b) => norms[b] - norms[a]);

  const Us = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const Vs = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const S = [0, 0, 0];

  for (let k = 0; k < 3; k++) {
    const j = order[k];
    const len = norms[j];
    S[k] = len;
    for (let i = 0; i < 3; i++) {
      Us[i][k] = len > 1e-10 ? U[i][j] / len : 0;
      Vs[i][k] = V[i][j];
    }
  }

  if (S[2] < 1e-8) {
    Us[0][2] = Us[1][0] * Us[2][1] - Us[2][0] * Us[1][1];
    Us[1][2] = Us[2][0] * Us[0][1] - Us[0][0] * Us[2][1];
    Us[2][2] = Us[0][0] * Us[1][1] - Us[1][0] * Us[0][1];
    const l2 = Math.hypot(Us[0][2], Us[1][2], Us[2][2]) || 1;
    Us[0][2] /= l2;
    Us[1][2] /= l2;
    Us[2][2] /= l2;
  }

  return { U: Us, S, V: Vs };
}

/**
 * Weighted Kabsch-Umeyama Procrustes alignment from pointsA -> pointsB.
 */
export function solveKabsch(pointsA, pointsB, weights = null) {
  const N = pointsA.length;
  if (N < 3 || pointsB.length !== N) return null;

  let totalW = 0;
  const cenA = new THREE.Vector3();
  const cenB = new THREE.Vector3();

  for (let i = 0; i < N; i++) {
    const w = weights ? weights[i] : 1.0;
    totalW += w;
    cenA.addScaledVector(pointsA[i], w);
    cenB.addScaledVector(pointsB[i], w);
  }
  if (totalW < 1e-8) return null;
  cenA.divideScalar(totalW);
  cenB.divideScalar(totalW);

  let varA = 0;
  let varB = 0;
  const H = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i < N; i++) {
    const w = weights ? weights[i] : 1.0;
    a.subVectors(pointsA[i], cenA);
    b.subVectors(pointsB[i], cenB);
    varA += w * a.lengthSq();
    varB += w * b.lengthSq();

    H[0][0] += w * a.x * b.x; H[0][1] += w * a.x * b.y; H[0][2] += w * a.x * b.z;
    H[1][0] += w * a.y * b.x; H[1][1] += w * a.y * b.y; H[1][2] += w * a.y * b.z;
    H[2][0] += w * a.z * b.x; H[2][1] += w * a.z * b.y; H[2][2] += w * a.z * b.z;
  }

  if (varA < 1e-10) return null;
  const scale = Math.sqrt(varB / varA);
  const { U, V } = svd3x3(H);

  const d = (det3(V) * det3(U)) < 0 ? -1 : 1;
  const R = new THREE.Matrix4().set(
    V[0][0] * U[0][0] + V[0][1] * U[0][1] + V[0][2] * U[0][2] * d,
    V[0][0] * U[1][0] + V[0][1] * U[1][1] + V[0][2] * U[1][2] * d,
    V[0][0] * U[2][0] + V[0][1] * U[2][1] + V[0][2] * U[2][2] * d, 0,
    V[1][0] * U[0][0] + V[1][1] * U[0][1] + V[1][2] * U[0][2] * d,
    V[1][0] * U[1][0] + V[1][1] * U[1][1] + V[1][2] * U[1][2] * d,
    V[1][0] * U[2][0] + V[1][1] * U[2][1] + V[1][2] * U[2][2] * d, 0,
    V[2][0] * U[0][0] + V[2][1] * U[0][1] + V[2][2] * U[0][2] * d,
    V[2][0] * U[1][0] + V[2][1] * U[1][1] + V[2][2] * U[1][2] * d,
    V[2][0] * U[2][0] + V[2][1] * U[2][1] + V[2][2] * U[2][2] * d, 0,
    0, 0, 0, 1
  );

  const rotation = new THREE.Quaternion().setFromRotationMatrix(R);
  const translation = cenB.clone().sub(cenA.clone().multiplyScalar(scale).applyQuaternion(rotation));

  return { translation, rotation, scale };
}

const _ptsB = RIGID_CANONICAL_POINTS.map(() => new THREE.Vector3());
const _pCam = new THREE.Vector3();

/**
 * Iterative Perspective Kabsch (POSIT) 6-DoF Pose Solver.
 */
export function solvePerspectivePose(rays, mpRelZ = null, prevPose = null, iterations = 10) {
  const N = RIGID_CANONICAL_POINTS.length;
  if (!rays || rays.length !== N) return null;

  const rot = prevPose ? prevPose.rotation.clone() : new THREE.Quaternion();
  const trans = prevPose ? prevPose.translation.clone() : new THREE.Vector3();

  if (!prevPose) {
    let minRx = Infinity, maxRx = -Infinity;
    let minRy = Infinity, maxRy = -Infinity;
    let minCx = Infinity, maxCx = -Infinity;
    let minCy = Infinity, maxCy = -Infinity;
    for (let i = 0; i < N; i++) {
      const rx = rays[i].x, ry = rays[i].y;
      const c = RIGID_CANONICAL_POINTS[i];
      if (rx < minRx) minRx = rx; if (rx > maxRx) maxRx = rx;
      if (ry < minRy) minRy = ry; if (ry > maxRy) maxRy = ry;
      if (c.x < minCx) minCx = c.x; if (c.x > maxCx) maxCx = c.x;
      if (c.y < minCy) minCy = c.y; if (c.y > maxCy) maxCy = c.y;
    }
    const spanR = Math.hypot(maxRx - minRx, maxRy - minRy);
    const spanC = Math.hypot(maxCx - minCx, maxCy - minCy);
    const initDepth = THREE.MathUtils.clamp(spanC / Math.max(0.02, spanR), 0.18, 4.5);
    trans.set(
      (minRx + maxRx) * 0.5 * initDepth,
      (minRy + maxRy) * 0.5 * initDepth,
      -initDepth
    );
  }

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < N; i++) {
      let d;
      if (iter === 0 && !prevPose && mpRelZ) {
        d = Math.max(0.10, -trans.z - mpRelZ[i]);
      } else {
        _pCam.copy(RIGID_CANONICAL_POINTS[i]).applyQuaternion(rot).add(trans);
        d = Math.max(0.10, -_pCam.z);
      }
      _ptsB[i].set(rays[i].x * d, rays[i].y * d, -d);
    }

    const sol = solveKabsch(RIGID_CANONICAL_POINTS, _ptsB, ANCHOR_WEIGHTS);
    if (!sol) break;

    rot.copy(sol.rotation);
    const s = THREE.MathUtils.clamp(sol.scale, 0.4, 2.5);
    trans.copy(sol.translation).divideScalar(s);
  }

  return { translation: trans, rotation: rot };
}

/**
 * Reflects a camera-space 6-DoF pose across the YZ plane (X -> -X) for mirror mode.
 */
export function mirrorPoseX(translation, rotation) {
  return {
    translation: new THREE.Vector3(-translation.x, translation.y, translation.z),
    rotation: new THREE.Quaternion(rotation.x, -rotation.y, -rotation.z, rotation.w)
  };
}

/**
 * Measures distance-invariant facial aspect ratio (width/height) in local head coordinates.
 */
export function measureFaceAspect(landmarks, pose, toRayFn) {
  if (!landmarks || landmarks.length < 468 || !pose) {
    return { aspectX: 1.0, aspectY: 1.0 };
  }

  const invRot = pose.rotation.clone().invert();
  const projectLocal = (id) => {
    const lm = landmarks[id];
    const ray = toRayFn(lm.x, lm.y);
    const [cx, cy, cz] = CANONICAL_FACE_METERS[id];
    const pCam = new THREE.Vector3(cx, cy, cz).applyQuaternion(pose.rotation).add(pose.translation);
    const d = Math.max(0.10, -pCam.z);
    return new THREE.Vector3(ray.x * d, ray.y * d, -d).sub(pose.translation).applyQuaternion(invRot);
  };

  const pL = projectLocal(234);
  const pR = projectLocal(454);
  const pTop = projectLocal(10);
  const pChin = projectLocal(152);

  const userW = Math.abs(pR.x - pL.x);
  const userH = Math.abs(pTop.y - pChin.y);
  if (userW < 0.04 || userH < 0.04) return { aspectX: 1.0, aspectY: 1.0 };

  const canonW = 0.153284;
  const canonH = 0.176652;
  const rawRatio = (userW / canonW) / (userH / canonH);
  const sq = Math.sqrt(THREE.MathUtils.clamp(rawRatio, 0.80, 1.25));

  return {
    aspectX: THREE.MathUtils.clamp(sq, 0.90, 1.12),
    aspectY: THREE.MathUtils.clamp(1.0 / sq, 0.90, 1.12)
  };
}

const _invRot = new THREE.Quaternion();
const _fittedPt = new THREE.Vector3();
const _pRigidCam = new THREE.Vector3();
const _pObsCam = new THREE.Vector3();

/**
 * Computes per-control-landmark local 3D deformation offsets (meters) relative to the
 * aspect-fitted canonical head model, capturing individual face contours and expressions.
 */
export function computeControlDeltas(landmarks, pose, toRayFn, aspectFit, outDeltas) {
  if (!landmarks || landmarks.length < 468 || !pose) return;

  _invRot.copy(pose.rotation).invert();
  const ax = aspectFit?.x || 1.0;
  const ay = aspectFit?.y || 1.0;

  // Calibrate MediaPipe lm.z scale to meters dynamically against rotated rigid skull anchors
  let varCanonicalZ = 0;
  let varLmZ = 0;
  let meanCamZ = 0;
  let meanLmZ = 0;
  const Nrigid = RIGID_ANCHOR_INDICES.length;
  for (let i = 0; i < Nrigid; i++) {
    const id = RIGID_ANCHOR_INDICES[i];
    _pRigidCam.copy(RIGID_CANONICAL_POINTS[i]).applyQuaternion(pose.rotation);
    meanCamZ += _pRigidCam.z;
    meanLmZ += landmarks[id].z;
  }
  meanCamZ /= Nrigid;
  meanLmZ /= Nrigid;

  for (let i = 0; i < Nrigid; i++) {
    const id = RIGID_ANCHOR_INDICES[i];
    _pRigidCam.copy(RIGID_CANONICAL_POINTS[i]).applyQuaternion(pose.rotation);
    const dzc = _pRigidCam.z - meanCamZ;
    const dzl = landmarks[id].z - meanLmZ;
    varCanonicalZ += dzc * dzc;
    varLmZ += dzl * dzl;
  }
  const zMetersPerUnit = varLmZ > 1e-8 ? Math.sqrt(varCanonicalZ / varLmZ) : 0.0;

  for (let i = 0; i < CLOTH_CONTROL_IDS.length; i++) {
    const id = CLOTH_CONTROL_IDS[i];
    const lm = landmarks[id];
    const ray = toRayFn(lm.x, lm.y);

    // Canonical anchor after global aspect fit
    const canon = CLOTH_CONTROL_POINTS[i];
    _fittedPt.set(canon.x * ax, canon.y * ay, canon.z);

    // Rigid expected position in camera space
    _pRigidCam.copy(_fittedPt).applyQuaternion(pose.rotation).add(pose.translation);

    // Blend subtle relative Z contour from MediaPipe lm.z (clamped safely)
    const obsRelCamZ = -(lm.z - meanLmZ) * zMetersPerUnit;
    const expectedRelCamZ = _pRigidCam.z - pose.translation.z - meanCamZ;
    const dzCam = THREE.MathUtils.clamp((obsRelCamZ - expectedRelCamZ) * 0.55, -0.015, 0.015);
    const dObs = Math.max(0.10, -(_pRigidCam.z + dzCam));

    _pObsCam.set(ray.x * dObs, ray.y * dObs, -dObs);
    _pObsCam.sub(pose.translation).applyQuaternion(_invRot);

    const dx = THREE.MathUtils.clamp(_pObsCam.x - _fittedPt.x, -0.024, 0.024);
    const maxDown = JAW_SENSITIVE_IDS.has(id) ? -0.038 : -0.022;
    const dy = THREE.MathUtils.clamp(_pObsCam.y - _fittedPt.y, maxDown, 0.022);
    const dz = THREE.MathUtils.clamp(_pObsCam.z - _fittedPt.z, -0.016, 0.016);

    outDeltas[i].set(dx, dy, dz);
  }
}

/**
 * Mirrors local cloth control deltas across the YZ plane (X -> -X) so mirrored view stays exact.
 */
export function mirrorControlDeltas(rawDeltas, isMirrored, outDeltas) {
  for (let i = 0; i < CLOTH_CONTROL_IDS.length; i++) {
    if (isMirrored) {
      const m = rawDeltas[CLOTH_MIRROR_MAP[i]];
      outDeltas[i].set(-m.x, m.y, m.z);
    } else {
      outDeltas[i].copy(rawDeltas[i]);
    }
  }
}
