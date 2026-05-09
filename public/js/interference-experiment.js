class InterferenceExperiment {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audioContext = null;
    this.oscillator1 = null;
    this.oscillator2 = null;
    this.gain1 = null;
    this.gain2 = null;
    
    this.freq1 = 440;
    this.freq2 = 550;
    this.amp1 = 0.5;
    this.amp2 = 0.5;
    this.speakerDistance = 300;
    this.displayMode = 'waves';
    
    this.isRunning = false;
    this.animationId = null;
    this.time = 0;
    
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  async start() {
    if (this.isRunning) return;
    
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      this.oscillator1 = this.audioContext.createOscillator();
      this.oscillator2 = this.audioContext.createOscillator();
      
      this.gain1 = this.audioContext.createGain();
      this.gain2 = this.audioContext.createGain();
      
      const panner1 = this.audioContext.createStereoPanner();
      const panner2 = this.audioContext.createStereoPanner();
      
      panner1.pan.value = -0.8;
      panner2.pan.value = 0.8;
      
      this.oscillator1.type = 'sine';
      this.oscillator2.type = 'sine';
      this.oscillator1.frequency.value = this.freq1;
      this.oscillator2.frequency.value = this.freq2;
      
      this.gain1.gain.value = this.amp1 * 0.3;
      this.gain2.gain.value = this.amp2 * 0.3;
      
      this.oscillator1.connect(this.gain1);
      this.gain1.connect(panner1);
      panner1.connect(this.audioContext.destination);
      
      this.oscillator2.connect(this.gain2);
      this.gain2.connect(panner2);
      panner2.connect(this.audioContext.destination);
      
      this.oscillator1.start();
      this.oscillator2.start();
      
      this.isRunning = true;
      this.time = 0;
      this.animate();
      
      return true;
    } catch (err) {
      console.error('干涉实验启动失败:', err);
      throw err;
    }
  }

  stop() {
    this.isRunning = false;
    
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    
    if (this.oscillator1) {
      this.oscillator1.stop();
      this.oscillator1.disconnect();
    }
    if (this.oscillator2) {
      this.oscillator2.stop();
      this.oscillator2.disconnect();
    }
    
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    this.clearCanvas();
  }

  setFrequency1(freq) {
    this.freq1 = freq;
    if (this.oscillator1) {
      this.oscillator1.frequency.value = freq;
    }
  }

  setFrequency2(freq) {
    this.freq2 = freq;
    if (this.oscillator2) {
      this.oscillator2.frequency.value = freq;
    }
  }

  setAmplitude1(amp) {
    this.amp1 = amp;
    if (this.gain1) {
      this.gain1.gain.value = amp * 0.3;
    }
  }

  setAmplitude2(amp) {
    this.amp2 = amp;
    if (this.gain2) {
      this.gain2.gain.value = amp * 0.3;
    }
  }

  setSpeakerDistance(dist) {
    this.speakerDistance = dist;
  }

  setDisplayMode(mode) {
    this.displayMode = mode;
  }

  getInfo() {
    const beatFreq = Math.abs(this.freq1 - this.freq2);
    const avgFreq = (this.freq1 + this.freq2) / 2;
    return {
      freq1: this.freq1,
      freq2: this.freq2,
      beatFrequency: beatFreq,
      averageFrequency: avgFreq,
      wavelength: 343 / avgFreq,
      distance: this.speakerDistance
    };
  }

  clearCanvas() {
    this.ctx.fillStyle = 'rgba(10, 10, 30, 1)';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  animate() {
    if (!this.isRunning) return;
    
    this.animationId = requestAnimationFrame(() => this.animate());
    this.time += 0.05;
    
    if (this.displayMode === 'waves') {
      this.drawWaveInterference();
    } else if (this.displayMode === 'pressure') {
      this.drawPressureField();
    } else if (this.displayMode === '3d') {
      this.draw3DHeightMap();
    }
  }

  drawWaveInterference() {
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    
    this.ctx.fillStyle = 'rgba(10, 10, 30, 0.15)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    const speaker1X = centerX - this.speakerDistance / 2;
    const speaker2X = centerX + this.speakerDistance / 2;
    const speakerY = centerY;
    
    const maxRadius = Math.min(this.width, this.height) * 0.7;
    const numCircles = 20;
    
    const speed = 0.3;
    
    for (let i = 0; i < numCircles; i++) {
      const phase1 = (i / numCircles) * Math.PI * 4 + this.time * speed;
      const phase2 = (i / numCircles) * Math.PI * 4 + this.time * speed + Math.PI;
      
      const radius1 = (i / numCircles) * maxRadius;
      const radius2 = (i / numCircles) * maxRadius;
      
      const opacity = (1 - i / numCircles) * 0.6;
      const lineWidth = (1 - i / numCircles) * 2;
      
      this.ctx.beginPath();
      this.ctx.arc(speaker1X, speakerY, radius1, 0, Math.PI * 2);
      const hue1 = 200 + (this.freq1 / 1000) * 60;
      this.ctx.strokeStyle = `hsla(${hue1}, 80%, 60%, ${opacity * 0.3})`;
      this.ctx.lineWidth = lineWidth;
      this.ctx.stroke();
      
      this.ctx.beginPath();
      this.ctx.arc(speaker2X, speakerY, radius2, 0, Math.PI * 2);
      const hue2 = 340 + (this.freq2 / 1000) * 60;
      this.ctx.strokeStyle = `hsla(${hue2}, 80%, 60%, ${opacity * 0.3})`;
      this.ctx.lineWidth = lineWidth;
      this.ctx.stroke();
    }
    
    const step = 6;
    const imgData = this.ctx.getImageData(0, 0, this.width, this.height);
    const data = imgData.data;
    
    for (let y = 0; y < this.height; y += step) {
      for (let x = 0; x < this.width; x += step) {
        const dx1 = x - speaker1X;
        const dy1 = y - speakerY;
        const dx2 = x - speaker2X;
        const dy2 = y - speakerY;
        
        const dist1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
        const dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
        
        const waveSpeed = 50;
        const wave1 = Math.sin(dist1 * 0.02 - this.time * speed * waveSpeed + this.freq1 * 0.01);
        const wave2 = Math.sin(dist2 * 0.02 - this.time * speed * waveSpeed + this.freq2 * 0.01);
        
        const interference = this.amp1 * wave1 + this.amp2 * wave2;
        const normalized = (interference + 2) / 4;
        
        for (let dy = 0; dy < step && y + dy < this.height; dy++) {
          for (let dx = 0; dx < step && x + dx < this.width; dx++) {
            const idx = ((y + dy) * this.width + (x + dx)) * 4;
            
            if (normalized > 0.5) {
              const brightness = (normalized - 0.5) * 2;
              const beatEffect = Math.sin(this.time * Math.abs(this.freq1 - this.freq2) * 0.01) * 0.3 + 0.7;
              const intensity = brightness * brightness * beatEffect;
              
              data[idx] = Math.min(255, data[idx] + intensity * 150);
              data[idx + 1] = Math.min(255, data[idx + 1] + intensity * 200);
              data[idx + 2] = Math.min(255, data[idx + 2] + intensity * 255);
            } else if (normalized < 0.3) {
              const darkness = (0.3 - normalized) * 2;
              data[idx] = Math.max(0, data[idx] - darkness * 100);
              data[idx + 1] = Math.max(0, data[idx + 1] - darkness * 100);
              data[idx + 2] = Math.max(0, data[idx + 2] - darkness * 150);
            }
          }
        }
      }
    }
    
    this.ctx.putImageData(imgData, 0, 0);
    
    const speakerGlow = Math.sin(this.time * 5) * 0.3 + 0.7;
    
    this.ctx.fillStyle = `hsla(200, 80%, 60%, ${speakerGlow})`;
    this.ctx.beginPath();
    this.ctx.arc(speaker1X, speakerY, 12 + this.amp1 * 10, 0, Math.PI * 2);
    this.ctx.fill();
    
    this.ctx.fillStyle = `hsla(340, 80%, 60%, ${speakerGlow})`;
    this.ctx.beginPath();
    this.ctx.arc(speaker2X, speakerY, 12 + this.amp2 * 10, 0, Math.PI * 2);
    this.ctx.fill();
    
    this.ctx.fillStyle = '#fff';
    this.ctx.font = '12px sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(`L: ${this.freq1}Hz`, speaker1X, speakerY - 25);
    this.ctx.fillText(`R: ${this.freq2}Hz`, speaker2X, speakerY - 25);
  }

  drawPressureField() {
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const speaker1X = centerX - this.speakerDistance / 2;
    const speaker2X = centerX + this.speakerDistance / 2;
    const speakerY = centerY;
    
    const step = 4;
    const imgData = this.ctx.createImageData(this.width, this.height);
    const data = imgData.data;
    
    const speed = 0.3;
    
    for (let y = 0; y < this.height; y += step) {
      for (let x = 0; x < this.width; x += step) {
        const dx1 = x - speaker1X;
        const dy1 = y - speakerY;
        const dx2 = x - speaker2X;
        const dy2 = y - speakerY;
        
        const dist1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
        const dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
        
        const wave1 = Math.sin(dist1 * 0.03 - this.time * speed * 30 + this.freq1 * 0.005);
        const wave2 = Math.sin(dist2 * 0.03 - this.time * speed * 30 + this.freq2 * 0.005);
        
        const interference = this.amp1 * wave1 + this.amp2 * wave2;
        const normalized = (interference + 2) / 4;
        
        let r, g, b;
        if (normalized > 0.5) {
          const intensity = (normalized - 0.5) * 2;
          r = Math.floor(intensity * 100);
          g = Math.floor(intensity * 200);
          b = Math.floor(intensity * 255);
        } else {
          const intensity = (0.5 - normalized) * 2;
          r = Math.floor(intensity * 255);
          g = Math.floor(intensity * 50);
          b = Math.floor(intensity * 100);
        }
        
        for (let dy = 0; dy < step && y + dy < this.height; dy++) {
          for (let dx = 0; dx < step && x + dx < this.width; dx++) {
            const idx = ((y + dy) * this.width + (x + dx)) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
          }
        }
      }
    }
    
    this.ctx.putImageData(imgData, 0, 0);
    
    this.ctx.fillStyle = '#fff';
    this.ctx.fillRect(speaker1X - 8, speakerY - 8, 16, 16);
    this.ctx.fillRect(speaker2X - 8, speakerY - 8, 16, 16);
  }

  draw3DHeightMap() {
    this.ctx.fillStyle = 'rgba(10, 10, 30, 1)';
    this.ctx.fillRect(0, 0, this.width, this.height);
    
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const speaker1X = centerX - this.speakerDistance / 2;
    const speaker2X = centerX + this.speakerDistance / 2;
    const speakerY = centerY;
    
    const gridSize = 8;
    const cols = Math.floor(this.width / gridSize);
    const rows = Math.floor(this.height / gridSize);
    const speed = 0.3;
    
    const perspective = 300;
    const viewAngle = 0.4;
    
    for (let row = rows - 1; row >= 0; row--) {
      const y = row * gridSize;
      
      for (let col = 0; col < cols; col++) {
        const x = col * gridSize;
        
        const dx1 = x - speaker1X;
        const dy1 = y - speakerY;
        const dx2 = x - speaker2X;
        const dy2 = y - speakerY;
        
        const dist1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
        const dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
        
        const wave1 = Math.sin(dist1 * 0.03 - this.time * speed * 30 + this.freq1 * 0.005);
        const wave2 = Math.sin(dist2 * 0.03 - this.time * speed * 30 + this.freq2 * 0.005);
        
        const interference = this.amp1 * wave1 + this.amp2 * wave2;
        const height = interference * 50;
        
        const screenX = x;
        const screenY = y - height * Math.sin(viewAngle);
        
        let hue, lightness;
        if (interference > 0) {
          hue = 180 + interference * 40;
          lightness = 40 + interference * 25;
        } else {
          hue = 340 + interference * 20;
          lightness = 40 - interference * 20;
        }
        
        const opacity = 0.3 + (this.height - y) / this.height * 0.5;
        
        const barHeight = Math.abs(height) * 0.5;
        if (height > 0) {
          this.ctx.fillStyle = `hsla(${hue}, 80%, ${lightness}%, ${opacity})`;
          this.ctx.fillRect(screenX, screenY - barHeight, gridSize - 1, barHeight);
          
          this.ctx.fillStyle = `hsla(${hue}, 80%, ${lightness + 20}%, ${opacity})`;
          this.ctx.fillRect(screenX, screenY - barHeight, gridSize - 1, 2);
        } else {
          this.ctx.fillStyle = `hsla(${hue}, 70%, ${lightness}%, ${opacity * 0.6})`;
          this.ctx.fillRect(screenX, screenY, gridSize - 1, barHeight);
        }
      }
    }
    
    this.ctx.fillStyle = '#fff';
    this.ctx.beginPath();
    this.arc(speaker1X, speakerY, 10, 0, Math.PI * 2);
    this.arc(speaker2X, speakerY, 10, 0, Math.PI * 2);
    this.ctx.fill();
  }
}

window.InterferenceExperiment = InterferenceExperiment;
