// Real-Time 6-DoF Metric Face Tracker with One-Euro Adaptive Filtering
// Solves exact camera-space 3D pose, bilateral mirror symmetry, and 32-point cloth contours.

import * as THREE from 'three';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import {
  RIGID_ANCHOR_INDICES,
  CLOTH_CONTROL_IDS,
  solvePerspectivePose,
  mirrorPoseX,
  measureFaceAspect,
  computeControlDeltas,
  mirrorControlDeltas
} from './pose-solver.js';

/**
 * 1D One-Euro Filter: suppresses micro-jitter at rest while keeping fast motion responsive.
 */
class OneEuroScalar {
  constructor(minCutoff = 1.8, beta = 0.25, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  alpha(cutoff, dt) {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(x, tMs) {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrev = tMs;
      return x;
    }
    const dt = Math.max(0.001, (tMs - this.tPrev) / 1000.0);
    this.tPrev = tMs;

    const dx = (x - this.xPrev) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const dxHat = this.dxPrev + aD * (dx - this.dxPrev);
    this.dxPrev = dxHat;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = this.alpha(cutoff, dt);
    const xHat = this.xPrev + a * (x - this.xPrev);
    this.xPrev = xHat;
    return xHat;
  }
}

export class FaceTracker {
  constructor() {
    this.landmarker = null;
    this.isReady = false;
    this.isDetecting = false;
    this.videoElement = null;

    this.hasDetectedFace = false;
    this.lastDetectionMs = 0;
    this.lastTimestamp = -1;

    // Viewport & Camera Intrinsics
    this.isMirrored = true;
    this.canvasWidth = 1280;
    this.canvasHeight = 720;
    this.cameraFov = 62;

    // Raw Solved Pose (in un-mirrored camera space)
    this.rawPose = null;
    this.targetPos = new THREE.Vector3(0, 0, -0.65);
    this.targetQuat = new THREE.Quaternion();

    // Filtered Pose State
    this.filterX = new OneEuroScalar(2.6, 20.0);
    this.filterY = new OneEuroScalar(2.6, 20.0);
    this.filterZ = new OneEuroScalar(2.0, 14.0);
    this.smoothPos = new THREE.Vector3(0, 0, -0.65);
    this.smoothQuat = new THREE.Quaternion();
    this.lastSlerpMs = null;

    // Anatomical Aspect Fit (low-pass filtered, distance invariant)
    this.targetAspectX = 1.0;
    this.targetAspectY = 1.0;
    this.smoothAspectX = 1.0;
    this.smoothAspectY = 1.0;

    // 32-Point Local Cloth Contours (raw & smoothed + mirrored output buffers)
    this.targetCtrlDeltas = CLOTH_CONTROL_IDS.map(() => new THREE.Vector3());
    this.smoothCtrlDeltas = CLOTH_CONTROL_IDS.map(() => new THREE.Vector3());
    this.outCtrlDeltas = CLOTH_CONTROL_IDS.map(() => new THREE.Vector3());

    // Expressive Facial Blendshapes (subject anatomical left/right)
    this.targetSquintSubjL = 0;
    this.targetSquintSubjR = 0;
    this.targetBrowRaise = 0;
    this.targetJawOpen = 0;

    this.smoothSquintSubjL = 0;
    this.smoothSquintSubjR = 0;
    this.smoothBrowRaise = 0;
    this.smoothJawOpen = 0;

    this.firstDetection = true;
  }

  async init(onProgress = null) {
    if (onProgress) onProgress('Loading Vision Engine...');

    let filesetResolver;
    try {
      filesetResolver = await FilesetResolver.forVisionTasks('/wasm');
    } catch (e) {
      console.warn('Using CDN vision wasm fallback:', e);
      filesetResolver = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );
    }

    if (onProgress) onProgress('Loading 3D Face Landmarker...');

    this.landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: '/models/face_landmarker.task',
        delegate: 'GPU'
      },
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: false,
      runningMode: 'VIDEO',
      numFaces: 1
    });

    this.isReady = true;
    return true;
  }

  startTracking(videoElement) {
    this.videoElement = videoElement;

    const onFrame = () => {
      if (!this.isReady || !this.landmarker || !this.videoElement || this.videoElement.readyState < 2) {
        if (this.videoElement && 'requestVideoFrameCallback' in this.videoElement) {
          this.videoElement.requestVideoFrameCallback(onFrame);
        }
        return;
      }

      if (!this.isDetecting) {
        const timestamp = performance.now();
        if (timestamp > this.lastTimestamp) {
          this.lastTimestamp = timestamp;
          this.isDetecting = true;
          try {
            const results = this.landmarker.detectForVideo(this.videoElement, timestamp);
            this.processResults(results, timestamp);
          } catch (e) {
            console.warn('Vision detection error:', e);
          } finally {
            this.isDetecting = false;
          }
        }
      }

      if (this.videoElement && 'requestVideoFrameCallback' in this.videoElement) {
        this.videoElement.requestVideoFrameCallback(onFrame);
      }
    };

    if ('requestVideoFrameCallback' in this.videoElement) {
      this.videoElement.requestVideoFrameCallback(onFrame);
    } else {
      setInterval(onFrame, 33);
    }
  }

  setRenderDimensions(width, height, fov, isMirrored) {
    this.canvasWidth = Math.max(1, width);
    this.canvasHeight = Math.max(1, height);
    this.cameraFov = fov;
    this.isMirrored = isMirrored;
  }

  /**
   * Projects normalized raw video coordinates (0..1) into Three.js camera ray space (x/(-z), y/(-z)),
   * matching exact object-fit: cover cropping of the video background plane.
   */
  createRayProjector() {
    const vidW = this.videoElement?.videoWidth || 1280;
    const vidH = this.videoElement?.videoHeight || 720;
    const canvasAspect = this.canvasWidth / this.canvasHeight;
    const videoAspect = vidW / vidH;

    let renderW, renderH, offsetX, offsetY;
    if (canvasAspect > videoAspect) {
      renderW = this.canvasWidth;
      renderH = this.canvasWidth / videoAspect;
      offsetX = 0;
      offsetY = (this.canvasHeight - renderH) / 2;
    } else {
      renderH = this.canvasHeight;
      renderW = this.canvasHeight * videoAspect;
      offsetX = (this.canvasWidth - renderW) / 2;
      offsetY = 0;
    }

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.cameraFov) * 0.5);
    const scaleX = tanHalfFov * canvasAspect;
    const scaleY = tanHalfFov;

    return (nx, ny) => {
      const px = nx * renderW + offsetX;
      const py = ny * renderH + offsetY;
      const ndcX = (px / this.canvasWidth) * 2.0 - 1.0;
      const ndcY = -((py / this.canvasHeight) * 2.0 - 1.0);
      return { x: ndcX * scaleX, y: ndcY * scaleY };
    };
  }

  processResults(results, timestampMs = performance.now()) {
    if (!results || !results.faceLandmarks || results.faceLandmarks.length === 0) {
      if (timestampMs - this.lastDetectionMs > 120) {
        this.hasDetectedFace = false;
        this.firstDetection = true;
        this.rawPose = null;
        this.filterX.reset();
        this.filterY.reset();
        this.filterZ.reset();
      }
      return;
    }

    this.hasDetectedFace = true;
    this.lastDetectionMs = timestampMs;

    const landmarks = results.faceLandmarks[0];
    const blendshapes = results.faceBlendshapes?.[0]?.categories || [];

    // 1. Expressive Blendshapes
    let blinkL = 0, blinkR = 0, squintL = 0, squintR = 0, jawOpen = 0, browInnerUp = 0;
    for (let i = 0; i < blendshapes.length; i++) {
      const b = blendshapes[i];
      if (b.categoryName === 'eyeBlinkLeft') blinkL = b.score;
      else if (b.categoryName === 'eyeBlinkRight') blinkR = b.score;
      else if (b.categoryName === 'eyeSquintLeft') squintL = b.score;
      else if (b.categoryName === 'eyeSquintRight') squintR = b.score;
      else if (b.categoryName === 'jawOpen') jawOpen = b.score;
      else if (b.categoryName === 'browInnerUp') browInnerUp = b.score;
    }

    const ear = (topIdx, botIdx, inIdx, outIdx) => {
      const h = Math.hypot(landmarks[topIdx].x - landmarks[botIdx].x, landmarks[topIdx].y - landmarks[botIdx].y);
      const w = Math.hypot(landmarks[outIdx].x - landmarks[inIdx].x, landmarks[outIdx].y - landmarks[inIdx].y) || 1;
      return h / w;
    };
    const earRightSubj = ear(159, 145, 133, 33);
    const earLeftSubj = ear(386, 374, 362, 263);
    const earSquintR = THREE.MathUtils.clamp((0.26 - earRightSubj) / 0.14, 0, 1);
    const earSquintL = THREE.MathUtils.clamp((0.26 - earLeftSubj) / 0.14, 0, 1);

    this.targetSquintSubjL = Math.min(1.0, Math.max(squintL * 1.2 + blinkL * 0.92, earSquintL * 0.85));
    this.targetSquintSubjR = Math.min(1.0, Math.max(squintR * 1.2 + blinkR * 0.92, earSquintR * 0.85));
    this.targetBrowRaise = THREE.MathUtils.clamp(browInnerUp, 0, 1);
    this.targetJawOpen = THREE.MathUtils.clamp(jawOpen, 0, 1);

    // 2. Solve rigid 6-DoF Pose in raw un-mirrored camera space
    const toRay = this.createRayProjector();
    const rays = RIGID_ANCHOR_INDICES.map((id) => toRay(landmarks[id].x, landmarks[id].y));

    const cheekSpanRay = Math.max(
      0.02,
      Math.abs(toRay(landmarks[454].x, landmarks[454].y).x - toRay(landmarks[234].x, landmarks[234].y).x)
    );
    const initD = THREE.MathUtils.clamp(0.153284 / cheekSpanRay, 0.2, 4.0);
    const mpRelZ = RIGID_ANCHOR_INDICES.map((id) => -landmarks[id].z * initD * 0.75);

    const solved = solvePerspectivePose(rays, mpRelZ, this.rawPose, this.rawPose ? 8 : 14);
    if (!solved) return;

    this.rawPose = solved;
    this.targetPos.copy(solved.translation);
    this.targetQuat.copy(solved.rotation);

    // 3. Measure anatomical width/height fit when jaw is neutral
    if (this.targetJawOpen < 0.08) {
      const fit = measureFaceAspect(landmarks, solved, toRay);
      this.targetAspectX = fit.aspectX;
      this.targetAspectY = fit.aspectY;
    }

    // 4. Compute 32-point residual 3D facial contours in local head space
    computeControlDeltas(
      landmarks,
      solved,
      toRay,
      { x: this.smoothAspectX, y: this.smoothAspectY },
      this.targetCtrlDeltas
    );

    if (this.firstDetection) {
      this.smoothPos.copy(this.targetPos);
      this.smoothQuat.copy(this.targetQuat);
      this.filterX.filter(this.targetPos.x, timestampMs);
      this.filterY.filter(this.targetPos.y, timestampMs);
      this.filterZ.filter(this.targetPos.z, timestampMs);
      this.smoothAspectX = this.targetAspectX;
      this.smoothAspectY = this.targetAspectY;
      for (let i = 0; i < this.smoothCtrlDeltas.length; i++) {
        this.smoothCtrlDeltas[i].copy(this.targetCtrlDeltas[i]);
      }
      this.smoothSquintSubjL = this.targetSquintSubjL;
      this.smoothSquintSubjR = this.targetSquintSubjR;
      this.smoothBrowRaise = this.targetBrowRaise;
      this.smoothJawOpen = this.targetJawOpen;
      this.lastSlerpMs = timestampMs;
      this.firstDetection = false;
    }
  }

  getInterpolatedPose() {
    if (!this.hasDetectedFace || this.firstDetection) {
      return null;
    }

    const now = performance.now();
    const dt = this.lastSlerpMs ? Math.max(0.001, (now - this.lastSlerpMs) / 1000.0) : 0.016;
    this.lastSlerpMs = now;

    // 1. One-Euro filtering on raw translation
    this.smoothPos.set(
      this.filterX.filter(this.targetPos.x, now),
      this.filterY.filter(this.targetPos.y, now),
      this.filterZ.filter(this.targetPos.z, now)
    );

    // 2. Velocity-adaptive Quaternion SLERP
    const angDelta = this.smoothQuat.angleTo(this.targetQuat);
    const angSpeed = angDelta / dt;
    const rotAlpha = THREE.MathUtils.clamp(0.28 + angSpeed * 0.22, 0.28, 0.92);
    this.smoothQuat.slerp(this.targetQuat, rotAlpha);

    // 3. Smooth aspect fit, 32-point cloth contours & expressive blendshapes
    this.smoothAspectX += (this.targetAspectX - this.smoothAspectX) * 0.08;
    this.smoothAspectY += (this.targetAspectY - this.smoothAspectY) * 0.08;

    for (let i = 0; i < this.smoothCtrlDeltas.length; i++) {
      this.smoothCtrlDeltas[i].lerp(this.targetCtrlDeltas[i], 0.42);
    }

    this.smoothSquintSubjL += (this.targetSquintSubjL - this.smoothSquintSubjL) * 0.45;
    this.smoothSquintSubjR += (this.targetSquintSubjR - this.smoothSquintSubjR) * 0.45;
    this.smoothBrowRaise += (this.targetBrowRaise - this.smoothBrowRaise) * 0.35;
    this.smoothJawOpen += (this.targetJawOpen - this.smoothJawOpen) * 0.50;

    // 4. Exact mirror symmetry transformations (pose + 32-point deltas + eye squint)
    const outPose = this.isMirrored
      ? mirrorPoseX(this.smoothPos, this.smoothQuat)
      : { translation: this.smoothPos.clone(), rotation: this.smoothQuat.clone() };

    mirrorControlDeltas(this.smoothCtrlDeltas, this.isMirrored, this.outCtrlDeltas);

    const screenLeftSquint = this.isMirrored ? this.smoothSquintSubjL : this.smoothSquintSubjR;
    const screenRightSquint = this.isMirrored ? this.smoothSquintSubjR : this.smoothSquintSubjL;

    return {
      position: outPose.translation,
      quaternion: outPose.rotation,
      distanceMeters: Math.abs(outPose.translation.z),
      aspectFit: {
        x: this.smoothAspectX,
        y: this.smoothAspectY
      },
      ctrlDeltas: this.outCtrlDeltas,
      jawOpen: this.smoothJawOpen,
      browRaise: this.smoothBrowRaise,
      squint: {
        screenLeft: screenLeftSquint,
        screenRight: screenRightSquint,
        average: (screenLeftSquint + screenRightSquint) * 0.5
      }
    };
  }
}
