// Spider-Man PS4 AR Mask Studio - 60 FPS Native Application Orchestrator

import { CameraManager } from './camera-manager.js';
import { FaceTracker } from './face-tracker.js';
import { MaskRenderer } from './mask-renderer.js';
import { VideoRecorder } from './video-recorder.js';
import { UIController } from './ui-controller.js';
import { audioFX } from './audio-fx.js';

class SpiderManApp {
  constructor() {
    this.video = document.getElementById('cameraVideo');
    this.canvas = document.getElementById('webglCanvas');

    this.cameraManager = new CameraManager(this.video);
    this.faceTracker = new FaceTracker();
    this.maskRenderer = new MaskRenderer(this.canvas, this.video);
    this.videoRecorder = new VideoRecorder(this.canvas, this.cameraManager);
    this.ui = new UIController(this);

    this.isRunning = false;
    this.animationFrameId = null;

    // Performance metrics
    this.frameCount = 0;
    this.lastFpsUpdate = performance.now();
    this.fps = 60;
  }

  async start() {
    this.ui.init();
    this.ui.setLoading(true, 'Initializing Spider-Man AR Experience...');

    try {
      // 1. Initialize Camera
      this.ui.setLoading(true, 'Accessing Camera Stream...');
      await this.cameraManager.init('user');

      // 2. Initialize Three.js WebGL Engine & 3D Mask
      await this.maskRenderer.init((msg) => this.ui.setLoading(true, msg));

      // 3. Initialize MediaPipe Face Tracking Engine
      await this.faceTracker.init((msg) => this.ui.setLoading(true, msg));

      // 4. Start Hardware-Accelerated Video Frame Tracking
      this.faceTracker.startTracking(this.video);

      // 5. Setup Video Recorder Callbacks
      this.videoRecorder.onTick = (sec, fmt) => this.ui.onRecordingTick(sec, fmt);
      this.videoRecorder.onStateChange = (state) => this.ui.onRecordingStateChanged(state);

      // 6. Setup Window Resize Handler
      window.addEventListener('resize', () => this.handleResize());
      this.handleResize();

      // 7. Audio FX activation on first touch/click
      window.addEventListener('pointerdown', () => audioFX.init(), { once: true });

      // 8. Hide loading overlay
      this.ui.setLoading(false);
      audioFX.playSpiderSense();

      // 9. Start Native 60 FPS Render Loop
      this.isRunning = true;
      this.loop(performance.now());
    } catch (err) {
      console.error('App initialization error:', err);
      this.ui.setLoading(true, `Error starting application: ${err.message || err}. Please ensure camera access is granted.`);
    }
  }

  loop(timestamp) {
    if (!this.isRunning) return;

    // Calculate FPS
    this.frameCount++;
    if (timestamp - this.lastFpsUpdate >= 1000) {
      this.fps = Math.round((this.frameCount * 1000) / (timestamp - this.lastFpsUpdate));
      this.frameCount = 0;
      this.lastFpsUpdate = timestamp;
      this.ui.updateFPS(this.fps);
    }

    // 1. Update Tracking Dimensions
    const isMirrored = this.cameraManager.mirrored;
    this.maskRenderer.isMirrored = isMirrored;
    this.faceTracker.setRenderDimensions(
      this.canvas.width,
      this.canvas.height,
      this.maskRenderer.fov,
      isMirrored
    );

    // 2. Get Fast 60 FPS Interpolated Pose (Instant, Zero Main-Thread Blocking)
    const poseData = this.faceTracker.getInterpolatedPose();

    // 3. Update Mask Pose
    this.maskRenderer.updateMaskPose(poseData);

    // 4. Render Three.js Composite Scene
    this.maskRenderer.render();

    // 5. Update HUD UI Readouts
    this.ui.updateTrackingStatus(!!poseData, poseData ? 99 : 0);

    // Continue loop at full screen refresh rate (60 / 120 FPS)
    this.animationFrameId = requestAnimationFrame((ts) => this.loop(ts));
  }

  handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = width;
    this.canvas.height = height;
    this.maskRenderer.resize(width, height);
  }

  async flipCamera() {
    this.ui.setLoading(true, 'Switching Camera Sensor...');
    try {
      await this.cameraManager.flipCamera();
      this.faceTracker.startTracking(this.video);
      this.handleResize();
    } catch (e) {
      console.error('Flip camera failed:', e);
    } finally {
      this.ui.setLoading(false);
    }
  }

  toggleMirror() {
    return this.cameraManager.toggleMirror();
  }

  async toggleTorch() {
    return await this.cameraManager.toggleTorch();
  }

  setSuit(suitId) {
    return this.maskRenderer.setSuit(suitId);
  }

  async toggleRecording() {
    if (this.videoRecorder.isRecording) {
      this.ui.setLoading(true, 'Processing & Finalizing HD Video...');
      try {
        const result = await this.videoRecorder.stop();
        this.ui.setLoading(false);
        if (result) {
          audioFX.playWebShoot();
          this.ui.showVideoReviewModal(result);
        }
      } catch (err) {
        console.error('Stop recording error:', err);
        this.ui.setLoading(false);
      }
    } else {
      await this.videoRecorder.start();
    }
  }
}

// Bootstrap on DOM Content Loaded
window.addEventListener('DOMContentLoaded', () => {
  const app = new SpiderManApp();
  app.start();
});
