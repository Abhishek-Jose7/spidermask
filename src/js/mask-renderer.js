// High-Performance Three.js 60 FPS Dynamic Cloth Mask Renderer
// Renders the Real-Time Face-Fitting Spider-Man Spandex Cloth Mask & 3D Expressive Lenses

import * as THREE from 'three';
import { ClothMaskGeometry } from './cloth-mask-geometry.js';
import { EyeLensMesh } from './eye-lens-mesh.js';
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

    // Dynamic Cloth Mesh System
    this.maskGroup = null;
    this.clothGeometry = null;
    this.clothMaterial = null;
    this.clothMesh = null;
    this.eyeLenses = null;

    this.suitManager = new SuitManager();

    // Default calibration values
    this.calibration = {
      scale: 1.0,
      offsetX: 0.0,
      offsetY: 0.0,
      offsetZ: 0.0,
      clothDepth: 1.0,
      squintSensitivity: 1.2
    };

    this.isLoaded = false;
    this.isMirrored = true;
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
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // 3. Cinematic Studio Lighting (Soft Fabric Specular & Rim Response)
    this.setupLighting();

    // 4. Video Background Plane (1:1 with Camera Feed)
    this.setupVideoBackground();

    // 5. Dynamic Cloth Face Mask Root
    this.maskGroup = new THREE.Group();
    this.maskGroup.name = 'ClothMaskRoot';
    this.maskGroup.visible = false;
    this.scene.add(this.maskGroup);

    // 6. Build Dynamic Cloth Face Mesh
    if (onProgress) onProgress('Synthesizing 468-Point Spandex Cloth Mesh...');
    this.setupClothMask();

    // 7. Apply Initial Suit Theme
    this.suitManager.applySuit(this.suitManager.currentSuitId, this.clothMaterial, this.eyeLenses);

    if (onProgress) onProgress('Spider-Man Cloth Studio Ready (60 FPS)!');
    this.isLoaded = true;
  }

  setupLighting() {
    // Ambient diffuse light
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.8);
    this.scene.add(ambientLight);

    // Soft key directional light
    this.dirLight = new THREE.DirectionalLight(0xfff8f2, 2.4);
    this.dirLight.position.set(1.0, 3.0, 5.0);
    this.scene.add(this.dirLight);

    // Soft fill light
    const fillLight = new THREE.DirectionalLight(0x99bbee, 1.2);
    fillLight.position.set(-2.5, 0.0, 3.5);
    this.scene.add(fillLight);

    // Dynamic cloth edge highlights
    this.rimRed = new THREE.PointLight(0xff1a2a, 2.2, 12);
    this.rimRed.position.set(-3.0, 1.5, 0.5);
    this.scene.add(this.rimRed);

    this.rimBlue = new THREE.PointLight(0x0066ff, 2.2, 12);
    this.rimBlue.position.set(3.0, 1.5, 0.5);
    this.scene.add(this.rimBlue);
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

  setupClothMask() {
    // 1. Dynamic 468-Point Geometry with Cowl Skirt
    this.clothGeometry = new ClothMaskGeometry();

    // 2. High-Performance PBR MeshPhysicalMaterial with Cloth Sheen
    this.clothMaterial = new THREE.MeshPhysicalMaterial({
      roughness: 0.90,
      metalness: 0.02,
      sheen: 1.0,
      sheenColor: new THREE.Color(0xff6666),
      sheenRoughness: 0.5,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: true
    });

    this.clothMesh = new THREE.Mesh(this.clothGeometry, this.clothMaterial);
    this.clothMesh.name = 'SpiderManClothFaceMesh';
    this.maskGroup.add(this.clothMesh);

    // 3. 3D Expressive Eye Frames & Lenses
    this.eyeLenses = new EyeLensMesh();
    this.maskGroup.add(this.eyeLenses.group);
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

  /**
   * Updates the Dynamic Face-Fitting Cloth Mask from real-time 468 3D facial markers.
   */
  updateMaskPose(poseData) {
    if (!this.maskGroup || !this.isLoaded) return;

    if (!poseData || !poseData.worldPoints || poseData.worldPoints.length < 468) {
      this.maskGroup.visible = false;
      return;
    }

    this.maskGroup.visible = true;

    // 1. Update 468 Deforming Cloth Mesh Vertices & Normals
    this.clothGeometry.updateVertices(
      poseData.worldPoints,
      poseData.rawNormalizedLandmarks,
      this.calibration.clothDepth
    );

    // 2. Update 3D Expressive Eye Frames & Lenses
    this.eyeLenses.update(poseData.worldPoints, poseData.squint, this.isMirrored);

    // 3. Eye Servo Sound Trigger on Squint
    if (poseData.squint) {
      const avgSquint = (poseData.squint.average || 0) * this.calibration.squintSensitivity;
      if (avgSquint > 0.45 && !this.wasSquinting) {
        this.wasSquinting = true;
        audioFX.playEyeServo();
      } else if (avgSquint < 0.20) {
        this.wasSquinting = false;
      }
    }
  }

  setSuit(suitId) {
    return this.suitManager.applySuit(suitId, this.clothMaterial, this.eyeLenses);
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
