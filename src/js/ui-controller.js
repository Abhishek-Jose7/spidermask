// Spider-Man PS4 HUD UI Controller & Interactivity

import { audioFX } from './audio-fx.js';
import { SUIT_PRESETS } from './suit-manager.js';

export class UIController {
  constructor(app) {
    this.app = app;
    this.countdownTimer = null;
    this.isCalibrating = false;
    this.lastRecordedData = null;
  }

  init() {
    this.bindElements();
    this.bindEvents();
    this.renderSuitSelector();
  }

  bindElements() {
    // Buttons
    this.btnRecord = document.getElementById('btnRecord');
    this.btnSnapshot = document.getElementById('btnSnapshot');
    this.btnFlipCamera = document.getElementById('btnFlipCamera');
    this.btnToggleMirror = document.getElementById('btnToggleMirror');
    this.btnToggleTorch = document.getElementById('btnToggleTorch');
    this.btnSpiderSense = document.getElementById('btnSpiderSense');
    this.btnSettings = document.getElementById('btnSettings');
    this.btnCloseSettings = document.getElementById('btnCloseSettings');
    this.btnResetCalibration = document.getElementById('btnResetCalibration');

    // Drawers & Modals
    this.settingsDrawer = document.getElementById('settingsDrawer');
    this.videoReviewModal = document.getElementById('videoReviewModal');
    this.photoPreviewModal = document.getElementById('photoPreviewModal');
    this.loadingOverlay = document.getElementById('loadingOverlay');
    this.loadingText = document.getElementById('loadingText');
    this.spiderSenseOverlay = document.getElementById('spiderSenseOverlay');
    this.countdownOverlay = document.getElementById('countdownOverlay');
    this.countdownNumber = document.getElementById('countdownNumber');
    this.flashOverlay = document.getElementById('flashOverlay');

    // Video Modal Elements
    this.reviewVideoPlayer = document.getElementById('reviewVideoPlayer');
    this.btnDownloadVideo = document.getElementById('btnDownloadVideo');
    this.btnShareVideo = document.getElementById('btnShareVideo');
    this.btnRetakeVideo = document.getElementById('btnRetakeVideo');
    this.btnCloseVideoModal = document.getElementById('btnCloseVideoModal');
    this.statDuration = document.getElementById('statDuration');
    this.statSize = document.getElementById('statSize');
    this.statQuality = document.getElementById('statQuality');

    // Photo Modal Elements
    this.reviewPhotoImage = document.getElementById('reviewPhotoImage');
    this.btnDownloadPhoto = document.getElementById('btnDownloadPhoto');
    this.btnClosePhotoModal = document.getElementById('btnClosePhotoModal');

    // HUD Status Readouts
    this.fpsCounter = document.getElementById('fpsCounter');
    this.trackingStatus = document.getElementById('trackingStatus');
    this.recBadge = document.getElementById('recBadge');
    this.recTimer = document.getElementById('recTimer');
    this.suitContainer = document.getElementById('suitContainer');

    // Calibration Sliders
    this.sliderScale = document.getElementById('sliderScale');
    this.sliderOffsetY = document.getElementById('sliderOffsetY');
    this.sliderClothDepth = document.getElementById('sliderClothDepth');
    this.sliderSquint = document.getElementById('sliderSquint');
  }

  bindEvents() {
    // Record Button
    this.btnRecord?.addEventListener('click', () => {
      audioFX.playUIBeep(500, 0.08);
      this.app.toggleRecording();
    });

    // Snapshot Button
    this.btnSnapshot?.addEventListener('click', () => {
      this.startSnapshotCountdown();
    });

    // Flip Camera Button
    this.btnFlipCamera?.addEventListener('click', async () => {
      audioFX.playWebShoot();
      this.btnFlipCamera.classList.add('spin');
      await this.app.flipCamera();
      setTimeout(() => this.btnFlipCamera.classList.remove('spin'), 500);
    });

    // Mirror Toggle Button
    this.btnToggleMirror?.addEventListener('click', () => {
      audioFX.playUIBeep(700, 0.05);
      const isMirrored = this.app.toggleMirror();
      this.btnToggleMirror.classList.toggle('active', isMirrored);
    });

    // Torch Button
    this.btnToggleTorch?.addEventListener('click', async () => {
      audioFX.playUIBeep(800, 0.05);
      const isTorchOn = await this.app.toggleTorch();
      this.btnToggleTorch.classList.toggle('active', isTorchOn);
    });

    // Spider Sense Trigger Button
    this.btnSpiderSense?.addEventListener('click', () => {
      this.triggerSpiderSense();
    });

    // Settings Drawer
    this.btnSettings?.addEventListener('click', () => {
      audioFX.playUIBeep(600, 0.05);
      this.settingsDrawer?.classList.add('open');
    });

    this.btnCloseSettings?.addEventListener('click', () => {
      audioFX.playUIBeep(400, 0.05);
      this.settingsDrawer?.classList.remove('open');
    });

    // Calibration Sliders
    this.sliderScale?.addEventListener('input', (e) => {
      this.app.maskRenderer.calibration.scale = parseFloat(e.target.value);
    });

    this.sliderOffsetY?.addEventListener('input', (e) => {
      this.app.maskRenderer.calibration.offsetY = parseFloat(e.target.value);
    });

    this.sliderClothDepth?.addEventListener('input', (e) => {
      this.app.maskRenderer.calibration.clothDepth = parseFloat(e.target.value);
    });

    this.sliderSquint?.addEventListener('input', (e) => {
      this.app.maskRenderer.calibration.squintSensitivity = parseFloat(e.target.value);
    });

    // Reset Calibration
    this.btnResetCalibration?.addEventListener('click', () => {
      audioFX.playUIBeep(440, 0.1);
      this.app.maskRenderer.calibration = {
        scale: 1.0,
        offsetX: 0.0,
        offsetY: 0.0,
        offsetZ: 0.0,
        clothDepth: 1.0,
        squintSensitivity: 1.2
      };
      if (this.sliderScale) this.sliderScale.value = 1.0;
      if (this.sliderOffsetY) this.sliderOffsetY.value = 0.0;
      if (this.sliderClothDepth) this.sliderClothDepth.value = 1.0;
      if (this.sliderSquint) this.sliderSquint.value = 1.2;
    });

    // Video Modal Actions
    this.btnDownloadVideo?.addEventListener('click', () => {
      if (this.lastRecordedData) {
        audioFX.playWebShoot();
        this.app.videoRecorder.downloadFile(this.lastRecordedData.url, this.lastRecordedData.filename);
      }
    });

    this.btnShareVideo?.addEventListener('click', () => {
      if (this.lastRecordedData) {
        audioFX.playUIBeep(900, 0.08);
        this.app.videoRecorder.shareFile(this.lastRecordedData.blob, this.lastRecordedData.filename);
      }
    });

    this.btnRetakeVideo?.addEventListener('click', () => {
      audioFX.playUIBeep(500, 0.05);
      this.closeVideoModal();
    });

    this.btnCloseVideoModal?.addEventListener('click', () => {
      this.closeVideoModal();
    });

    // Photo Modal Actions
    this.btnDownloadPhoto?.addEventListener('click', () => {
      if (this.lastPhotoData) {
        audioFX.playWebShoot();
        this.app.videoRecorder.downloadFile(this.lastPhotoData.dataUrl, this.lastPhotoData.filename);
      }
    });

    this.btnClosePhotoModal?.addEventListener('click', () => {
      this.photoPreviewModal?.classList.remove('active');
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.target.matches('input, textarea')) {
        e.preventDefault();
        this.app.toggleRecording();
      } else if (e.key === 'c' || e.key === 'C') {
        this.app.flipCamera();
      } else if (e.key === 's' || e.key === 'S') {
        this.triggerSpiderSense();
      } else if (e.key === 'p' || e.key === 'P') {
        this.startSnapshotCountdown();
      }
    });
  }

  renderSuitSelector() {
    if (!this.suitContainer) return;
    this.suitContainer.innerHTML = '';

    Object.values(SUIT_PRESETS).forEach((suit) => {
      const chip = document.createElement('button');
      chip.className = `suit-chip ${suit.id === 'classic' ? 'active' : ''}`;
      chip.dataset.suitId = suit.id;
      chip.innerHTML = `
        <span class="suit-badge" style="background: ${suit.colorHex}; border-color: ${suit.accentHex};"></span>
        <span class="suit-label">${suit.name.split(' ')[0]}</span>
      `;

      chip.addEventListener('click', () => {
        audioFX.playSuitSwitch();
        document.querySelectorAll('.suit-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.app.setSuit(suit.id);
      });

      this.suitContainer.appendChild(chip);
    });
  }

  triggerSpiderSense() {
    audioFX.playSpiderSense();
    if (this.spiderSenseOverlay) {
      this.spiderSenseOverlay.classList.remove('animate');
      // Force reflow
      void this.spiderSenseOverlay.offsetWidth;
      this.spiderSenseOverlay.classList.add('animate');
      setTimeout(() => {
        this.spiderSenseOverlay.classList.remove('animate');
      }, 1200);
    }
  }

  startSnapshotCountdown() {
    if (this.countdownTimer) return;

    let count = 3;
    this.countdownOverlay?.classList.add('active');
    if (this.countdownNumber) this.countdownNumber.textContent = count;
    audioFX.playCountdownBeep(false);

    this.countdownTimer = setInterval(() => {
      count--;
      if (count > 0) {
        if (this.countdownNumber) this.countdownNumber.textContent = count;
        audioFX.playCountdownBeep(false);
      } else {
        clearInterval(this.countdownTimer);
        this.countdownTimer = null;
        this.countdownOverlay?.classList.remove('active');
        audioFX.playCountdownBeep(true);
        this.triggerShutterFlash();
        this.capturePhoto();
      }
    }, 1000);
  }

  triggerShutterFlash() {
    audioFX.playShutter();
    if (this.flashOverlay) {
      this.flashOverlay.classList.add('flash');
      setTimeout(() => {
        this.flashOverlay.classList.remove('flash');
      }, 350);
    }
  }

  capturePhoto() {
    const photo = this.app.videoRecorder.takeSnapshot();
    if (!photo) return;

    this.lastPhotoData = photo;
    if (this.reviewPhotoImage) {
      this.reviewPhotoImage.src = photo.dataUrl;
    }
    this.photoPreviewModal?.classList.add('active');
  }

  onRecordingStateChanged(state) {
    if (state === 'recording') {
      this.btnRecord?.classList.add('recording');
      this.recBadge?.classList.add('active');
      if (this.recTimer) this.recTimer.textContent = '00:00';
    } else {
      this.btnRecord?.classList.remove('recording');
      this.recBadge?.classList.remove('active');
    }
  }

  onRecordingTick(seconds, formatted) {
    if (this.recTimer) {
      this.recTimer.textContent = formatted;
    }
  }

  showVideoReviewModal(data) {
    this.lastRecordedData = data;
    if (this.reviewVideoPlayer) {
      this.reviewVideoPlayer.src = data.url;
      this.reviewVideoPlayer.play().catch(() => {});
    }
    if (this.statDuration) this.statDuration.textContent = data.formattedDuration;
    if (this.statSize) this.statSize.textContent = `${data.sizeMB} MB`;
    if (this.statQuality) this.statQuality.textContent = '1080p 60FPS HD';

    this.videoReviewModal?.classList.add('active');
  }

  closeVideoModal() {
    if (this.reviewVideoPlayer) {
      this.reviewVideoPlayer.pause();
      this.reviewVideoPlayer.src = '';
    }
    this.videoReviewModal?.classList.remove('active');
  }

  updateTrackingStatus(hasFace, confidence = 100) {
    if (this.trackingStatus) {
      if (hasFace) {
        this.trackingStatus.textContent = `TARGET LOCKED [${confidence}%]`;
        this.trackingStatus.className = 'status-badge locked';
      } else {
        this.trackingStatus.textContent = 'SEARCHING FOR PETER PARKER...';
        this.trackingStatus.className = 'status-badge searching';
      }
    }
  }

  updateFPS(fps) {
    if (this.fpsCounter) {
      this.fpsCounter.textContent = `${fps} FPS`;
    }
  }

  setLoading(isLoading, message = 'Loading...') {
    if (this.loadingOverlay) {
      this.loadingOverlay.classList.toggle('active', isLoading);
    }
    if (this.loadingText) {
      this.loadingText.textContent = message;
    }
  }
}
