document.addEventListener('DOMContentLoaded', () => {
  const waveformCanvas = document.getElementById('waveformCanvas');
  const spectrumCanvas = document.getElementById('spectrumCanvas');
  const interferenceCanvas = document.getElementById('interferenceCanvas');
  const interferenceExpCanvas = document.getElementById('interferenceExpCanvas');
  const canvas3d = document.getElementById('canvas3d');
  const controlsDiv = document.querySelector('.controls');
  
  const modeTabs = document.querySelectorAll('.mode-tab');
  const panels = {
    visualization: document.getElementById('visualizationPanel'),
    interference: document.getElementById('interferencePanel'),
    '3d': document.getElementById('panel3d'),
    gallery: document.getElementById('galleryPanel')
  };
  
  const visualizer = new AudioVisualizer({
    waveformCanvas,
    spectrumCanvas,
    interferenceCanvas,
    fftSize: 1024,
    smoothing: 0.8
  });
  
  let interferenceExp = null;
  if (interferenceExpCanvas) {
    interferenceExp = new InterferenceExperiment(interferenceExpCanvas);
  }
  
  let visualizer3d = null;
  if (canvas3d) {
    visualizer3d = new AudioVisualizer3D(canvas3d);
  }
  
  const gallery = new GalleryManager();
  
  let presets = [];
  let availableFormats = [];
  
  modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.mode;
      
      modeTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      Object.keys(panels).forEach(key => {
        if (panels[key]) {
          panels[key].style.display = key === mode ? 'block' : 'none';
        }
      });
      
      if (mode === 'visualization' && !visualizer.isRunning) {
        visualizer.clearCanvases();
      }
      
      if (mode === 'interference' && interferenceExp) {
        setTimeout(() => interferenceExp.resizeCanvas(), 50);
      }
      
      if (mode === '3d' && visualizer3d) {
        setTimeout(() => visualizer3d.resizeCanvas(), 50);
        if (!visualizer3d.isRunning) {
          visualizer3d.clearCanvas();
          visualizer3d.drawPlaceholder();
        }
      }
      
      if (mode === 'gallery') {
        loadGallery();
      }
    });
  });
  
  function showStatusMessage(message, type = 'info') {
    removeStatusMessage();
    
    const msgDiv = document.createElement('div');
    msgDiv.className = `status-message ${type}`;
    msgDiv.innerHTML = `
      <button class="status-close" onclick="this.parentElement.remove()">&times;</button>
      ${message}
    `;
    
    if (controlsDiv) {
      controlsDiv.insertBefore(msgDiv, controlsDiv.firstChild);
    }
    
    if (type !== 'error') {
      setTimeout(() => {
        if (msgDiv.parentNode) {
          msgDiv.remove();
        }
      }, 5000);
    }
  }
  
  function removeStatusMessage() {
    const existing = document.querySelector('.status-message');
    if (existing) {
      existing.remove();
    }
  }
  
  function initRecordingFormats() {
    try {
      availableFormats = visualizer.getAvailableFormats();
      const recordFormatSelect = document.getElementById('recordFormat');
      if (recordFormatSelect) {
        recordFormatSelect.innerHTML = '';
        
        availableFormats.forEach((format, index) => {
          const option = document.createElement('option');
          option.value = index;
          option.textContent = format.label;
          option.dataset.mimeType = format.mimeType;
          option.dataset.ext = format.ext;
          recordFormatSelect.appendChild(option);
        });
      }
    } catch (err) {
      console.error('无法获取录音格式:', err);
    }
  }
  
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const recordBtn = document.getElementById('recordBtn');
  const stopRecordBtn = document.getElementById('stopRecordBtn');
  const fftSizeSlider = document.getElementById('fftSize');
  const smoothingSlider = document.getElementById('smoothing');
  const fftSizeValue = document.getElementById('fftSizeValue');
  const smoothingValue = document.getElementById('smoothingValue');
  const presetNameInput = document.getElementById('presetName');
  const savePresetBtn = document.getElementById('savePresetBtn');
  const presetSelect = document.getElementById('presetSelect');
  const deletePresetBtn = document.getElementById('deletePresetBtn');
  const recordingsList = document.getElementById('recordingsList');
  const bitrateSlider = document.getElementById('recordBitrate');
  const bitrateValue = document.getElementById('bitrateValue');
  
  if (bitrateSlider) {
    bitrateSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      if (bitrateValue) bitrateValue.textContent = value;
    });
  }
  
  if (fftSizeSlider) {
    fftSizeSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      if (fftSizeValue) fftSizeValue.textContent = value;
      visualizer.updateFFTSize(value);
    });
  }
  
  if (smoothingSlider) {
    smoothingSlider.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      if (smoothingValue) smoothingValue.textContent = value.toFixed(2);
      visualizer.updateSmoothing(value);
    });
  }
  
  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      removeStatusMessage();
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showStatusMessage('您的浏览器不支持访问麦克风。请使用最新版本的 Chrome、Firefox 或 Edge 浏览器。', 'error');
        return;
      }
      
      try {
        const isLocalhost = window.location.hostname === 'localhost' || 
                           window.location.hostname === '127.0.0.1' ||
                           window.location.protocol === 'https:';
        
        if (!isLocalhost) {
          showStatusMessage('警告: 麦克风访问需要 HTTPS 或 localhost 环境。当前页面可能无法访问麦克风。', 'warning');
        }
        
        await visualizer.start();
        removeStatusMessage();
        if (startBtn) startBtn.disabled = true;
        if (stopBtn) stopBtn.disabled = false;
        if (recordBtn) recordBtn.disabled = false;
        initRecordingFormats();
      } catch (err) {
        console.error('麦克风访问失败:', err);
        
        let errorMessage = '';
        let errorType = 'error';
        
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          errorMessage = `
            <strong>麦克风权限被拒绝</strong><br>
            请在浏览器地址栏点击 🔒 或 ⚠️ 图标，允许网站访问麦克风，然后刷新页面重试。<br>
            <em>由于权限被拒绝，可视化功能将无法使用。</em>
          `;
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          errorMessage = '未检测到麦克风设备。请连接麦克风后重试。';
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          errorMessage = '麦克风被其他应用占用。请关闭其他使用麦克风的应用后重试。';
        } else if (err.name === 'SecurityError') {
          errorMessage = `
            <strong>安全限制</strong><br>
            麦克风访问需要 HTTPS 连接或 localhost 环境。<br>
            当前地址: ${window.location.href}
          `;
        } else {
          errorMessage = `无法访问麦克风: ${err.message}<br>请检查浏览器设置并重试。`;
        }
        
        showStatusMessage(errorMessage, errorType);
        
        if (startBtn) startBtn.disabled = false;
        if (stopBtn) stopBtn.disabled = true;
        if (recordBtn) recordBtn.disabled = true;
      }
    });
  }
  
  if (stopBtn) {
    stopBtn.addEventListener('click', () => {
      if (visualizer.isRecording) {
        stopRecordingAndUpload();
      }
      visualizer.stop();
      if (startBtn) startBtn.disabled = false;
      if (stopBtn) stopBtn.disabled = true;
      if (recordBtn) recordBtn.disabled = true;
      if (stopRecordBtn) stopRecordBtn.disabled = true;
      removeStatusMessage();
    });
  }
  
  if (recordBtn) {
    recordBtn.addEventListener('click', () => {
      const recordFormatSelect = document.getElementById('recordFormat');
      const formatIndex = recordFormatSelect ? parseInt(recordFormatSelect.value) : 0;
      const selectedFormat = availableFormats[formatIndex] || availableFormats[0];
      const bitrate = bitrateSlider ? parseInt(bitrateSlider.value) * 1000 : 64000;
      
      visualizer.startRecording(selectedFormat, bitrate);
      if (recordBtn) {
        recordBtn.disabled = true;
        recordBtn.textContent = '🔴 录制中...';
      }
      if (stopRecordBtn) stopRecordBtn.disabled = false;
      const recordFormatSelectEl = document.getElementById('recordFormat');
      if (recordFormatSelectEl) recordFormatSelectEl.disabled = true;
      if (bitrateSlider) bitrateSlider.disabled = true;
    });
  }
  
  if (stopRecordBtn) {
    stopRecordBtn.addEventListener('click', async () => {
      await stopRecordingAndUpload();
    });
  }
  
  async function stopRecordingAndUpload() {
    const result = await visualizer.stopRecording();
    if (recordBtn) {
      recordBtn.disabled = false;
      recordBtn.textContent = '⏺ 录制音频';
    }
    if (stopRecordBtn) stopRecordBtn.disabled = true;
    const recordFormatSelect = document.getElementById('recordFormat');
    if (recordFormatSelect) recordFormatSelect.disabled = false;
    if (bitrateSlider) bitrateSlider.disabled = false;
    
    if (result && result.blob && result.blob.size > 0) {
      const ext = result.format?.ext || 'webm';
      const sizeKB = (result.blob.size / 1024).toFixed(1);
      showStatusMessage(`录音完成! 格式: ${result.format?.label || '默认'}, 大小: ${sizeKB} KB`, 'info');
      await uploadRecording(result.blob, ext);
    }
  }
  
  async function uploadRecording(blob, ext = 'webm') {
    const formData = new FormData();
    const filename = `recording-${Date.now()}.${ext}`;
    formData.append('audio', blob, filename);
    
    try {
      const response = await fetch('/api/recordings', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        await loadRecordings();
      }
    } catch (err) {
      console.error('上传录音失败:', err);
      showStatusMessage('录音上传失败，请检查网络连接。', 'error');
    }
  }
  
  if (savePresetBtn) {
    savePresetBtn.addEventListener('click', async () => {
      const name = (presetNameInput?.value.trim()) || `预设 ${presets.length + 1}`;
      const preset = {
        name,
        fftSize: fftSizeSlider ? parseInt(fftSizeSlider.value) : 1024,
        smoothing: smoothingSlider ? parseFloat(smoothingSlider.value) : 0.8
      };
      
      try {
        const response = await fetch('/api/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(preset)
        });
        
        if (response.ok) {
          if (presetNameInput) presetNameInput.value = '';
          await loadPresets();
          showStatusMessage(`预设 "${name}" 已保存!`, 'info');
        }
      } catch (err) {
        console.error('保存预设失败:', err);
        showStatusMessage('保存预设失败，请重试。', 'error');
      }
    });
  }
  
  if (presetSelect) {
    presetSelect.addEventListener('change', (e) => {
      const presetId = e.target.value;
      if (presetId) {
        const preset = presets.find(p => p.id === presetId);
        if (preset) {
          if (fftSizeSlider) {
            fftSizeSlider.value = preset.fftSize;
            if (fftSizeValue) fftSizeValue.textContent = preset.fftSize;
          }
          visualizer.updateFFTSize(preset.fftSize);
          
          if (smoothingSlider) {
            smoothingSlider.value = preset.smoothing;
            if (smoothingValue) smoothingValue.textContent = preset.smoothing.toFixed(2);
          }
          visualizer.updateSmoothing(preset.smoothing);
          
          showStatusMessage(`已加载预设: ${preset.name}`, 'info');
        }
      }
    });
  }
  
  if (deletePresetBtn) {
    deletePresetBtn.addEventListener('click', async () => {
      const presetId = presetSelect?.value;
      if (!presetId) {
        showStatusMessage('请先选择要删除的预设', 'warning');
        return;
      }
      
      const preset = presets.find(p => p.id === presetId);
      
      if (confirm(`确定要删除预设 "${preset?.name || presetId}" 吗？`)) {
        try {
          const response = await fetch(`/api/presets/${presetId}`, {
            method: 'DELETE'
          });
          
          if (response.ok) {
            if (presetSelect) presetSelect.value = '';
            await loadPresets();
            showStatusMessage('预设已删除', 'info');
          }
        } catch (err) {
          console.error('删除预设失败:', err);
          showStatusMessage('删除预设失败，请重试。', 'error');
        }
      }
    });
  }
  
  async function loadPresets() {
    try {
      const response = await fetch('/api/presets');
      if (response.ok) {
        presets = await response.json();
        renderPresetSelect();
      }
    } catch (err) {
      console.error('加载预设失败:', err);
    }
  }
  
  function renderPresetSelect() {
    if (!presetSelect) return;
    const currentValue = presetSelect.value;
    presetSelect.innerHTML = '<option value="">加载预设...</option>';
    
    presets.forEach(preset => {
      const option = document.createElement('option');
      option.value = preset.id;
      option.textContent = `${preset.name} (FFT: ${preset.fftSize}, 平滑: ${preset.smoothing.toFixed(2)})`;
      presetSelect.appendChild(option);
    });
    
    if (currentValue && presets.find(p => p.id === currentValue)) {
      presetSelect.value = currentValue;
    }
  }
  
  async function loadRecordings() {
    try {
      const response = await fetch('/api/recordings');
      if (response.ok) {
        const recordings = await response.json();
        renderRecordings(recordings);
      }
    } catch (err) {
      console.error('加载录音失败:', err);
    }
  }
  
  function renderRecordings(recordings) {
    if (!recordingsList) return;
    if (recordings.length === 0) {
      recordingsList.innerHTML = '<p class="empty">暂无录音</p>';
      return;
    }
    
    recordingsList.innerHTML = recordings.map(recording => {
      const date = new Date(recording.createdAt);
      const sizeKB = (recording.size / 1024).toFixed(1);
      const sizeMB = (recording.size / 1024 / 1024).toFixed(2);
      const sizeStr = recording.size > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;
      
      const ext = recording.filename.split('.').pop().toUpperCase();
      
      return `
        <div class="recording-item" data-filename="${recording.filename}">
          <div>
            <strong>${date.toLocaleString()}</strong>
            <span class="format-badge">${ext}</span>
          </div>
          <div style="color: #a0a0a0; font-size: 0.9rem; margin-top: 5px;">${sizeStr}</div>
          <audio controls src="${recording.url}" style="margin-top: 10px;"></audio>
          <button class="delete-btn" onclick="deleteRecording('${recording.filename}')" style="margin-top: 10px;">🗑 删除</button>
        </div>
      `;
    }).join('');
  }
  
  window.deleteRecording = async function(filename) {
    if (confirm('确定要删除这个录音吗？')) {
      try {
        const response = await fetch(`/api/recordings/${encodeURIComponent(filename)}`, {
          method: 'DELETE'
        });
        
        if (response.ok) {
          await loadRecordings();
          showStatusMessage('录音已删除', 'info');
        }
      } catch (err) {
        console.error('删除录音失败:', err);
        showStatusMessage('删除录音失败，请重试。', 'error');
      }
    }
  };
  
  const startInterferenceBtn = document.getElementById('startInterferenceBtn');
  const stopInterferenceBtn = document.getElementById('stopInterferenceBtn');
  const freq1Slider = document.getElementById('freq1');
  const freq2Slider = document.getElementById('freq2');
  const amp1Slider = document.getElementById('amp1');
  const amp2Slider = document.getElementById('amp2');
  const speakerDistSlider = document.getElementById('speakerDistance');
  const interferenceModes = document.querySelectorAll('input[name="interferenceMode"]');
  
  if (startInterferenceBtn && interferenceExp) {
    startInterferenceBtn.addEventListener('click', async () => {
      try {
        await interferenceExp.start();
        startInterferenceBtn.disabled = true;
        stopInterferenceBtn.disabled = false;
        showStatusMessage('干涉实验已开始！调节参数观察驻波现象。', 'info');
        
        const info = interferenceExp.getInfo();
        updateInterferenceInfo(info);
      } catch (err) {
        console.error('启动干涉实验失败:', err);
        showStatusMessage('启动失败，请检查浏览器是否允许音频播放。', 'error');
      }
    });
  }
  
  if (stopInterferenceBtn && interferenceExp) {
    stopInterferenceBtn.addEventListener('click', () => {
      interferenceExp.stop();
      startInterferenceBtn.disabled = false;
      stopInterferenceBtn.disabled = true;
      document.getElementById('interferenceInfo').textContent = '点击开始实验观察驻波和拍频现象';
    });
  }
  
  function updateInterferenceInfo(info) {
    const infoEl = document.getElementById('interferenceInfo');
    if (infoEl && info) {
      const beatNote = info.beatFrequency > 0 ? `拍频: ${info.beatFrequency.toFixed(1)} Hz` : '同频';
      infoEl.textContent = `L: ${info.freq1}Hz | R: ${info.freq2}Hz | ${beatNote} | 间距: ${info.distance}px`;
    }
  }
  
  if (freq1Slider) {
    freq1Slider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('freq1Value').textContent = value;
      if (interferenceExp) {
        interferenceExp.setFrequency1(value);
        updateInterferenceInfo(interferenceExp.getInfo());
      }
    });
  }
  
  if (freq2Slider) {
    freq2Slider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('freq2Value').textContent = value;
      if (interferenceExp) {
        interferenceExp.setFrequency2(value);
        updateInterferenceInfo(interferenceExp.getInfo());
      }
    });
  }
  
  if (amp1Slider) {
    amp1Slider.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      document.getElementById('amp1Value').textContent = value.toFixed(2);
      if (interferenceExp) interferenceExp.setAmplitude1(value);
    });
  }
  
  if (amp2Slider) {
    amp2Slider.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      document.getElementById('amp2Value').textContent = value.toFixed(2);
      if (interferenceExp) interferenceExp.setAmplitude2(value);
    });
  }
  
  if (speakerDistSlider) {
    speakerDistSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('speakerDistValue').textContent = value;
      if (interferenceExp) {
        interferenceExp.setSpeakerDistance(value);
        updateInterferenceInfo(interferenceExp.getInfo());
      }
    });
  }
  
  interferenceModes.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (interferenceExp) {
        interferenceExp.setDisplayMode(e.target.value);
      }
    });
  });
  
  const start3dBtn = document.getElementById('start3dBtn');
  const stop3dBtn = document.getElementById('stop3dBtn');
  const fftSize3dSlider = document.getElementById('fftSize3d');
  const smoothing3dSlider = document.getElementById('smoothing3d');
  const rotSpeedSlider = document.getElementById('rotSpeed');
  const viewAngleSlider = document.getElementById('viewAngle');
  const viz3dModes = document.querySelectorAll('input[name="viz3dMode"]');
  const resetCameraBtn = document.getElementById('resetCameraBtn');
  
  if (start3dBtn && visualizer3d) {
    start3dBtn.addEventListener('click', async () => {
      try {
        await visualizer3d.start();
        start3dBtn.disabled = true;
        stop3dBtn.disabled = false;
        showStatusMessage('3D可视化已开始！拖拽旋转，滚轮缩放。', 'info');
      } catch (err) {
        console.error('启动3D可视化失败:', err);
        showStatusMessage('启动失败，请检查麦克风权限。', 'error');
      }
    });
  }
  
  if (stop3dBtn && visualizer3d) {
    stop3dBtn.addEventListener('click', () => {
      visualizer3d.stop();
      start3dBtn.disabled = false;
      stop3dBtn.disabled = true;
    });
  }
  
  if (fftSize3dSlider) {
    fftSize3dSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('fftSize3dValue').textContent = value;
      if (visualizer3d) visualizer3d.updateFFTSize(value);
    });
  }
  
  if (smoothing3dSlider) {
    smoothing3dSlider.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      document.getElementById('smoothing3dValue').textContent = value.toFixed(2);
      if (visualizer3d) visualizer3d.updateSmoothing(value);
    });
  }
  
  if (rotSpeedSlider) {
    rotSpeedSlider.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      document.getElementById('rotSpeedValue').textContent = value.toFixed(1);
      if (visualizer3d) visualizer3d.setRotationSpeed(value);
    });
  }
  
  if (viewAngleSlider) {
    viewAngleSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('viewAngleValue').textContent = value;
      if (visualizer3d) visualizer3d.setViewAngle(value);
    });
  }
  
  viz3dModes.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (visualizer3d) {
        visualizer3d.setMode(e.target.value);
      }
    });
  });
  
  if (resetCameraBtn && visualizer3d) {
    resetCameraBtn.addEventListener('click', () => {
      visualizer3d.resetCamera();
      showStatusMessage('视角已重置', 'info');
    });
  }
  
  async function loadGallery() {
    try {
      await gallery.loadWorks();
      renderGallery();
    } catch (err) {
      console.error('加载展廊失败:', err);
    }
  }
  
  function renderGallery() {
    const gridEl = document.getElementById('galleryGrid');
    if (gridEl) {
      gallery.renderGrid(gridEl);
      bindGalleryEvents();
    }
  }
  
  function bindGalleryEvents() {
    const galleryGrid = document.getElementById('galleryGrid');
    if (!galleryGrid) return;
    
    galleryGrid.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const workId = btn.dataset.id;
        openDetailModal(workId);
      });
    });
    
    galleryGrid.querySelectorAll('.like-count').forEach(likeEl => {
      likeEl.addEventListener('click', async (e) => {
        e.stopPropagation();
        const workId = likeEl.dataset.id;
        if (!gallery.isLiked(workId)) {
          const newLikes = await gallery.likeWork(workId);
          if (newLikes !== null) {
            likeEl.innerHTML = `❤️ ${newLikes}`;
            likeEl.classList.add('liked');
          }
        }
      });
    });
  }
  
  function openDetailModal(workId) {
    const modal = document.getElementById('detailModal');
    if (!modal) return;
    
    gallery.renderDetail(modal, workId);
    modal.style.display = 'flex';
    
    const likeBtn = modal.querySelector('#likeBtn');
    if (likeBtn) {
      likeBtn.onclick = async () => {
        const newLikes = await gallery.likeWork(workId);
        if (newLikes !== null) {
          const countEl = modal.querySelector('#likeCount');
          if (countEl) countEl.textContent = newLikes;
          likeBtn.classList.add('liked');
          likeBtn.innerHTML = `❤️ <span id="likeCount">${newLikes}</span>`;
          renderGallery();
        }
      };
    }
    
    const downloadBtn = modal.querySelector('#downloadBtn');
    if (downloadBtn) {
      downloadBtn.onclick = () => {
        const work = gallery.getWorkById(workId);
        if (work && work.imageUrl) {
          const a = document.createElement('a');
          a.href = work.imageUrl;
          a.download = `${work.title || 'visualization'}.jpg`;
          a.click();
        }
      };
    }
  }
  
  const uploadGalleryBtn = document.getElementById('uploadGalleryBtn');
  const uploadModal = document.getElementById('uploadModal');
  const cancelUploadBtn = document.getElementById('cancelUploadBtn');
  const confirmUploadBtn = document.getElementById('confirmUploadBtn');
  const detailModal = document.getElementById('detailModal');
  const closeDetailBtn = document.getElementById('closeDetailBtn');
  const filterBtns = document.querySelectorAll('.filter-btn');
  
  if (uploadGalleryBtn) {
    uploadGalleryBtn.addEventListener('click', () => {
      if (uploadModal) uploadModal.style.display = 'flex';
    });
  }
  
  if (cancelUploadBtn) {
    cancelUploadBtn.addEventListener('click', () => {
      if (uploadModal) uploadModal.style.display = 'none';
    });
  }
  
  if (confirmUploadBtn) {
    confirmUploadBtn.addEventListener('click', async () => {
      const title = document.getElementById('galleryTitle')?.value || '未命名作品';
      const description = document.getElementById('galleryDesc')?.value || '';
      const type = document.getElementById('galleryType')?.value || 'waveform';
      const author = document.getElementById('galleryAuthor')?.value || '匿名';
      const fileInput = document.getElementById('galleryFile');
      const file = fileInput?.files[0];
      
      if (!file) {
        showStatusMessage('请选择要上传的图片', 'warning');
        return;
      }
      
      try {
        await gallery.uploadWork({ title, description, type, author, file });
        if (uploadModal) uploadModal.style.display = 'none';
        document.getElementById('galleryTitle').value = '';
        document.getElementById('galleryDesc').value = '';
        document.getElementById('galleryAuthor').value = '';
        document.getElementById('galleryFile').value = '';
        showStatusMessage('作品上传成功！', 'info');
        renderGallery();
      } catch (err) {
        console.error('上传失败:', err);
        showStatusMessage('上传失败: ' + err.message, 'error');
      }
    });
  }
  
  if (closeDetailBtn) {
    closeDetailBtn.addEventListener('click', () => {
      if (detailModal) detailModal.style.display = 'none';
    });
  }
  
  if (uploadModal) {
    uploadModal.addEventListener('click', (e) => {
      if (e.target === uploadModal) {
        uploadModal.style.display = 'none';
      }
    });
  }
  
  if (detailModal) {
    detailModal.addEventListener('click', (e) => {
      if (e.target === detailModal) {
        detailModal.style.display = 'none';
      }
    });
  }
  
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      gallery.setFilter(btn.dataset.filter);
      renderGallery();
    });
  });
  
  if (visualizer3d) {
    setTimeout(() => {
      visualizer3d.clearCanvas();
      visualizer3d.drawPlaceholder();
    }, 100);
  }
  
  initRecordingFormats();
  loadPresets();
  loadRecordings();
});
