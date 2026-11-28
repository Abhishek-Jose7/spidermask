// Spider-Man AR Mask Studio - 60 FPS Native Application Orchestrator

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

    this.frameCount = 0;
    this.lastFpsUpdate = performance.now();
    this.fps = 60;
  }

  async start() {
    this.ui.init();
    this.ui.setLoading(true, 'Initializing Studio...');

    try {
      this.ui.setLoading(true, 'Requesting Camera Access...');
      await this.cameraManager.init('user');
      this.ui.syncMirrorButton(this.cameraManager.mirrored);
      this.ui.syncTorchVisibility(this.cameraManager.hasTorch());

      await this.maskRenderer.init((msg) => this.ui.setLoading(true, msg));
      await this.faceTracker.init((msg) => this.ui.setLoading(true, msg));

      this.faceTracker.startTracking(this.video);

      this.videoRecorder.onTick = (sec, fmt) => this.ui.onRecordingTick(sec, fmt);
      this.videoRecorder.onStateChange = (state) => this.ui.onRecordingStateChanged(state);

      window.addEventListener('resize', () => this.handleResize());
      this.handleResize();

      window.addEventListener('pointerdown', () => audioFX.init(), { once: true });

      this.ui.setLoading(false);
      this.isRunning = true;
      this.loop(performance.now());
    } catch (err) {
      console.error('App initialization error:', err);
      this.ui.setLoading(
        true,
        `Unable to start: ${err.message || err}. Please allow camera permission.`
      );
    }
  }

  loop(timestamp) {
    if (!this.isRunning) return;

    this.frameCount++;
    if (timestamp - this.lastFpsUpdate >= 1000) {
      this.fps = Math.round((this.frameCount * 1000) / (timestamp - this.lastFpsUpdate));
      this.frameCount = 0;
      this.lastFpsUpdate = timestamp;
      this.ui.updateFPS(this.fps);
    }

    const isMirrored = this.cameraManager.mirrored;
    this.maskRenderer.isMirrored = isMirrored;
    this.faceTracker.setRenderDimensions(
      this.canvas.width,
      this.canvas.height,
      this.maskRenderer.fov,
      isMirrored
    );

    const poseData = this.faceTracker.getInterpolatedPose();
    this.maskRenderer.updateMaskPose(poseData);
    this.maskRenderer.render();

    this.ui.updateTrackingStatus(poseData);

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
    this.ui.setLoading(true, 'Switching Camera...');
    try {
      await this.cameraManager.flipCamera();
      this.ui.syncMirrorButton(this.cameraManager.mirrored);
      this.ui.syncTorchVisibility(this.cameraManager.hasTorch());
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
      this.ui.setLoading(true, 'Finalizing Video...');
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

window.addEventListener('DOMContentLoaded', () => {
  const app = new SpiderManApp();
  app.start();
});
