// Mobile-Friendly Camera Stream Manager with Permission Handling & Resolution Fallbacks

export class CameraManager {
  constructor(videoElement) {
    this.video = videoElement;
    this.stream = null;
    this.facingMode = 'user'; // 'user' (front) or 'environment' (back)
    this.mirrored = true;
    this.devices = [];
    this.currentDeviceId = null;
    this.torchEnabled = false;
    this.onStreamReady = null;
    this.resolution = { width: 1280, height: 720 };
  }

  async init(facingMode = 'user') {
    this.facingMode = facingMode;
    this.mirrored = (facingMode === 'user');
    await this.updateDeviceList();
    return await this.startStream();
  }

  async updateDeviceList() {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return [];
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      this.devices = allDevices.filter(d => d.kind === 'videoinput');
      return this.devices;
    } catch (e) {
      console.warn('Could not enumerate devices:', e);
      return [];
    }
  }

  async startStream(deviceId = null) {
    this.stopStream();

    // Mobile & Desktop high-compatibility constraints
    const constraints = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true
      },
      video: {
        width: { ideal: 1920, min: 640 },
        height: { ideal: 1080, min: 480 },
        frameRate: { ideal: 60, min: 30 }
      }
    };

    if (deviceId) {
      constraints.video.deviceId = { exact: deviceId };
      this.currentDeviceId = deviceId;
    } else {
      constraints.video.facingMode = { ideal: this.facingMode };
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      console.warn('High-res stream rejected, trying basic constraints:', err);
      // Fallback constraints for mobile browsers
      const fallbackConstraints = {
        audio: true,
        video: {
          facingMode: this.facingMode,
          width: { ideal: 1280, min: 480 },
          height: { ideal: 720, min: 360 }
        }
      };
      try {
        this.stream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
      } catch (err2) {
        console.warn('Fallback stream failed, requesting basic video:', err2);
        this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      }
    }

    this.video.srcObject = this.stream;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('webkit-playsinline', '');
    this.video.playsInline = true;
    this.video.muted = true;

    await new Promise((resolve) => {
      this.video.onloadedmetadata = () => {
        this.video.play().then(resolve).catch((e) => {
          console.warn('Video play interrupted:', e);
          resolve();
        });
      };
      // Fallback timeout in case onloadedmetadata doesn't fire immediately
      setTimeout(resolve, 1500);
    });

    this.resolution = {
      width: this.video.videoWidth || 1280,
      height: this.video.videoHeight || 720
    };

    this.applyMirrorTransform();

    if (this.onStreamReady) {
      this.onStreamReady(this.video, this.resolution);
    }

    await this.updateDeviceList();
    return this.stream;
  }

  stopStream() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }

  async flipCamera() {
    this.facingMode = (this.facingMode === 'user') ? 'environment' : 'user';
    this.mirrored = (this.facingMode === 'user');
    return await this.startStream();
  }

  toggleMirror() {
    this.mirrored = !this.mirrored;
    this.applyMirrorTransform();
    return this.mirrored;
  }

  applyMirrorTransform() {
    if (this.video) {
      if (this.mirrored) {
        this.video.classList.add('mirrored');
      } else {
        this.video.classList.remove('mirrored');
      }
    }
  }

  async toggleTorch() {
    if (!this.stream) return false;
    const track = this.stream.getVideoTracks()[0];
    if (!track) return false;

    const capabilities = track.getCapabilities?.() || {};
    if (!capabilities.torch) {
      console.warn('Torch is not supported on this camera device');
      return false;
    }

    try {
      this.torchEnabled = !this.torchEnabled;
      await track.applyConstraints({
        advanced: [{ torch: this.torchEnabled }]
      });
      return this.torchEnabled;
    } catch (e) {
      console.warn('Torch apply error:', e);
      return false;
    }
  }

  hasTorch() {
    const track = this.getVideoTrack();
    return Boolean(track?.getCapabilities?.()?.torch);
  }

  getVideoTrack() {
    return this.stream?.getVideoTracks()?.[0] || null;
  }

  getAudioTrack() {
    return this.stream?.getAudioTracks()?.[0] || null;
  }
}
