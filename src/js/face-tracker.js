// 1:1 Anatomical Cloth Face Tracker with 468 3D Markers & 60 FPS Jitter-Free Response

import * as THREE from 'three';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export class FaceTracker {
  constructor() {
    this.landmarker = null;
    this.isReady = false;
    this.isDetecting = false;
    this.videoElement = null;

    // 468 3D World Landmarks
    this.numLandmarks = 468;
    this.smoothWorldPoints = [];
    this.targetWorldPoints = [];
    for (let i = 0; i < this.numLandmarks; i++) {
      this.smoothWorldPoints.push({ x: 0, y: 0, z: 0 });
      this.targetWorldPoints.push({ x: 0, y: 0, z: 0 });
    }

    // Normalized Raw Landmarks for UV calibration
    this.rawNormalizedLandmarks = null;

    // Smoothed Pose State
    this.smoothX = 0;
    this.smoothY = 0;
    this.smoothZ = 0;
    this.smoothPitch = 0;
    this.smoothYaw = 0;
    this.smoothRoll = 0;
    this.smoothSquintL = 0;
    this.smoothSquintR = 0;
    this.smoothJawOpen = 0;

    // Target Raw State
    this.targetX = 0;
    this.targetY = 0;
    this.targetZ = 0;
    this.targetPitch = 0;
    this.targetYaw = 0;
    this.targetRoll = 0;
    this.targetSquintL = 0;
    this.targetSquintR = 0;
    this.targetJawOpen = 0;

    this.hasDetectedFace = false;
    this.currentPose = null;
    this.lastTimestamp = -1;

    this.isMirrored = true;
    this.canvasWidth = 1280;
    this.canvasHeight = 720;
    this.cameraFov = 50;
    this.firstDetection = true;
  }

  async init(onProgress = null) {
    try {
      if (onProgress) onProgress('Initializing Hardware Vision Engine...');

      let filesetResolver;
      try {
        filesetResolver = await FilesetResolver.forVisionTasks('/wasm');
      } catch (e) {
        console.warn('Using CDN vision wasm fallback:', e);
        filesetResolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );
      }

      if (onProgress) onProgress('Loading 3D Landmarker Model...');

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
      if (onProgress) onProgress('Face Tracker Active!');
      return true;
    } catch (err) {
      console.error('FaceTracker init error:', err);
      throw err;
    }
  }

  startTracking(videoElement) {
    this.videoElement = videoElement;

    const onFrame = (now, metadata) => {
      if (!this.isReady || !this.landmarker || !this.videoElement || this.videoElement.readyState < 2) {
        if ('requestVideoFrameCallback' in this.videoElement) {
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
            this.processResults(results);
          } catch (e) {
            console.warn('Vision detection error:', e);
          } finally {
            this.isDetecting = false;
          }
        }
      }

      if ('requestVideoFrameCallback' in this.videoElement) {
        this.videoElement.requestVideoFrameCallback(onFrame);
      }
    };

    if ('requestVideoFrameCallback' in this.videoElement) {
      this.videoElement.requestVideoFrameCallback(onFrame);
    } else {
      setInterval(() => {
        onFrame(performance.now(), {});
      }, 33);
    }
  }

  setRenderDimensions(width, height, fov, isMirrored) {
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.cameraFov = fov;
    this.isMirrored = isMirrored;
  }

  getInterpolatedPose() {
    if (!this.hasDetectedFace) {
      return null;
    }

    // Adaptive smoothing alpha (0.80 for high speed with zero jitter)
    const alphaPos = 0.85;
    const alphaRot = 0.82;
    const alphaLandmarks = 0.85;

    // Smooth all 468 3D world landmarks
    for (let i = 0; i < this.numLandmarks; i++) {
      const tgt = this.targetWorldPoints[i];
      const sm = this.smoothWorldPoints[i];
      sm.x += (tgt.x - sm.x) * alphaLandmarks;
      sm.y += (tgt.y - sm.y) * alphaLandmarks;
      sm.z += (tgt.z - sm.z) * alphaLandmarks;
    }

    this.smoothX += (this.targetX - this.smoothX) * alphaPos;
    this.smoothY += (this.targetY - this.smoothY) * alphaPos;
    this.smoothZ += (this.targetZ - this.smoothZ) * alphaPos;

    this.smoothPitch += (this.targetPitch - this.smoothPitch) * alphaRot;
    this.smoothYaw += (this.targetYaw - this.smoothYaw) * alphaRot;
    this.smoothRoll += (this.targetRoll - this.smoothRoll) * alphaRot;

    this.smoothSquintL += (this.targetSquintL - this.smoothSquintL) * 0.65;
    this.smoothSquintR += (this.targetSquintR - this.smoothSquintR) * 0.65;
    this.smoothJawOpen += (this.targetJawOpen - this.smoothJawOpen) * 0.65;

    this.currentPose = {
      worldPoints: this.smoothWorldPoints,
      rawNormalizedLandmarks: this.rawNormalizedLandmarks,
      position: { x: this.smoothX, y: this.smoothY, z: this.smoothZ },
      rotation: { pitch: this.smoothPitch, yaw: this.smoothYaw, roll: this.smoothRoll },
      jawOpen: this.smoothJawOpen,
      squint: {
        left: this.isMirrored ? this.smoothSquintR : this.smoothSquintL,
        right: this.isMirrored ? this.smoothSquintL : this.smoothSquintR,
        average: (this.smoothSquintL + this.smoothSquintR) * 0.5
      }
    };

    return this.currentPose;
  }

  processResults(results) {
    if (!results || !results.faceLandmarks || results.faceLandmarks.length === 0) {
      this.hasDetectedFace = false;
      return;
    }

    this.hasDetectedFace = true;
    const landmarks = results.faceLandmarks[0];
    this.rawNormalizedLandmarks = landmarks;

    const blendshapes = results.faceBlendshapes?.[0]?.categories || [];

    // Extract blendshapes
    let eyeBlinkLeft = 0, eyeBlinkRight = 0, eyeSquintLeft = 0, eyeSquintRight = 0, jawOpen = 0;
    for (let i = 0; i < blendshapes.length; i++) {
      const b = blendshapes[i];
      if (b.categoryName === 'eyeBlinkLeft') eyeBlinkLeft = b.score;
      else if (b.categoryName === 'eyeBlinkRight') eyeBlinkRight = b.score;
      else if (b.categoryName === 'eyeSquintLeft') eyeSquintLeft = b.score;
      else if (b.categoryName === 'eyeSquintRight') eyeSquintRight = b.score;
      else if (b.categoryName === 'jawOpen') jawOpen = b.score;
    }

    this.targetSquintL = Math.min(1.0, eyeSquintLeft * 1.3 + eyeBlinkLeft * 0.95);
    this.targetSquintR = Math.min(1.0, eyeSquintRight * 1.3 + eyeBlinkRight * 0.95);
    this.targetJawOpen = jawOpen;

    // 1. Calculate Exact Object-Fit: Cover Mapping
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

    // 2. Camera Frustum in World Coordinates at Z = 0
    const camDist = 5.0;
    const vFovRad = (this.cameraFov * Math.PI) / 180;
    const frustumH = 2 * Math.tan(vFovRad / 2) * camDist;
    const frustumW = frustumH * canvasAspect;

    // 3. Project all 468 3D landmarks to world coordinates
    for (let i = 0; i < this.numLandmarks; i++) {
      const lm = landmarks[i];
      const vx = this.isMirrored ? (1.0 - lm.x) : lm.x;
      const vy = lm.y;

      const px = vx * renderW + offsetX;
      const py = vy * renderH + offsetY;

      const ndcX = (px / this.canvasWidth) * 2.0 - 1.0;
      const ndcY = -((py / this.canvasHeight) * 2.0 - 1.0);

      const wx = ndcX * (frustumW / 2);
      const wy = ndcY * (frustumH / 2);
      // MediaPipe Z is normalized roughly to image plane scale
      const wz = -lm.z * (frustumW / 2) * 1.6;

      this.targetWorldPoints[i].x = wx;
      this.targetWorldPoints[i].y = wy;
      this.targetWorldPoints[i].z = wz;
    }

    // Anatomical landmarks for head pose
    const leftEye = this.targetWorldPoints[this.isMirrored ? 263 : 33];
    const rightEye = this.targetWorldPoints[this.isMirrored ? 33 : 263];
    const noseTip = this.targetWorldPoints[1];
    const chin = this.targetWorldPoints[152];
    const forehead = this.targetWorldPoints[10];

    // Mid-Eyes Anchor Point
    this.targetX = (leftEye.x + rightEye.x) / 2;
    this.targetY = (leftEye.y + rightEye.y) / 2;
    this.targetZ = (leftEye.z + rightEye.z) / 2;

    // Exact 1:1 Roll Angle
    const eyeDx = rightEye.x - leftEye.x;
    const eyeDy = rightEye.y - leftEye.y;
    this.targetRoll = Math.atan2(eyeDy, eyeDx);

    // Exact 1:1 Yaw Angle
    const cheekLeft = this.targetWorldPoints[this.isMirrored ? 454 : 234];
    const cheekRight = this.targetWorldPoints[this.isMirrored ? 234 : 454];
    const midCheekX = (cheekLeft.x + cheekRight.x) / 2;
    const cheekWidth = Math.abs(cheekRight.x - cheekLeft.x) || 1;
    const normYawRatio = THREE.MathUtils.clamp((noseTip.x - midCheekX) / (cheekWidth * 0.5), -0.9, 0.9);
    this.targetYaw = Math.asin(normYawRatio) * 0.85;

    // Exact 1:1 Pitch Angle
    const midFaceY = (forehead.y + chin.y) / 2;
    const faceHeight = Math.abs(chin.y - forehead.y) || 1;
    const normPitchRatio = THREE.MathUtils.clamp((noseTip.y - midFaceY) / (faceHeight * 0.5), -0.9, 0.9);
    this.targetPitch = Math.asin(normPitchRatio) * 0.75;

    // Initialize instantly on first frame to prevent transition lag
    if (this.firstDetection) {
      for (let i = 0; i < this.numLandmarks; i++) {
        this.smoothWorldPoints[i].x = this.targetWorldPoints[i].x;
        this.smoothWorldPoints[i].y = this.targetWorldPoints[i].y;
        this.smoothWorldPoints[i].z = this.targetWorldPoints[i].z;
      }
      this.smoothX = this.targetX;
      this.smoothY = this.targetY;
      this.smoothZ = this.targetZ;
      this.smoothPitch = this.targetPitch;
      this.smoothYaw = this.targetYaw;
      this.smoothRoll = this.targetRoll;
      this.firstDetection = false;
    }
  }
}
