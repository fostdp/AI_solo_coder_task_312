class AudioVisualizer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    
    this.audioContext = null;
    this.analyser = null;
    this.source = null;
    this.stream = null;
    
    this.fftSize = 1024;
    this.smoothing = 0.8;
    this.vizMode = 'bars';
    this.rotationSpeed = 0.5;
    this.viewAngle = 30;
    this.autoRotate = true;
    
    this.rotationY = 0;
    this.rotationX = 0;
    this.zoom = 1;
    
    this.isRunning = false;
    this.animationId = null;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    this.setupMouseControls();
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

  setupMouseControls() {
    this.canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.autoRotate = false;
    });
    
    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      
      const deltaX = e.clientX - this.lastMouseX;
      const deltaY = e.clientY - this.lastMouseY;
      
      this.rotationY += deltaX * 0.01;
      this.rotationX += deltaY * 0.01;
      this.rotationX = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, this.rotationX));
      
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });
    
    this.canvas.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
    
    this.canvas.addEventListener('mouseleave', () => {
      this.isDragging = false;
    });
    
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      this.zoom = Math.max(0.3, Math.min(3, this.zoom * delta));
    });
    
    this.canvas.addEventListener('dblclick', () => {
      this.autoRotate = true;
    });
  }

  async start() {
    if (this.isRunning) return;
    
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      this.analyser = this.audioContext.createAnalyser();
      this.source = this.audioContext.createMediaStreamSource(this.stream);
      
      this.analyser.fftSize = this.fftSize;
      this.analyser.smoothingTimeConstant = this.smoothing;
      
      this.source.connect(this.analyser);
      
      this.isRunning = true;
      this.animate();
      
      return true;
    } catch (err) {
      console.error('3D可视化启动失败:', err);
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
    
    this.clearCanvas();
  }

  updateFFTSize(size) {
    this.fftSize = size;
    if (this.analyser) {
      this.analyser.fftSize = size;
    }
  }

  updateSmoothing(value) {
    this.smoothing = value;
    if (this.analyser) {
      this.analyser.smoothingTimeConstant = value;
    }
  }

  setMode(mode) {
    this.vizMode = mode;
  }

  setRotationSpeed(speed) {
    this.rotationSpeed = speed;
  }

  setViewAngle(angle) {
    this.viewAngle = angle;
  }

  resetCamera() {
    this.rotationY = 0;
    this.rotationX = 0;
    this.zoom = 1;
    this.autoRotate = true;
  }

  clearCanvas() {
    this.ctx.fillStyle = 'rgba(5, 5, 20, 1)';
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  animate() {
    if (!this.isRunning) return;
    
    this.animationId = requestAnimationFrame(() => this.animate());
    
    if (this.autoRotate && !this.isDragging) {
      this.rotationY += 0.005 * this.rotationSpeed;
    }
    
    if (this.analyser) {
      const bufferLength = this.analyser.frequencyBinCount;
      const freqData = new Uint8Array(bufferLength);
      const timeData = new Uint8Array(bufferLength);
      this.analyser.getByteFrequencyData(freqData);
      this.analyser.getByteTimeDomainData(timeData);
      
      this.clearCanvas();
      
      if (this.vizMode === 'bars') {
        this.draw3DBars(freqData);
      } else if (this.vizMode === 'surface') {
        this.draw3DSurface(freqData, timeData);
      } else if (this.vizMode === 'spiral') {
        this.draw3DSpiral(freqData, timeData);
      }
    } else {
      this.clearCanvas();
      this.drawPlaceholder();
    }
  }

  project(x, y, z) {
    const cosX = Math.cos(this.rotationX);
    const sinX = Math.sin(this.rotationX);
    const cosY = Math.cos(this.rotationY);
    const sinY = Math.sin(this.rotationY);
    
    let x1 = x * cosY - z * sinY;
    let z1 = x * sinY + z * cosY;
    
    let y1 = y * cosX - z1 * sinX;
    let z2 = y * sinX + z1 * cosX;
    
    const perspective = 800;
    const scale = perspective / (perspective + z2 * this.zoom);
    
    return {
      x: this.width / 2 + x1 * scale * this.zoom,
      y: this.height / 2 + y1 * scale * this.zoom,
      z: z2,
      scale: scale * this.zoom
    };
  }

  draw3DBars(freqData) {
    const barCount = 32;
    const barWidth = 20;
    const spacing = 12;
    const maxHeight = 150;
    
    const samplesPerBar = Math.floor(freqData.length / barCount);
    
    const bars = [];
    
    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      for (let j = 0; j < samplesPerBar; j++) {
        sum += freqData[Math.min(i * samplesPerBar + j, freqData.length - 1)];
      }
      bars.push({
        value: sum / samplesPerBar,
        angle: (i / barCount) * Math.PI * 2
      });
    }
    
    const faces = [];
    
    for (let i = 0; i < barCount; i++) {
      const bar = bars[i];
      const height = (bar.value / 255) * maxHeight;
      const angle = bar.angle;
      const radius = 200;
      
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      
      const corners = [
        { x: x - barWidth/2, y: 0, z: z - spacing/2 },
        { x: x + barWidth/2, y: 0, z: z - spacing/2 },
        { x: x + barWidth/2, y: 0, z: z + spacing/2 },
        { x: x - barWidth/2, y: 0, z: z + spacing/2 },
        { x: x - barWidth/2, y: -height, z: z - spacing/2 },
        { x: x + barWidth/2, y: -height, z: z - spacing/2 },
        { x: x + barWidth/2, y: -height, z: z + spacing/2 },
        { x: x - barWidth/2, y: -height, z: z + spacing/2 }
      ];
      
      const projected = corners.map(c => this.project(c.x, c.y, c.z));
      
      const hue = (i / barCount) * 360;
      const lightness = 40 + (bar.value / 255) * 30;
      
      const faceData = [
        { points: [projected[4], projected[5], projected[6], projected[7]], z: (projected[4].z + projected[7].z) / 2, color: `hsla(${hue}, 90%, ${lightness}%, 0.9)` },
        { points: [projected[0], projected[1], projected[5], projected[4]], z: (projected[0].z + projected[1].z) / 2, color: `hsla(${hue}, 90%, ${lightness - 10}%, 0.8)` },
        { points: [projected[2], projected[3], projected[7], projected[6]], z: (projected[2].z + projected[3].z) / 2, color: `hsla(${hue}, 90%, ${lightness - 15}%, 0.8)` },
        { points: [projected[1], projected[2], projected[6], projected[5]], z: (projected[1].z + projected[2].z) / 2, color: `hsla(${hue}, 90%, ${lightness + 5}%, 0.9)` },
        { points: [projected[3], projected[0], projected[4], projected[7]], z: (projected[3].z + projected[0].z) / 2, color: `hsla(${hue}, 90%, ${lightness - 5}%, 0.7)` }
      ];
      
      faces.push(...faceData);
    }
    
    faces.sort((a, b) => b.z - a.z);
    
    faces.forEach(face => {
      if (face.points && face.points.length >= 3) {
        this.ctx.beginPath();
        this.ctx.moveTo(face.points[0].x, face.points[0].y);
        for (let i = 1; i < face.points.length; i++) {
          this.ctx.lineTo(face.points[i].x, face.points[i].y);
        }
        this.ctx.closePath();
        this.ctx.fillStyle = face.color;
        this.ctx.fill();
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
      }
    });
    
    this.drawAxes();
  }

  draw3DSurface(freqData, timeData) {
    const gridSize = 40;
    const spacing = 15;
    
    const vertices = [];
    const faces = [];
    
    for (let i = 0; i < gridSize; i++) {
      const freqIndex = Math.floor((i / gridSize) * freqData.length);
      const freqValue = freqData[freqIndex] / 255;
      
      for (let j = 0; j < gridSize; j++) {
        const timeIndex = Math.floor((j / gridSize) * timeData.length);
        const timeValue = (timeData[timeIndex] - 128) / 128;
        
        const x = (i - gridSize / 2) * spacing;
        const z = (j - gridSize / 2) * spacing;
        
        const wave = Math.sin(i * 0.3 + this.rotationY * 2) * Math.cos(j * 0.3 + this.rotationX * 2);
        const y = -(freqValue * 100 + timeValue * 30 + wave * 20);
        
        vertices.push({ x, y, z });
      }
    }
    
    for (let i = 0; i < gridSize - 1; i++) {
      for (let j = 0; j < gridSize - 1; j++) {
        const idx00 = i * gridSize + j;
        const idx10 = (i + 1) * gridSize + j;
        const idx01 = i * gridSize + (j + 1);
        const idx11 = (i + 1) * gridSize + (j + 1);
        
        const avgY = (vertices[idx00].y + vertices[idx10].y + vertices[idx01].y + vertices[idx11].y) / 4;
        const height = Math.abs(avgY);
        
        const hue = (i / gridSize) * 360 + (j / gridSize) * 60;
        const lightness = 30 + (height / 150) * 40;
        
        faces.push({
          vertices: [vertices[idx00], vertices[idx10], vertices[idx11], vertices[idx01]],
          z: (vertices[idx00].z + vertices[idx11].z) / 2,
          color: `hsla(${hue % 360}, 80%, ${lightness}%, 0.7)`
        });
      }
    }
    
    faces.sort((a, b) => b.z - a.z);
    
    faces.forEach(face => {
      const projected = face.vertices.map(v => this.project(v.x, v.y, v.z));
      
      this.ctx.beginPath();
      this.ctx.moveTo(projected[0].x, projected[0].y);
      for (let i = 1; i < projected.length; i++) {
        this.ctx.lineTo(projected[i].x, projected[i].y);
      }
      this.ctx.closePath();
      this.ctx.fillStyle = face.color;
      this.ctx.fill();
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      this.ctx.lineWidth = 0.5;
      this.ctx.stroke();
    });
    
    this.drawAxes();
  }

  draw3DSpiral(freqData, timeData) {
    const coils = 4;
    const pointsPerCoil = 40;
    const totalPoints = coils * pointsPerCoil;
    const radius = 150;
    const height = 300;
    
    const spiralPoints = [];
    
    for (let i = 0; i < totalPoints; i++) {
      const angle = (i / pointsPerCoil) * Math.PI * 2;
      const progress = i / totalPoints;
      
      const freqIndex = Math.floor(progress * freqData.length);
      const freqValue = freqData[Math.min(freqIndex, freqData.length - 1)] / 255;
      
      const timeIndex = Math.floor((i % pointsPerCoil) / pointsPerCoil * timeData.length);
      const timeValue = (timeData[timeIndex] - 128) / 128;
      
      const offset = freqValue * 50 + timeValue * 20;
      
      const x = Math.cos(angle + this.rotationY * 0.5) * (radius + offset);
      const y = -(progress - 0.5) * height;
      const z = Math.sin(angle + this.rotationY * 0.5) * (radius + offset);
      
      spiralPoints.push({
        x, y, z,
        color: `hsl(${progress * 360}, 90%, ${50 + freqValue * 30}%)`,
        size: 2 + freqValue * 6
      });
    }
    
    for (let i = 0; i < spiralPoints.length - 1; i++) {
      const p1 = spiralPoints[i];
      const p2 = spiralPoints[i + 1];
      
      const proj1 = this.project(p1.x, p1.y, p1.z);
      const proj2 = this.project(p2.x, p2.y, p2.z);
      
      if (proj1.z > -700 && proj2.z > -700) {
        this.ctx.beginPath();
        this.ctx.moveTo(proj1.x, proj1.y);
        this.ctx.lineTo(proj2.x, proj2.y);
        this.ctx.strokeStyle = p1.color;
        this.ctx.lineWidth = p1.size * 0.5;
        this.ctx.globalAlpha = 0.8;
        this.ctx.stroke();
      }
    }
    
    this.ctx.globalAlpha = 1;
    
    for (const point of spiralPoints) {
      const projected = this.project(point.x, point.y, point.z);
      
      if (projected.z > -700) {
        this.ctx.beginPath();
        this.ctx.arc(projected.x, projected.y, point.size * projected.scale, 0, Math.PI * 2);
        this.ctx.fillStyle = point.color;
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(projected.x, projected.y, point.size * projected.scale * 1.5, 0, Math.PI * 2);
        this.ctx.fillStyle = point.color;
        this.ctx.globalAlpha = 0.3;
        this.ctx.fill();
        this.ctx.globalAlpha = 1;
      }
    }
    
    this.drawAxes();
  }

  drawAxes() {
    const origin = this.project(0, 0, 0);
    
    const xEnd = this.project(80, 0, 0);
    this.ctx.beginPath();
    this.ctx.moveTo(origin.x, origin.y);
    this.ctx.lineTo(xEnd.x, xEnd.y);
    this.ctx.strokeStyle = 'rgba(255, 100, 100, 0.5)';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();
    
    const yEnd = this.project(0, -80, 0);
    this.ctx.beginPath();
    this.ctx.moveTo(origin.x, origin.y);
    this.ctx.lineTo(yEnd.x, yEnd.y);
    this.ctx.strokeStyle = 'rgba(100, 255, 100, 0.5)';
    this.ctx.stroke();
    
    const zEnd = this.project(0, 0, 80);
    this.ctx.beginPath();
    this.ctx.moveTo(origin.x, origin.y);
    this.ctx.lineTo(zEnd.x, zEnd.y);
    this.ctx.strokeStyle = 'rgba(100, 100, 255, 0.5)';
    this.ctx.stroke();
  }

  drawPlaceholder() {
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    this.ctx.font = '20px sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('点击"开始3D可视化"使用麦克风', this.width / 2, this.height / 2);
    
    this.ctx.font = '14px sans-serif';
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    this.ctx.fillText('拖拽旋转 · 滚轮缩放 · 双击重置', this.width / 2, this.height / 2 + 30);
  }
}

window.AudioVisualizer3D = AudioVisualizer3D;
