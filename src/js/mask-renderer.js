// Real-Time 3D Spider-Man Mask Renderer (Metric Perspective + Symmetric Studio Lighting)
// Aligns spiderman.glb in true 3D camera space with room-adaptive lighting and expressive shutters.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SuitManager } from './suit-manager.js';
import { audioFX } from './audio-fx.js';

// Calibrated transform mapping spiderman.glb units into MediaPipe canonical head meters
const GLB_BASE_SCALE = 0.206;
const GLB_BASE_OFFSET_Y = -0.226;
const GLB_BASE_OFFSET_Z = -0.046;

export class MaskRenderer {
  constructor(canvasElement, videoElement) {
    this.canvas = canvasElement;
    this.video = videoElement;

    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.videoTexture = null;
    this.videoPlane = null;

    this.maskRoot = null;
    this.maskInner = null;
    this.model = null;

    this.suitManager = new SuitManager();

    // Calibration parameters
    this.calibration = {
      scale: 1.0,
      offsetX: 0.0,
      offsetY: 0.0,
      offsetZ: 0.0,
      clothConform: 0.90,
      headCoverage: 1.08,
      squintSensitivity: 1.15,
      jawFlex: true
    };

    this.isLoaded = false;
    this.isMirrored = true;
    this.fov = 62;

    this._neckEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._neckTorsoQuat = new THREE.Quaternion();
    this._neckLocalQuat = new THREE.Quaternion();
    this._neckMat4 = new THREE.Matrix4();
    this._neckMat3 = new THREE.Matrix3();

    this.lastCanvasW = 0;
    this.lastCanvasH = 0;
    this.lastVidW = 0;
    this.lastVidH = 0;
    this.lastMirrored = null;
    this.lastFov = null;

    this.wasSquinting = false;

    // Room-adaptive lighting sampler
    this.lightCanvas = null;
    this.lightCtx = null;
    this.frameCounter = 0;
    this.roomExposure = 1.02;
    this.roomColor = new THREE.Color(0xfffaf4);
  }

  async init(onProgress = null) {
    this.scene = new THREE.Scene();

    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);

    // Camera sits at origin (0, 0, 0) looking down -Z in metric meters
    this.camera = new THREE.PerspectiveCamera(this.fov, aspect, 0.05, 100);
    this.camera.position.set(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.setupLighting();
    this.setupVideoBackground();

    this.maskRoot = new THREE.Group();
    this.maskRoot.name = 'MaskRoot';
    this.maskRoot.visible = false;
    this.scene.add(this.maskRoot);

    this.maskInner = new THREE.Group();
    this.maskInner.name = 'MaskInner';
    this.maskRoot.add(this.maskInner);

    if (typeof document !== 'undefined') {
      this.lightCanvas = document.createElement('canvas');
      this.lightCanvas.width = 16;
      this.lightCanvas.height = 16;
      this.lightCtx = this.lightCanvas.getContext('2d', { willReadFrequently: true });
    }

    if (onProgress) onProgress('Loading 3D Spider-Man Mask...');
    await this.loadModel(onProgress);

    if (onProgress) onProgress('Studio Ready');
    this.isLoaded = true;
  }

  /**
   * Symmetric, natural studio lighting so left/right halves remain balanced in mirror view.
   */
  setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xf5f7ff, 0x262a34, 1.25);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf4, 1.95);
    this.keyLight.position.set(0.0, 2.2, 4.0);
    this.scene.add(this.keyLight);

    // Balanced symmetric rim lights for 3D silhouette separation
    this.rimLeft = new THREE.DirectionalLight(0xdbe6ff, 0.58);
    this.rimLeft.position.set(-2.8, 0.9, 1.2);
    this.scene.add(this.rimLeft);

    this.rimRight = new THREE.DirectionalLight(0xdbe6ff, 0.58);
    this.rimRight.position.set(2.8, 0.9, 1.2);
    this.scene.add(this.rimRight);
  }

  setupVideoBackground() {
    this.videoTexture = new THREE.VideoTexture(this.video);
    this.videoTexture.colorSpace = THREE.SRGBColorSpace;
    this.videoTexture.minFilter = THREE.LinearFilter;
    this.videoTexture.magFilter = THREE.LinearFilter;
    this.videoTexture.generateMipmaps = false;

    const planeGeo = new THREE.PlaneGeometry(1, 1);
    const planeMat = new THREE.MeshBasicMaterial({
      map: this.videoTexture,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false
    });

    this.videoPlane = new THREE.Mesh(planeGeo, planeMat);
    this.videoPlane.position.set(0, 0, -50);
    this.videoPlane.renderOrder = -100;
    this.scene.add(this.videoPlane);
  }

  async loadModel(onProgress = null) {
    const loader = new GLTFLoader();

    return new Promise((resolve, reject) => {
      loader.load(
        '/models/spiderman.glb',
        (gltf) => {
          this.model = gltf.scene;
          this.model.scale.setScalar(GLB_BASE_SCALE);
          this.model.position.set(0, GLB_BASE_OFFSET_Y, GLB_BASE_OFFSET_Z);

          // Ensure S_OUT & EYES also respect aspectFit morphs cleanly
          this.model.traverse((child) => {
            if (!child.isMesh) return;
            child.frustumCulled = false;
            if (child.material) {
              child.material.side = THREE.DoubleSide;
              child.material.depthTest = true;
              child.material.depthWrite = true;
            }
          });

          this.maskInner.add(this.model);
          this.suitManager.registerModel(this.model);

          resolve(this.model);
        },
        (xhr) => {
          if (xhr.lengthComputable && onProgress) {
            const pct = Math.round((xhr.loaded / xhr.total) * 100);
            onProgress(`Loading 3D Mask (${pct}%)...`);
          }
        },
        (err) => {
          console.error('Failed to load spiderman.glb:', err);
          reject(err);
        }
      );
    });
  }

  updateVideoPlane() {
    if (!this.videoPlane || !this.camera || !this.video || this.video.videoWidth === 0) return;

    const canvasW = this.canvas.width;
    const canvasH = this.canvas.height;
    const vidW = this.video.videoWidth;
    const vidH = this.video.videoHeight;

    if (
      canvasW === this.lastCanvasW &&
      canvasH === this.lastCanvasH &&
      vidW === this.lastVidW &&
      vidH === this.lastVidH &&
      this.isMirrored === this.lastMirrored &&
      this.fov === this.lastFov
    ) {
      return;
    }

    this.lastCanvasW = canvasW;
    this.lastCanvasH = canvasH;
    this.lastVidW = vidW;
    this.lastVidH = vidH;
    this.lastMirrored = this.isMirrored;
    this.lastFov = this.fov;

    const canvasAspect = canvasW / Math.max(1, canvasH);
    const videoAspect = vidW / Math.max(1, vidH);

    const dist = Math.abs(this.videoPlane.position.z);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const frustumH = 2 * Math.tan(vFovRad * 0.5) * dist;
    const frustumW = frustumH * canvasAspect;

    let planeW, planeH;
    if (canvasAspect > videoAspect) {
      planeW = frustumW;
      planeH = frustumW / videoAspect;
    } else {
      planeH = frustumH;
      planeW = frustumH * videoAspect;
    }

    // Horizontal flip in mirror mode matches FaceTracker's exact reflection across YZ plane
    this.videoPlane.scale.set(this.isMirrored ? -planeW : planeW, planeH, 1);
  }

  /**
   * Samples webcam ambient luminance & temperature periodically so the mask integrates naturally into the room.
   */
  sampleRoomLighting() {
    if (!this.lightCtx || !this.video || this.video.readyState < 2) return;
    this.frameCounter++;
    if (this.frameCounter % 10 !== 0) return;

    try {
      this.lightCtx.drawImage(this.video, 0, 0, 16, 16);
      const data = this.lightCtx.getImageData(0, 0, 16, 16).data;
      let rSum = 0, gSum = 0, bSum = 0;
      const pixels = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        rSum += data[i];
        gSum += data[i + 1];
        bSum += data[i + 2];
      }
      const rAvg = rSum / (pixels * 255);
      const gAvg = gSum / (pixels * 255);
      const bAvg = bSum / (pixels * 255);
      const luma = 0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg;

      const targetExposure = THREE.MathUtils.clamp(0.72 + luma * 0.62, 0.72, 1.24);
      this.roomExposure += (targetExposure - this.roomExposure) * 0.12;
      this.renderer.toneMappingExposure = this.roomExposure;

      // Subtle room color temperature tint (kept gentle so red spandex stays true)
      const normMax = Math.max(0.01, Math.max(rAvg, gAvg, bAvg));
      const targetColor = new THREE.Color(
        THREE.MathUtils.lerp(1.0, rAvg / normMax, 0.20),
        THREE.MathUtils.lerp(1.0, gAvg / normMax, 0.20),
        THREE.MathUtils.lerp(1.0, bAvg / normMax, 0.20)
      );
      this.roomColor.lerp(targetColor, 0.12);
      this.keyLight.color.copy(this.roomColor);
    } catch {
      // Ignore cross-origin or transient video frame errors
    }
  }

  updateMaskPose(poseData) {
    if (!this.maskRoot || !this.isLoaded) return;

    if (!poseData) {
      this.maskRoot.visible = false;
      return;
    }

    this.maskRoot.visible = true;

    // 1. Apply exact 6-DoF camera-space position & rotation
    this.maskRoot.position.copy(poseData.position);
    this.maskRoot.quaternion.copy(poseData.quaternion);
    this.maskRoot.scale.setScalar(this.calibration.scale);

    // 2. Apply user fine-tuning offsets in local head space
    if (this.model) {
      this.model.position.set(
        this.calibration.offsetX * 0.08,
        GLB_BASE_OFFSET_Y + this.calibration.offsetY * 0.08,
        GLB_BASE_OFFSET_Z + this.calibration.offsetZ * 0.12
      );
    }

    // 3. Compute adaptive cervical counter-rotation so neck bends smoothly toward torso
    this._neckEuler.setFromQuaternion(poseData.quaternion, 'YXZ');
    this._neckTorsoQuat.setFromEuler(
      this._neckEuler.set(
        this._neckEuler.x * 0.40,
        this._neckEuler.y * 0.50,
        this._neckEuler.z * 0.22,
        'YXZ'
      )
    );
    this._neckLocalQuat.copy(poseData.quaternion).invert().multiply(this._neckTorsoQuat);
    this._neckMat4.makeRotationFromQuaternion(this._neckLocalQuat);
    this._neckMat3.setFromMatrix4(this._neckMat4);

    // 4. Update GPU cloth/jaw/shutter/neck morph uniforms
    const sens = this.calibration.squintSensitivity;
    const sqL = poseData.squint ? Math.min(1.0, poseData.squint.screenLeft * sens) : 0;
    const sqR = poseData.squint ? Math.min(1.0, poseData.squint.screenRight * sens) : 0;

    this.suitManager.updateMorphs({
      jawOpen: poseData.jawOpen || 0,
      jawFlex: this.calibration.jawFlex,
      aspectX: poseData.aspectFit?.x || 1.0,
      aspectY: poseData.aspectFit?.y || 1.0,
      clothConform: this.calibration.clothConform,
      headCoverage: this.calibration.headCoverage,
      neckCounterMat: this._neckMat3,
      ctrlDeltas: poseData.ctrlDeltas || null,
      squintLeft: sqL,
      squintRight: sqR,
      browRaise: poseData.browRaise || 0
    });

    // 4. Eye shutter servo audio feedback
    const avgSquint = (sqL + sqR) * 0.5;
    if (avgSquint > 0.45 && !this.wasSquinting) {
      this.wasSquinting = true;
      audioFX.playEyeServo();
    } else if (avgSquint < 0.20) {
      this.wasSquinting = false;
    }
  }

  setFov(fovDegrees) {
    this.fov = THREE.MathUtils.clamp(fovDegrees, 38, 72);
    if (this.camera) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
      this.updateVideoPlane();
    }
  }

  setSuit(suitId) {
    return this.suitManager.applySuit(suitId);
  }

  resize(width, height) {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.updateVideoPlane();
  }

  render() {
    if (!this.renderer || !this.scene || !this.camera) return;

    if (this.video && this.video.readyState >= 2) {
      this.updateVideoPlane();
      this.sampleRoomLighting();
    }

    this.renderer.render(this.scene, this.camera);
  }
}
