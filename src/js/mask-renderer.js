// High-Performance Three.js Mask Renderer (60 FPS WebGL Rendering)

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SuitManager } from './suit-manager.js';
import { audioFX } from './audio-fx.js';

export class MaskRenderer {
  constructor(canvasElement, videoElement) {
    this.canvas = canvasElement;
    this.video = videoElement;

    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.videoTexture = null;
    this.videoPlane = null;

    this.model = null;
    this.maskRoot = null;
    this.maskInner = null;
    this.eyeMesh = null;
    this.webMesh = null;
    this.headMesh = null;

    this.suitManager = new SuitManager();

    // Default calibration values
    this.calibration = {
      scale: 1.0,
      offsetX: 0.0,
      offsetY: 0.0,
      offsetZ: 0.0,
      squintSensitivity: 1.2
    };

    this.isLoaded = false;
    this.camZ = 5.0;
    this.fov = 50;

    this.lastCanvasW = 0;
    this.lastCanvasH = 0;
    this.lastVidW = 0;
    this.lastVidH = 0;

    this.wasSquinting = false;
  }

  async init(onProgress = null) {
    // 1. Three.js Scene
    this.scene = new THREE.Scene();

    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    const aspect = width / height;

    this.camera = new THREE.PerspectiveCamera(this.fov, aspect, 0.1, 100);
    this.camera.position.set(0, 0, this.camZ);

    // 2. High-Performance WebGL Renderer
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
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // 3. Cinematic Studio Lighting (Soft Fabric Response)
    this.setupLighting();

    // 4. Video Background Plane (1:1 with Camera Feed)
    this.setupVideoBackground();

    // 5. Mask Groups
    this.maskRoot = new THREE.Group();
    this.maskRoot.name = 'MaskRoot';
    this.maskRoot.visible = false;
    this.scene.add(this.maskRoot);

    this.maskInner = new THREE.Group();
    this.maskInner.name = 'MaskInner';
    this.maskRoot.add(this.maskInner);

    // 6. Load 3D Spider-Man Mask Model
    if (onProgress) onProgress('Loading Spider-Man PS4 3D Mask...');
    await this.loadModel(onProgress);

    if (onProgress) onProgress('Spider-Man Studio Ready (60 FPS)!');
    this.isLoaded = true;
  }

  setupLighting() {
    // Ambient diffuse light
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.6);
    this.scene.add(ambientLight);

    // Soft key directional light
    this.dirLight = new THREE.DirectionalLight(0xfff8f2, 2.2);
    this.dirLight.position.set(1.0, 3.0, 5.0);
    this.scene.add(this.dirLight);

    // Soft fill light
    const fillLight = new THREE.DirectionalLight(0x99bbee, 1.0);
    fillLight.position.set(-2.5, 0.0, 3.5);
    this.scene.add(fillLight);

    // Subtle edge highlights
    const rimRed = new THREE.PointLight(0xff1a2a, 2.0, 10);
    rimRed.position.set(-2.5, 1.5, -0.5);
    this.scene.add(rimRed);

    const rimBlue = new THREE.PointLight(0x0066ff, 2.0, 10);
    rimBlue.position.set(2.5, 1.5, -0.5);
    this.scene.add(rimBlue);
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
      depthTest: false,
      depthWrite: false
    });

    this.videoPlane = new THREE.Mesh(planeGeo, planeMat);
    this.videoPlane.position.set(0, 0, -5);
    this.scene.add(this.videoPlane);
  }

  updateVideoPlane() {
    if (!this.videoPlane || !this.camera || !this.video || this.video.videoWidth === 0) return;

    const canvasW = this.canvas.width;
    const canvasH = this.canvas.height;
    const vidW = this.video.videoWidth;
    const vidH = this.video.videoHeight;

    if (canvasW === this.lastCanvasW && canvasH === this.lastCanvasH && vidW === this.lastVidW && vidH === this.lastVidH) {
      return;
    }

    this.lastCanvasW = canvasW;
    this.lastCanvasH = canvasH;
    this.lastVidW = vidW;
    this.lastVidH = vidH;

    const canvasAspect = canvasW / canvasH;
    const videoAspect = vidW / vidH;

    const dist = this.camZ - this.videoPlane.position.z;
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const frustumH = 2 * Math.tan(vFovRad / 2) * dist;
    const frustumW = frustumH * canvasAspect;

    let planeW, planeH;
    if (canvasAspect > videoAspect) {
      planeW = frustumW;
      planeH = frustumW / videoAspect;
    } else {
      planeH = frustumH;
      planeW = frustumH * videoAspect;
    }

    this.videoPlane.scale.set(planeW, planeH, 1);
  }

  async loadModel(onProgress = null) {
    const loader = new GLTFLoader();

    return new Promise((resolve, reject) => {
      loader.load(
        '/models/spiderman.glb',
        (gltf) => {
          this.model = gltf.scene;

          this.model.traverse((child) => {
            if (child.isMesh) {
              const name = child.name.toUpperCase();
              if (name.includes('EYE')) this.eyeMesh = child;
              if (name.includes('WEB')) this.webMesh = child;
              if (name.includes('HEAD')) this.headMesh = child;

              if (child.material) {
                child.material.side = THREE.DoubleSide;
                child.material.depthTest = true;
                child.material.depthWrite = true;
              }
            }
          });

          // Offset the model so its origin (0,0,0) is at the exact center between the white eye lenses:
          this.model.position.set(0, -1.22, -0.40);

          this.maskInner.add(this.model);
          this.suitManager.registerModel(this.model);

          resolve(this.model);
        },
        (xhr) => {
          if (xhr.lengthComputable && onProgress) {
            const pct = Math.round((xhr.loaded / xhr.total) * 100);
            onProgress(`Loading Spider-Man Mask (${pct}%)...`);
          }
        },
        (err) => {
          console.error('Failed to load spiderman.glb:', err);
          reject(err);
        }
      );
    });
  }

  updateMaskPose(poseData) {
    if (!this.maskRoot || !this.isLoaded) return;

    if (!poseData) {
      this.maskRoot.visible = false;
      return;
    }

    this.maskRoot.visible = true;

    // Apply Position
    const posX = poseData.position.x + this.calibration.offsetX;
    const posY = poseData.position.y + this.calibration.offsetY;
    const posZ = poseData.position.z + this.calibration.offsetZ;

    this.maskRoot.position.set(posX, posY, posZ);

    // Apply 3D Rotation (Pitch, Yaw, Roll)
    this.maskRoot.rotation.set(
      poseData.rotation.pitch,
      poseData.rotation.yaw,
      -poseData.rotation.roll,
      'YXZ'
    );

    // Apply Anatomical Cloth Morph Scale (Sx, Sy, Sz)
    const calScale = this.calibration.scale;
    let sx = calScale, sy = calScale, sz = calScale;
    if (poseData.scale && typeof poseData.scale === 'object') {
      sx = (poseData.scale.x || 1.0) * calScale;
      sy = (poseData.scale.y || 1.0) * calScale;
      sz = (poseData.scale.z || 1.0) * calScale;
    } else if (typeof poseData.scale === 'number') {
      const u = poseData.scale * calScale;
      sx = u; sy = u; sz = u;
    }
    this.maskRoot.scale.set(sx, sy, sz);

    // Dynamic Lens Animation
    this.animateEyeLenses(poseData.squint);
  }

  animateEyeLenses(squint) {
    if (!this.eyeMesh || !squint) return;

    const sens = this.calibration.squintSensitivity;
    const avgSquint = Math.min(1.0, (squint.average || 0) * sens);

    const targetScaleY = 1.0 - (avgSquint * 0.35);
    const curScaleY = this.eyeMesh.scale.y || 1.0;
    const newScaleY = curScaleY + (targetScaleY - curScaleY) * 0.35;

    this.eyeMesh.scale.y = newScaleY;
    this.eyeMesh.position.y = 1.22 * (1.0 - newScaleY);

    if (avgSquint > 0.45 && !this.wasSquinting) {
      this.wasSquinting = true;
      audioFX.playEyeServo();
    } else if (avgSquint < 0.2) {
      this.wasSquinting = false;
    }
  }

  setSuit(suitId) {
    return this.suitManager.applySuit(suitId);
  }

  resize(width, height) {
    if (!this.camera || !this.renderer) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    this.updateVideoPlane();
  }

  render() {
    if (!this.renderer || !this.scene || !this.camera) return;

    if (this.video && this.video.readyState >= 2) {
      this.updateVideoPlane();
    }

    this.renderer.render(this.scene, this.camera);
  }
}
