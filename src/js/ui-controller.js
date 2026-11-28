// Minimalist Studio HUD Controller & Calibration Bindings

import { audioFX } from './audio-fx.js';
import { SUIT_PRESETS } from './suit-manager.js';

export class UIController {
  constructor(app) {
    this.app = app;
    this.countdownTimer = null;
    this.lastRecordedData = null;
    this.lastPhotoData = null;
    this.usePhotoTimer = false;
  }

  init() {
    this.bindElements();
    this.bindEvents();
    this.renderSuitSelector();
  }

  bindElements() {
    this.btnRecord = document.getElementById('btnRecord');
    this.btnSnapshot = document.getElementById('btnSnapshot');
    this.btnFlipCamera = document.getElementById('btnFlipCamera');
    this.btnToggleMirror = document.getElementById('btnToggleMirror');
    this.btnToggleTorch = document.getElementById('btnToggleTorch');
    this.btnToggleSound = document.getElementById('btnToggleSound');
    this.btnSpiderSense = document.getElementById('btnSpiderSense');
    this.btnSettings = document.getElementById('btnSettings');
    this.btnCloseSettings = document.getElementById('btnCloseSettings');
    this.btnResetCalibration = document.getElementById('btnResetCalibration');

    this.settingsDrawer = document.getElementById('settingsDrawer');
    this.videoReviewModal = document.getElementById('videoReviewModal');
    this.photoPreviewModal = document.getElementById('photoPreviewModal');
    this.loadingOverlay = document.getElementById('loadingOverlay');
    this.loadingText = document.getElementById('loadingText');
    this.spiderSenseOverlay = document.getElementById('spiderSenseOverlay');
    this.countdownOverlay = document.getElementById('countdownOverlay');
    this.countdownNumber = document.getElementById('countdownNumber');
    this.flashOverlay = document.getElementById('flashOverlay');
    this.alignHint = document.getElementById('alignHint');

    this.reviewVideoPlayer = document.getElementById('reviewVideoPlayer');
    this.btnDownloadVideo = document.getElementById('btnDownloadVideo');
    this.btnShareVideo = document.getElementById('btnShareVideo');
    this.btnRetakeVideo = document.getElementById('btnRetakeVideo');
    this.btnCloseVideoModal = document.getElementById('btnCloseVideoModal');
    this.statDuration = document.getElementById('statDuration');
    this.statSize = document.getElementById('statSize');
    this.statQuality = document.getElementById('statQuality');

    this.reviewPhotoImage = document.getElementById('reviewPhotoImage');
    this.btnDownloadPhoto = document.getElementById('btnDownloadPhoto');
    this.btnRetakePhoto = document.getElementById('btnRetakePhoto');
    this.btnClosePhotoModal = document.getElementById('btnClosePhotoModal');

    this.fpsCounter = document.getElementById('fpsCounter');
    this.distanceReadout = document.getElementById('distanceReadout');
    this.trackingStatus = document.getElementById('trackingStatus');
    this.trackingStatusText = this.trackingStatus?.querySelector('.status-text');
    this.recBadge = document.getElementById('recBadge');
    this.recTimer = document.getElementById('recTimer');
    this.suitContainer = document.getElementById('suitContainer');

    this.sliderScale = document.getElementById('sliderScale');
    this.sliderOffsetY = document.getElementById('sliderOffsetY');
    this.sliderOffsetZ = document.getElementById('sliderOffsetZ');
    this.sliderClothConform = document.getElementById('sliderClothConform');
    this.sliderHeadCoverage = document.getElementById('sliderHeadCoverage');
    this.sliderFov = document.getElementById('sliderFov');
    this.sliderSquint = document.getElementById('sliderSquint');

    this.valScale = document.getElementById('valScale');
    this.valOffsetY = document.getElementById('valOffsetY');
    this.valOffsetZ = document.getElementById('valOffsetZ');
    this.valClothConform = document.getElementById('valClothConform');
    this.valHeadCoverage = document.getElementById('valHeadCoverage');
    this.valFov = document.getElementById('valFov');
    this.valSquint = document.getElementById('valSquint');

    this.toggleJawFlex = document.getElementById('toggleJawFlex');
    this.togglePhotoTimer = document.getElementById('togglePhotoTimer');
  }

  bindEvents() {
    this.btnRecord?.addEventListener('click', () => {
      audioFX.playUIBeep(520, 0.06);
      this.app.toggleRecording();
    });

    this.btnSnapshot?.addEventListener('click', () => {
      if (this.usePhotoTimer) {
        this.startSnapshotCountdown();
      } else {
        this.triggerShutterFlash();
        this.capturePhoto();
      }
    });

    this.btnFlipCamera?.addEventListener('click', async () => {
      audioFX.playWebShoot();
      this.btnFlipCamera.classList.add('spin');
      await this.app.flipCamera();
      setTimeout(() => this.btnFlipCamera.classList.remove('spin'), 450);
    });

    this.btnToggleMirror?.addEventListener('click', () => {
      audioFX.playUIBeep(680, 0.05);
      const isMirrored = this.app.toggleMirror();
      this.syncMirrorButton(isMirrored);
    });

    this.btnToggleTorch?.addEventListener('click', async () => {
      audioFX.playUIBeep(760, 0.05);
      const isTorchOn = await this.app.toggleTorch();
      this.btnToggleTorch.classList.toggle('active', isTorchOn);
    });

    this.btnToggleSound?.addEventListener('click', () => {
      audioFX.enabled = !audioFX.enabled;
      this.btnToggleSound.classList.toggle('active', audioFX.enabled);
      if (audioFX.enabled) audioFX.playUIBeep(640, 0.05);
    });

    this.btnSpiderSense?.addEventListener('click', () => {
      this.triggerSpiderSense();
    });

    this.btnSettings?.addEventListener('click', () => {
      audioFX.playUIBeep(580, 0.04);
      const isOpen = this.settingsDrawer?.classList.toggle('open');
      this.btnSettings.classList.toggle('active', Boolean(isOpen));
    });

    this.btnCloseSettings?.addEventListener('click', () => {
      audioFX.playUIBeep(420, 0.04);
      this.settingsDrawer?.classList.remove('open');
      this.btnSettings?.classList.remove('active');
    });

    // Calibration Sliders
    this.sliderScale?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.calibration.scale = v;
      if (this.valScale) this.valScale.textContent = `${Math.round(v * 100)}%`;
    });

    this.sliderOffsetY?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.calibration.offsetY = v;
      if (this.valOffsetY) this.valOffsetY.textContent = v.toFixed(2);
    });

    this.sliderOffsetZ?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.calibration.offsetZ = v;
      if (this.valOffsetZ) this.valOffsetZ.textContent = v.toFixed(2);
    });

    this.sliderClothConform?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.calibration.clothConform = v;
      if (this.valClothConform) this.valClothConform.textContent = `${Math.round(v * 100)}%`;
    });

    this.sliderHeadCoverage?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.calibration.headCoverage = v;
      if (this.valHeadCoverage) this.valHeadCoverage.textContent = `${Math.round(v * 100)}%`;
    });

    this.sliderFov?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.setFov(v);
      if (this.valFov) this.valFov.textContent = `${Math.round(v)}°`;
    });

    this.sliderSquint?.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      this.app.maskRenderer.calibration.squintSensitivity = v;
      if (this.valSquint) this.valSquint.textContent = `${v.toFixed(2)}x`;
    });

    this.toggleJawFlex?.addEventListener('change', (e) => {
      this.app.maskRenderer.calibration.jawFlex = e.target.checked;
    });

    this.togglePhotoTimer?.addEventListener('change', (e) => {
      this.usePhotoTimer = e.target.checked;
    });

    this.btnResetCalibration?.addEventListener('click', () => {
      audioFX.playUIBeep(480, 0.06);
      this.resetCalibration();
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
        audioFX.playUIBeep(860, 0.06);
        this.app.videoRecorder.shareFile(this.lastRecordedData.blob, this.lastRecordedData.filename);
      }
    });

    this.btnRetakeVideo?.addEventListener('click', () => this.closeVideoModal());
    this.btnCloseVideoModal?.addEventListener('click', () => this.closeVideoModal());

    // Photo Modal Actions
    this.btnDownloadPhoto?.addEventListener('click', () => {
      if (this.lastPhotoData) {
        audioFX.playWebShoot();
        this.app.videoRecorder.downloadFile(this.lastPhotoData.dataUrl, this.lastPhotoData.filename);
      }
    });

    this.btnRetakePhoto?.addEventListener('click', () => this.photoPreviewModal?.classList.remove('active'));
    this.btnClosePhotoModal?.addEventListener('click', () => this.photoPreviewModal?.classList.remove('active'));

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.app.toggleRecording();
      } else if (e.key === 'c' || e.key === 'C') {
        this.app.flipCamera();
      } else if (e.key === 'm' || e.key === 'M') {
        const m = this.app.toggleMirror();
        this.syncMirrorButton(m);
      } else if (e.key === 's' || e.key === 'S') {
        this.triggerSpiderSense();
      } else if (e.key === 'p' || e.key === 'P') {
        if (this.usePhotoTimer) this.startSnapshotCountdown();
        else {
          this.triggerShutterFlash();
          this.capturePhoto();
        }
      } else if (e.key === 'Escape') {
        this.settingsDrawer?.classList.remove('open');
        this.btnSettings?.classList.remove('active');
        this.closeVideoModal();
        this.photoPreviewModal?.classList.remove('active');
      }
    });
  }

  resetCalibration() {
    this.app.maskRenderer.calibration = {
      scale: 1.0,
      offsetX: 0.0,
      offsetY: 0.0,
      offsetZ: 0.0,
      clothConform: 0.90,
      headCoverage: 1.08,
      squintSensitivity: 1.15,
      jawFlex: true
    };
    this.app.maskRenderer.setFov(62);

    if (this.sliderScale) this.sliderScale.value = '1.00';
    if (this.sliderOffsetY) this.sliderOffsetY.value = '0.00';
    if (this.sliderOffsetZ) this.sliderOffsetZ.value = '0.00';
    if (this.sliderClothConform) this.sliderClothConform.value = '0.90';
    if (this.sliderHeadCoverage) this.sliderHeadCoverage.value = '1.08';
    if (this.sliderFov) this.sliderFov.value = '62';
    if (this.sliderSquint) this.sliderSquint.value = '1.15';

    if (this.valScale) this.valScale.textContent = '100%';
    if (this.valOffsetY) this.valOffsetY.textContent = '0.00';
    if (this.valOffsetZ) this.valOffsetZ.textContent = '0.00';
    if (this.valClothConform) this.valClothConform.textContent = '90%';
    if (this.valHeadCoverage) this.valHeadCoverage.textContent = '108%';
    if (this.valFov) this.valFov.textContent = '62°';
    if (this.valSquint) this.valSquint.textContent = '1.15x';
    if (this.toggleJawFlex) this.toggleJawFlex.checked = true;
  }

  syncMirrorButton(isMirrored) {
    this.btnToggleMirror?.classList.toggle('active', Boolean(isMirrored));
  }

  syncTorchVisibility(supported) {
    if (this.btnToggleTorch) {
      this.btnToggleTorch.classList.toggle('hidden', !supported);
    }
  }

  renderSuitSelector() {
    if (!this.suitContainer) return;
    this.suitContainer.innerHTML = '';

    Object.values(SUIT_PRESETS).forEach((suit) => {
      const chip = document.createElement('button');
      chip.className = `suit-chip ${suit.id === 'classic' ? 'active' : ''}`;
      chip.dataset.suitId = suit.id;
      chip.title = suit.subtitle;
      chip.innerHTML = `
        <span class="suit-badge" style="background:${suit.swatchColor}; border-color:${suit.swatchAccent};"></span>
        <span>${suit.name}</span>
      `;

      chip.addEventListener('click', () => {
        audioFX.playSuitSwitch();
        this.suitContainer.querySelectorAll('.suit-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const targetScroll = chip.offsetLeft - (this.suitContainer.clientWidth - chip.clientWidth) * 0.5;
        this.suitContainer.scrollTo({ left: Math.max(0, targetScroll), behavior: 'smooth' });
        this.app.setSuit(suit.id);
      });

      this.suitContainer.appendChild(chip);
    });
  }

  triggerSpiderSense() {
    audioFX.playSpiderSense();
    if (this.spiderSenseOverlay) {
      this.spiderSenseOverlay.classList.remove('animate');
      void this.spiderSenseOverlay.offsetWidth;
      this.spiderSenseOverlay.classList.add('animate');
      setTimeout(() => this.spiderSenseOverlay.classList.remove('animate'), 1050);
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
      setTimeout(() => this.flashOverlay.classList.remove('flash'), 300);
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
      this.reviewVideoPlayer.play().catch(() => { });
    }
    if (this.statDuration) this.statDuration.textContent = data.formattedDuration;
    if (this.statSize) this.statSize.textContent = `${data.sizeMB} MB`;
    if (this.statQuality) this.statQuality.textContent = 'HD 60fps';
    this.videoReviewModal?.classList.add('active');
  }

  closeVideoModal() {
    if (this.reviewVideoPlayer) {
      this.reviewVideoPlayer.pause();
      this.reviewVideoPlayer.src = '';
    }
    this.videoReviewModal?.classList.remove('active');
  }

  updateTrackingStatus(poseData) {
    const hasFace = Boolean(poseData);
    if (this.trackingStatus) {
      this.trackingStatus.classList.toggle('locked', hasFace);
      this.trackingStatus.classList.toggle('searching', !hasFace);
    }
    if (this.trackingStatusText) {
      this.trackingStatusText.textContent = hasFace ? 'Locked' : 'Align face';
    }
    if (this.alignHint) {
      this.alignHint.classList.toggle('visible', !hasFace && !this.loadingOverlay?.classList.contains('active'));
    }
    if (this.distanceReadout) {
      this.distanceReadout.textContent = hasFace && poseData.distanceMeters
        ? `${poseData.distanceMeters.toFixed(2)} m`
        : '--';
    }
  }

  updateFPS(fps) {
    if (this.fpsCounter) {
      this.fpsCounter.textContent = `${fps} fps`;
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
