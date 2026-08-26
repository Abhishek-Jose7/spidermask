// 1:1 Anatomical Cloth Face Tracker with Exact Physical Angles & 60 FPS Response

import * as THREE from 'three';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export class FaceTracker {
  constructor() {
    this.landmarker = null;
    this.isReady = false;
    this.isDetecting = false;
    this.videoElement = null;

    // Smoothed Pose State (Rendered at 60 FPS)
    this.smoothX = 0;
    this.smoothY = 0;
    this.smoothScaleX = 1.0;
    this.smoothScaleY = 1.0;
    this.smoothScaleZ = 1.0;
    this.smoothPitch = 0;
    this.smoothYaw = 0;
    this.smoothRoll = 0;
    this.smoothSquintL = 0;
    this.smoothSquintR = 0;
    this.smoothJawOpen = 0;

    // Target Raw State
    this.targetX = 0;
    this.targetY = 0;
    this.targetScaleX = 1.0;
    this.targetScaleY = 1.0;
    this.targetScaleZ = 1.0;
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

    // Exact 1:1 Fast-Lock Filtering
    const dPos = Math.hypot(this.targetX - this.smoothX, this.targetY - this.smoothY);
    const dRot = Math.abs(this.targetYaw - this.smoothYaw) + Math.abs(this.targetPitch - this.smoothPitch) + Math.abs(this.targetRoll - this.smoothRoll);
    const motionSpeed = dPos * 4.0 + dRot * 2.0;

    const alphaPos = Math.min(0.95, 0.80 + motionSpeed * 0.3);
    const alphaRot = Math.min(0.92, 0.78 + motionSpeed * 0.25);
    const alphaScale = 0.70;

    this.smoothX += (this.targetX - this.smoothX) * alphaPos;
    this.smoothY += (this.targetY - this.smoothY) * alphaPos;

    this.smoothScaleX += (this.targetScaleX - this.smoothScaleX) * alphaScale;
    this.smoothScaleY += (this.targetScaleY - this.smoothScaleY) * alphaScale;
    this.smoothScaleZ += (this.targetScaleZ - this.smoothScaleZ) * alphaScale;

    this.smoothPitch += (this.targetPitch - this.smoothPitch) * alphaRot;
    this.smoothYaw += (this.targetYaw - this.smoothYaw) * alphaRot;
    this.smoothRoll += (this.targetRoll - this.smoothRoll) * alphaRot;

    this.smoothSquintL += (this.targetSquintL - this.smoothSquintL) * 0.65;
    this.smoothSquintR += (this.targetSquintR - this.smoothSquintR) * 0.65;
    this.smoothJawOpen += (this.targetJawOpen - this.smoothJawOpen) * 0.65;

    this.currentPose = {
      position: { x: this.smoothX, y: this.smoothY, z: 0.0 },
      rotation: { pitch: this.smoothPitch, yaw: this.smoothYaw, roll: this.smoothRoll },
      scale: {
        x: this.smoothScaleX,
        y: this.smoothScaleY,
        z: this.smoothScaleZ
      },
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
      offsetY = (canvasHeight - renderH) / 2;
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

    const getPoint = (idx) => {
      const lm = landmarks[idx];
      const vx = this.isMirrored ? (1.0 - lm.x) : lm.x;
      const vy = lm.y;

      const px = vx * renderW + offsetX;
      const py = vy * renderH + offsetY;

      const ndcX = (px / this.canvasWidth) * 2.0 - 1.0;
      const ndcY = -((py / this.canvasHeight) * 2.0 - 1.0);

      const wx = ndcX * (frustumW / 2);
      const wy = ndcY * (frustumH / 2);

      return { px, py, wx, wy, z: lm.z };
    };

    // Anatomical landmarks:
    const anatLeftEye = {
      px: (getPoint(33).px + getPoint(133).px) / 2,
      py: (getPoint(33).py + getPoint(133).py) / 2,
      wx: (getPoint(33).wx + getPoint(133).wx) / 2,
      wy: (getPoint(33).wy + getPoint(133).wy) / 2
    };

    const anatRightEye = {
      px: (getPoint(263).px + getPoint(362).px) / 2,
      py: (getPoint(263).py + getPoint(362).py) / 2,
      wx: (getPoint(263).wx + getPoint(362).wx) / 2,
      wy: (getPoint(263).wy + getPoint(362).wy) / 2
    };

    const anatLeftCheek = getPoint(234);
    const anatRightCheek = getPoint(454);

    const noseTip = getPoint(1);
    const chin = getPoint(152);
    const forehead = getPoint(10);

    // Screen Left vs Screen Right ordering
    const screenLeftEye = this.isMirrored ? anatRightEye : anatLeftEye;
    const screenRightEye = this.isMirrored ? anatLeftEye : anatRightEye;
    const screenLeftCheek = this.isMirrored ? anatRightCheek : anatLeftCheek;
    const screenRightCheek = this.isMirrored ? anatLeftCheek : anatRightCheek;

    // Mid-Eyes Anchor Point (locked to pupil level)
    this.targetX = (screenLeftEye.wx + screenRightEye.wx) / 2;
    this.targetY = (screenLeftEye.wy + screenRightEye.wy) / 2;

    // 3. Exact 1:1 Roll Angle (Head Tilt - no over-rotation)
    const eyeDx = screenRightEye.px - screenLeftEye.px;
    const eyeDy = screenRightEye.py - screenLeftEye.py;
    this.targetRoll = Math.atan2(eyeDy, eyeDx);

    // 4. Exact 1:1 Yaw Angle (Trigonometric ratio - proportional to head turn)
    const midCheekPx = (screenLeftCheek.px + screenRightCheek.px) / 2;
    const cheekWidthPx = Math.abs(screenRightCheek.px - screenLeftCheek.px) || 1;
    const normYawRatio = THREE.MathUtils.clamp((noseTip.px - midCheekPx) / (cheekWidthPx * 0.5), -0.9, 0.9);
    this.targetYaw = Math.asin(normYawRatio) * 0.85;

    // 5. Exact 1:1 Pitch Angle (Trigonometric ratio - proportional to head tilt up/down)
    const midFacePy = (forehead.py + chin.py) / 2;
    const faceHeightPx = Math.abs(chin.py - forehead.py) || 1;
    const normPitchRatio = THREE.MathUtils.clamp((noseTip.py - midFacePy) / (faceHeightPx * 0.5), -0.9, 0.9);
    this.targetPitch = Math.asin(normPitchRatio) * 0.75;

    // 6. Natural Cloth Mask Proportions (Conforms to face shape, covers head & hair):
    const eyeDistWorld = Math.hypot(screenRightEye.wx - screenLeftEye.wx, screenRightEye.wy - screenLeftEye.wy);
    const faceHeightWorld = Math.hypot(forehead.wx - chin.wx, forehead.wy - chin.wy);
    const cheekWidthWorld = Math.hypot(screenRightCheek.wx - screenLeftCheek.wx, screenRightCheek.wy - screenLeftCheek.wy);

    const baseEyeScale = (eyeDistWorld / 0.370) * 1.34;
    const widthScale = (cheekWidthWorld / 0.76) * 1.32;
    const heightScale = (faceHeightWorld / 1.15) * 1.30;

    // Conforms like a flexible cloth mask
    this.targetScaleX = widthScale * 0.45 + baseEyeScale * 0.55;
    this.targetScaleY = heightScale * 0.45 + baseEyeScale * 0.55 + (this.targetJawOpen * 0.05);
    this.targetScaleZ = (this.targetScaleX + this.targetScaleY) * 0.5;

    // Initialize smoothly if first detection
    if (this.smoothScaleX === 1.0 && this.smoothX === 0) {
      this.smoothX = this.targetX;
      this.smoothY = this.targetY;
      this.smoothScaleX = this.targetScaleX;
      this.smoothScaleY = this.targetScaleY;
      this.smoothScaleZ = this.targetScaleZ;
      this.smoothPitch = this.targetPitch;
      this.smoothYaw = this.targetYaw;
      this.smoothRoll = this.targetRoll;
    }
  }
}
