// High-Precision 3D Kabsch-Umeyama Rigid Pose Solver for 3D Face Alignment

import * as THREE from 'three';

// 3D Canonical Feature Points for spiderman.glb (in model space)
export const MODEL_CANONICAL_POINTS = {
  noseTip: new THREE.Vector3(0.0, 1.051, 0.609),
  noseBridge: new THREE.Vector3(0.0, 1.210, 0.360),
  chin: new THREE.Vector3(0.0, 0.326, 0.117),
  forehead: new THREE.Vector3(0.0, 1.785, -0.054),
  leftEye: new THREE.Vector3(-0.185, 1.210, 0.380),
  rightEye: new THREE.Vector3(0.185, 1.210, 0.380),
  leftEar: new THREE.Vector3(-0.397, 1.050, -0.100),
  rightEar: new THREE.Vector3(0.398, 1.050, -0.100),
  mouth: new THREE.Vector3(0.0, 0.680, 0.420)
};

// 3x3 Singular Value Decomposition (Jacobi Algorithm)
function svd3x3(A) {
  const V = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ];
  const U = [
    [A[0][0], A[0][1], A[0][2]],
    [A[1][0], A[1][1], A[1][2]],
    [A[2][0], A[2][1], A[2][2]]
  ];

  // 5 Jacobi sweeps
  for (let sweep = 0; sweep < 6; sweep++) {
    for (let p = 0; p < 2; p++) {
      for (let q = p + 1; q < 3; q++) {
        let alpha = 0, beta = 0, gamma = 0;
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

  const S = [0, 0, 0];
  for (let j = 0; j < 3; j++) {
    const len = Math.hypot(U[0][j], U[1][j], U[2][j]);
    S[j] = len;
    if (len > 1e-12) {
      U[0][j] /= len;
      U[1][j] /= len;
      U[2][j] /= len;
    }
  }

  return { U, S, V };
}

/**
 * Kabsch Algorithm (Orthogonal Procrustes)
 * Computes optimal rotation matrix R, translation vector t, and scale s
 * mapping set A (model canonical points) to set B (detected target points in camera space).
 */
export function solveKabsch(pointsA, pointsB) {
  const N = pointsA.length;
  if (N < 3 || pointsB.length !== N) return null;

  // 1. Centroids
  const centroidA = new THREE.Vector3();
  const centroidB = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    centroidA.add(pointsA[i]);
    centroidB.add(pointsB[i]);
  }
  centroidA.divideScalar(N);
  centroidB.divideScalar(N);

  // 2. Center the points & compute variance for scale
  let varA = 0;
  let varB = 0;
  const centeredA = [];
  const centeredB = [];

  for (let i = 0; i < N; i++) {
    const a = new THREE.Vector3().subVectors(pointsA[i], centroidA);
    const b = new THREE.Vector3().subVectors(pointsB[i], centroidB);
    centeredA.push(a);
    centeredB.push(b);
    varA += a.lengthSq();
    varB += b.lengthSq();
  }

  if (varA < 1e-8) return null;
  const scale = Math.sqrt(varB / varA);

  // 3. Covariance Matrix H = A^T * B
  const H = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0]
  ];

  for (let i = 0; i < N; i++) {
    const a = centeredA[i];
    const b = centeredB[i];
    H[0][0] += a.x * b.x; H[0][1] += a.x * b.y; H[0][2] += a.x * b.z;
    H[1][0] += a.y * b.x; H[1][1] += a.y * b.y; H[1][2] += a.y * b.z;
    H[2][0] += a.z * b.x; H[2][1] += a.z * b.y; H[2][2] += a.z * b.z;
  }

  // 4. SVD of H: H = U * S * V^T
  const { U, V } = svd3x3(H);

  // 5. Rotation Matrix R = V * U^T
  // Ensure right-handed coordinate system (det(R) > 0)
  const detVUt =
    (V[0][0]*(U[0][0]*U[1][1] - U[1][0]*U[0][1])) +
    (V[0][1]*(U[1][0]*U[2][1] - U[2][0]*U[1][1])) +
    (V[0][2]*(U[2][0]*U[0][1] - U[0][0]*U[2][1]));

  const d = (detVUt < 0) ? -1 : 1;

  const R = new THREE.Matrix4();
  const r00 = V[0][0]*U[0][0] + V[0][1]*U[1][0] + V[0][2]*U[2][0]*d;
  const r01 = V[0][0]*U[0][1] + V[0][1]*U[1][1] + V[0][2]*U[2][1]*d;
  const r02 = V[0][0]*U[0][2] + V[0][1]*U[1][2] + V[0][2]*U[2][2]*d;

  const r10 = V[1][0]*U[0][0] + V[1][1]*U[1][0] + V[1][2]*U[2][0]*d;
  const r11 = V[1][0]*U[0][1] + V[1][1]*U[1][1] + V[1][2]*U[2][1]*d;
  const r12 = V[1][0]*U[0][2] + V[1][1]*U[1][2] + V[1][2]*U[2][2]*d;

  const r20 = V[2][0]*U[0][0] + V[2][1]*U[1][0] + V[2][2]*U[2][0]*d;
  const r21 = V[2][0]*U[0][1] + V[2][1]*U[1][1] + V[2][2]*U[2][1]*d;
  const r22 = V[2][0]*U[0][2] + V[2][1]*U[1][2] + V[2][2]*U[2][2]*d;

  R.set(
    r00, r01, r02, 0,
    r10, r11, r12, 0,
    r20, r21, r22, 0,
    0,   0,   0,   1
  );

  const rotation = new THREE.Quaternion().setFromRotationMatrix(R);

  // 6. Translation t = centroidB - scale * R * centroidA
  const scaledCentroidA = centroidA.clone().multiplyScalar(scale).applyQuaternion(rotation);
  const translation = new THREE.Vector3().subVectors(centroidB, scaledCentroidA);

  return {
    translation,
    rotation,
    scale
  };
}
