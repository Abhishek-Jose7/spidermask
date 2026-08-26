// Studio-Grade Video Recorder & High-Res Snapshot Exporter

export class VideoRecorder {
  constructor(canvasElement, cameraManager) {
    this.canvas = canvasElement;
    this.cameraManager = cameraManager;

    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;
    this.isPaused = false;

    this.startTime = 0;
    this.elapsedTime = 0;
    this.timerInterval = null;

    this.onTick = null;
    this.onStateChange = null;
  }

  getSupportedMimeType() {
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/mp4;codecs=avc1,mp4a',
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4'
    ];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return 'video/webm';
  }

  async start() {
    if (this.isRecording) return;

    this.recordedChunks = [];

    // 1. Get 60fps high quality stream from WebGL canvas
    const canvasStream = this.canvas.captureStream(60);

    // 2. Add microphone audio track if available
    const audioTrack = this.cameraManager?.getAudioTrack();
    if (audioTrack) {
      canvasStream.addTrack(audioTrack);
    }

    const mimeType = this.getSupportedMimeType();
    
    // Set 12 Mbps video bitrate for studio quality
    const options = {
      mimeType,
      videoBitsPerSecond: 12_000_000,
      audioBitsPerSecond: 192_000
    };

    try {
      this.mediaRecorder = new MediaRecorder(canvasStream, options);
    } catch (err) {
      console.warn('High bitrate MediaRecorder failed, using default options:', err);
      this.mediaRecorder = new MediaRecorder(canvasStream);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    // Request data chunk every 500ms
    this.mediaRecorder.start(500);
    this.isRecording = true;
    this.isPaused = false;
    this.startTime = Date.now();
    this.elapsedTime = 0;

    this.startTimer();
    this.notifyStateChange('recording');
  }

  pause() {
    if (!this.isRecording || this.isPaused) return;
    this.mediaRecorder.pause();
    this.isPaused = true;
    this.stopTimer();
    this.notifyStateChange('paused');
  }

  resume() {
    if (!this.isRecording || !this.isPaused) return;
    this.mediaRecorder.resume();
    this.isPaused = false;
    this.startTimer();
    this.notifyStateChange('recording');
  }

  async stop() {
    if (!this.isRecording) return null;

    return new Promise((resolve) => {
      this.stopTimer();

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder.mimeType || 'video/webm';
        const blob = new Blob(this.recordedChunks, { type: mimeType });
        const videoUrl = URL.createObjectURL(blob);

        const duration = this.elapsedTime;
        const sizeMB = (blob.size / (1024 * 1024)).toFixed(2);

        this.isRecording = false;
        this.isPaused = false;
        this.notifyStateChange('idle');

        resolve({
          blob,
          url: videoUrl,
          duration,
          formattedDuration: this.formatTime(duration),
          sizeMB,
          mimeType,
          filename: `SpiderMan_Mask_Capture_${this.getTimestamp()}.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`
        });
      };

      this.mediaRecorder.stop();
    });
  }

  startTimer() {
    this.stopTimer();
    const startTick = Date.now() - (this.elapsedTime * 1000);

    this.timerInterval = setInterval(() => {
      this.elapsedTime = Math.floor((Date.now() - startTick) / 1000);
      if (this.onTick) {
        this.onTick(this.elapsedTime, this.formatTime(this.elapsedTime));
      }
    }, 250);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  getTimestamp() {
    const now = new Date();
    const yr = now.getFullYear();
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    const da = String(now.getDate()).padStart(2, '0');
    const hr = String(now.getHours()).padStart(2, '0');
    const mi = String(now.getMinutes()).padStart(2, '0');
    const se = String(now.getSeconds()).padStart(2, '0');
    return `${yr}${mo}${da}_${hr}${mi}${se}`;
  }

  notifyStateChange(state) {
    if (this.onStateChange) {
      this.onStateChange(state);
    }
  }

  takeSnapshot() {
    try {
      const dataUrl = this.canvas.toDataURL('image/png', 1.0);
      const filename = `SpiderMan_Photo_${this.getTimestamp()}.png`;
      return {
        dataUrl,
        filename
      };
    } catch (e) {
      console.error('Snapshot failed:', e);
      return null;
    }
  }

  downloadFile(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async shareFile(blob, filename) {
    if (navigator.canShare && navigator.canShare({ files: [new File([blob], filename, { type: blob.type })] })) {
      try {
        const file = new File([blob], filename, { type: blob.type });
        await navigator.share({
          title: 'Spider-Man AR Mask Capture',
          text: 'Check out my Spider-Man PS4 Mask video!',
          files: [file]
        });
        return true;
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('Share failed:', err);
        }
      }
    }
    // Fallback to download
    const url = URL.createObjectURL(blob);
    this.downloadFile(url, filename);
    return false;
  }
}
