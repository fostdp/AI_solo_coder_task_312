class AudioVisualizer {
  constructor(options) {
    this.audioContext = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRunning = false;
    this.isRecording = false;
    this.animationId = null;
    
    this.fftSize = options.fftSize || 1024;
    this.smoothing = options.smoothing || 0.8;
    
    this.waveformCanvas = options.waveformCanvas;
    this.spectrumCanvas = options.spectrumCanvas;
    this.interferenceCanvas = options.interferenceCanvas;
    
    this.waveformCtx = this.waveformCanvas.getContext('2d');
    this.spectrumCtx = this.spectrumCanvas.getContext('2d');
    this.interferenceCtx = this.interferenceCanvas.getContext('2d');
    
    this.resizeCanvases();
    window.addEventListener('resize', () => this.resizeCanvases());
    
    this.waveformData = [];
    
    this.lastFFTSize = this.fftSize;
    this.fftTransitionProgress = 1;
  }

  resizeCanvases() {
    const dpr = window.devicePixelRatio || 1;
    
    const waveformRect = this.waveformCanvas.getBoundingClientRect();
    this.waveformCanvas.width = waveformRect.width * dpr;
    this.waveformCanvas.height = waveformRect.height * dpr;
    this.waveformCtx.scale(dpr, dpr);
    
    const spectrumRect = this.spectrumCanvas.getBoundingClientRect();
    this.spectrumCanvas.width = spectrumRect.width * dpr;
    this.spectrumCanvas.height = spectrumRect.height * dpr;
    this.spectrumCtx.scale(dpr, dpr);
    
    const interferenceRect = this.interferenceCanvas.getBoundingClientRect();
    this.interferenceCanvas.width = interferenceRect.width * dpr;
    this.interferenceCanvas.height = interferenceRect.height * dpr;
    this.interferenceCtx.scale(dpr, dpr);
  }

  async start() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true,
        video: false
      });
      
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      this.analyser = this.audioContext.createAnalyser();
      this.source = this.audioContext.createMediaStreamSource(this.stream);
      
      this.updateFFTSize(this.fftSize);
      this.updateSmoothing(this.smoothing);
      
      this.source.connect(this.analyser);
      
      this.isRunning = true;
      this.animate();
      
      return true;
    } catch (err) {
      console.error('麦克风访问失败:', err);
      throw err;
    }
  }

  stop() {
    this.isRunning = false;
    
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    this.analyser = null;
    this.source = null;
    
    this.clearCanvases();
  }

  updateFFTSize(size) {
    if (size !== this.fftSize) {
      this.lastFFTSize = this.fftSize;
      this.fftSize = size;
      this.fftTransitionProgress = 0;
      if (this.analyser) {
        this.analyser.fftSize = size;
      }
    }
  }

  updateSmoothing(value) {
    this.smoothing = value;
    if (this.analyser) {
      this.analyser.smoothingTimeConstant = value;
    }
  }

  getAvailableFormats() {
    const formats = [];
    const candidates = [
      { mimeType: 'audio/webm;codecs=opus', label: 'WebM (Opus)', ext: 'webm' },
      { mimeType: 'audio/webm', label: 'WebM', ext: 'webm' },
      { mimeType: 'audio/ogg;codecs=opus', label: 'OGG (Opus)', ext: 'ogg' },
      { mimeType: 'audio/mp4', label: 'MP4', ext: 'mp4' },
      { mimeType: 'audio/wav', label: 'WAV (无压缩)', ext: 'wav' }
    ];
    
    for (const fmt of candidates) {
      if (MediaRecorder.isTypeSupported(fmt.mimeType)) {
        formats.push(fmt);
      }
    }
    
    if (formats.length === 0) {
      formats.push({ mimeType: '', label: '默认', ext: 'webm' });
    }
    
    return formats;
  }
  
  startRecording(format = null, bitrate = 64000) {
    if (!this.stream) return null;
    
    this.recordedChunks = [];
    this.currentFormat = format || this.getAvailableFormats()[0];
    
    const options = {};
    if (this.currentFormat.mimeType) {
      options.mimeType = this.currentFormat.mimeType;
    }
    options.audioBitsPerSecond = bitrate;
    options.videoBitsPerSecond = 0;
    
    try {
      this.mediaRecorder = new MediaRecorder(this.stream, options);
    } catch (err) {
      try {
        this.mediaRecorder = new MediaRecorder(this.stream, { mimeType: this.currentFormat.mimeType });
      } catch (err2) {
        this.mediaRecorder = new MediaRecorder(this.stream);
      }
    }
    
    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };
    
    this.mediaRecorder.start(100);
    this.isRecording = true;
    
    return this.mediaRecorder;
  }

  stopRecording() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) {
        resolve(null);
        return;
      }
      
      const format = this.currentFormat || this.getAvailableFormats()[0];
      
      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder.mimeType || format.mimeType || 'audio/webm';
        const blob = new Blob(this.recordedChunks, { type: mimeType });
        this.isRecording = false;
        this.mediaRecorder = null;
        resolve({ blob, format, mimeType });
      };
      
      this.mediaRecorder.stop();
    });
  }

  clearCanvases() {
    const dpr = window.devicePixelRatio || 1;
    
    const w1 = this.waveformCanvas.width / dpr;
    const h1 = this.waveformCanvas.height / dpr;
    this.waveformCtx.fillStyle = 'rgba(0, 0, 0, 1)';
    this.waveformCtx.fillRect(0, 0, w1, h1);
    
    const w2 = this.spectrumCanvas.width / dpr;
    const h2 = this.spectrumCanvas.height / dpr;
    this.spectrumCtx.fillStyle = 'rgba(0, 0, 0, 1)';
    this.spectrumCtx.fillRect(0, 0, w2, h2);
    
    const w3 = this.interferenceCanvas.width / dpr;
    const h3 = this.interferenceCanvas.height / dpr;
    this.interferenceCtx.fillStyle = 'rgba(10, 10, 30, 1)';
    this.interferenceCtx.fillRect(0, 0, w3, h3);
  }

  animate() {
    if (!this.isRunning) return;
    
    this.animationId = requestAnimationFrame(() => this.animate());
    
    this.drawWaveform();
    this.drawSpectrum();
    this.drawInterference();
  }

  drawWaveform() {
    if (!this.analyser) return;
    
    if (this.fftTransitionProgress < 1) {
      this.fftTransitionProgress = Math.min(1, this.fftTransitionProgress + 0.15);
    }
    
    const dpr = window.devicePixelRatio || 1;
    const width = this.waveformCanvas.width / dpr;
    const height = this.waveformCanvas.height / dpr;
    
    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteTimeDomainData(dataArray);
    
    this.waveformCtx.globalAlpha = this.fftTransitionProgress;
    this.waveformCtx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    this.waveformCtx.fillRect(0, 0, width, height);
    this.waveformCtx.globalAlpha = 1;
    
    this.waveformCtx.lineWidth = 2;
    const gradient = this.waveformCtx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, '#e94560');
    gradient.addColorStop(0.25, '#f39c12');
    gradient.addColorStop(0.5, '#2ecc71');
    gradient.addColorStop(0.75, '#3498db');
    gradient.addColorStop(1, '#9b59b6');
    this.waveformCtx.strokeStyle = gradient;
    
    this.waveformCtx.beginPath();
    
    const sliceWidth = width / bufferLength;
    let x = 0;
    
    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * height) / 2;
      
      if (i === 0) {
        this.waveformCtx.moveTo(x, y);
      } else {
        this.waveformCtx.lineTo(x, y);
      }
      
      x += sliceWidth;
    }
    
    this.waveformCtx.lineTo(width, height / 2);
    this.waveformCtx.stroke();
  }

  drawSpectrum() {
    if (!this.analyser) return;
    
    const dpr = window.devicePixelRatio || 1;
    const width = this.spectrumCanvas.width / dpr;
    const height = this.spectrumCanvas.height / dpr;
    
    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(dataArray);
    
    this.spectrumCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.spectrumCtx.fillRect(0, 0, width, height);
    
    const barCount = 64;
    const barWidth = width / barCount;
    const samplesPerBar = Math.max(1, Math.floor(bufferLength / barCount));
    
    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      for (let j = 0; j < samplesPerBar; j++) {
        const idx = Math.min(i * samplesPerBar + j, bufferLength - 1);
        sum += dataArray[idx];
      }
      const value = sum / samplesPerBar;
      
      const barHeight = (value / 255) * height * 0.9;
      const x = i * barWidth;
      const y = height - barHeight;
      
      const gradient = this.spectrumCtx.createLinearGradient(x, height, x, y);
      const hue = (i / barCount) * 360;
      gradient.addColorStop(0, `hsl(${hue}, 100%, 50%)`);
      gradient.addColorStop(1, `hsl(${hue}, 100%, 70%)`);
      
      this.spectrumCtx.fillStyle = gradient;
      this.spectrumCtx.fillRect(x + 1, y, barWidth - 2, barHeight);
      
      this.spectrumCtx.fillStyle = `hsla(${hue}, 100%, 80%, 0.5)`;
      this.spectrumCtx.fillRect(x + 1, height + 5, barWidth - 2, barHeight * 0.3);
    }
  }

  drawInterference() {
    if (!this.analyser) return;
    
    const dpr = window.devicePixelRatio || 1;
    const width = this.interferenceCanvas.width / dpr;
    const height = this.interferenceCanvas.height / dpr;
    
    const bufferLength = this.analyser.frequencyBinCount;
    const freqData = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(freqData);
    
    const timeData = new Uint8Array(bufferLength);
    this.analyser.getByteTimeDomainData(timeData);
    
    const lowFreq = freqData.slice(0, Math.floor(bufferLength * 0.1)).reduce((a, b) => a + b, 0) / (bufferLength * 0.1);
    const midFreq = freqData.slice(Math.floor(bufferLength * 0.1), Math.floor(bufferLength * 0.5)).reduce((a, b) => a + b, 0) / (bufferLength * 0.4);
    const highFreq = freqData.slice(Math.floor(bufferLength * 0.5)).reduce((a, b) => a + b, 0) / (bufferLength * 0.5);
    
    const wave1 = timeData[0] / 255;
    const wave2 = timeData[Math.floor(bufferLength * 0.25)] / 255;
    
    this.interferenceCtx.fillStyle = 'rgba(10, 10, 30, 0.6)';
    this.interferenceCtx.fillRect(0, 0, width, height);
    
    const centerX1 = width * 0.3;
    const centerY1 = height * 0.5;
    const centerX2 = width * 0.7;
    const centerY2 = height * 0.5;
    
    const maxRadius = Math.min(width, height) * 0.6;
    const numCircles = Math.floor((lowFreq / 255) * 30) + 10;
    const speed = (midFreq / 255) * 0.02 + 0.005;
    
    const time = Date.now() * speed;
    
    for (let i = 0; i < numCircles; i++) {
      const phase1 = (i / numCircles) * Math.PI * 2 + time;
      const phase2 = (i / numCircles) * Math.PI * 2 - time + Math.PI;
      
      const opacity = 0.3 * (1 - i / numCircles);
      const lineWidth = 2 * (1 - i / numCircles);
      
      const radius1 = (i / numCircles) * maxRadius + (wave1 - 0.5) * 20;
      const radius2 = (i / numCircles) * maxRadius + (wave2 - 0.5) * 20;
      
      this.interferenceCtx.beginPath();
      this.interferenceCtx.arc(centerX1, centerY1, radius1, 0, Math.PI * 2);
      const hue1 = (lowFreq / 255) * 120 + 200;
      this.interferenceCtx.strokeStyle = `hsla(${hue1}, 80%, 60%, ${opacity})`;
      this.interferenceCtx.lineWidth = lineWidth;
      this.interferenceCtx.stroke();
      
      this.interferenceCtx.beginPath();
      this.interferenceCtx.arc(centerX2, centerY2, radius2, 0, Math.PI * 2);
      const hue2 = (highFreq / 255) * 120 + 0;
      this.interferenceCtx.strokeStyle = `hsla(${hue2}, 80%, 60%, ${opacity})`;
      this.interferenceCtx.lineWidth = lineWidth;
      this.interferenceCtx.stroke();
    }
    
    const imgData = this.interferenceCtx.getImageData(0, 0, width, height);
    const data = imgData.data;
    
    const intensity = (midFreq / 255) * 2;
    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        const dx1 = x - centerX1;
        const dy1 = y - centerY1;
        const dx2 = x - centerX2;
        const dy2 = y - centerY2;
        
        const dist1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
        const dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
        
        const interference = Math.sin(dist1 * 0.05 + time) + Math.sin(dist2 * 0.05 - time);
        const normalizedInterference = (interference + 2) / 4;
        
        if (normalizedInterference > 0.5) {
          const idx = (Math.floor(y) * width + Math.floor(x)) * 4;
          const brightness = (normalizedInterference - 0.5) * 2 * intensity;
          data[idx] = Math.min(255, data[idx] + brightness * 100);
          data[idx + 1] = Math.min(255, data[idx + 1] + brightness * 200);
          data[idx + 2] = Math.min(255, data[idx + 2] + brightness * 255);
        }
      }
    }
    
    this.interferenceCtx.putImageData(imgData, 0, 0);
    
    const avgFreq = (lowFreq + midFreq + highFreq) / 3;
    this.interferenceCtx.fillStyle = `rgba(255, 255, 255, ${avgFreq / 510})`;
    this.interferenceCtx.beginPath();
    this.interferenceCtx.arc(centerX1, centerY1, 8 + wave1 * 10, 0, Math.PI * 2);
    this.interferenceCtx.fill();
    
    this.interferenceCtx.beginPath();
    this.interferenceCtx.arc(centerX2, centerY2, 8 + wave2 * 10, 0, Math.PI * 2);
    this.interferenceCtx.fill();
  }
}

window.AudioVisualizer = AudioVisualizer;
