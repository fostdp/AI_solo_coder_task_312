class GalleryManager {
  constructor() {
    this.works = [];
    this.currentFilter = 'all';
    this.currentWorkId = null;
    this.likedWorks = new Set();
    
    this.initLikedFromStorage();
  }

  initLikedFromStorage() {
    try {
      const saved = localStorage.getItem('liked_works');
      if (saved) {
        this.likedWorks = new Set(JSON.parse(saved));
      }
    } catch (e) {
      console.warn('无法从存储加载点赞记录:', e);
    }
  }

  saveLikedToStorage() {
    try {
      localStorage.setItem('liked_works', JSON.stringify([...this.likedWorks]));
    } catch (e) {
      console.warn('无法保存点赞记录:', e);
    }
  }

  async loadWorks() {
    try {
      const response = await fetch('/api/gallery');
      if (response.ok) {
        this.works = await response.json();
        return this.works;
      }
    } catch (err) {
      console.error('加载展廊失败:', err);
    }
    return [];
  }

  async uploadWork(data) {
    const formData = new FormData();
    formData.append('title', data.title || '未命名作品');
    formData.append('description', data.description || '');
    formData.append('type', data.type || 'waveform');
    formData.append('author', data.author || '匿名');
    if (data.file) {
      formData.append('image', data.file);
    }

    try {
      const response = await fetch('/api/gallery', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        const result = await response.json();
        await this.loadWorks();
        return result;
      } else {
        const error = await response.json();
        throw new Error(error.error || '上传失败');
      }
    } catch (err) {
      console.error('上传作品失败:', err);
      throw err;
    }
  }

  async likeWork(workId) {
    try {
      const response = await fetch(`/api/gallery/${workId}/like`, {
        method: 'POST'
      });
      
      if (response.ok) {
        const result = await response.json();
        this.likedWorks.add(workId);
        this.saveLikedToStorage();
        
        const work = this.works.find(w => w.id === workId);
        if (work) {
          work.likes = result.likes;
        }
        
        return result.likes;
      }
    } catch (err) {
      console.error('点赞失败:', err);
    }
    return null;
  }

  async deleteWork(workId) {
    try {
      const response = await fetch(`/api/gallery/${workId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        this.works = this.works.filter(w => w.id !== workId);
        this.likedWorks.delete(workId);
        this.saveLikedToStorage();
        return true;
      }
    } catch (err) {
      console.error('删除作品失败:', err);
    }
    return false;
  }

  setFilter(filter) {
    this.currentFilter = filter;
  }

  getFilteredWorks() {
    if (this.currentFilter === 'all') {
      return this.works;
    }
    return this.works.filter(w => w.type === this.currentFilter);
  }

  getWorkById(workId) {
    return this.works.find(w => w.id === workId);
  }

  isLiked(workId) {
    return this.likedWorks.has(workId);
  }

  getTypeLabel(type) {
    const labels = {
      waveform: '🎨 波形图',
      spectrum: '🎵 频谱图',
      interference: '🌊 干涉图',
      '3d': '🧊 3D作品'
    };
    return labels[type] || type;
  }

  getTypeBadgeClass(type) {
    const classes = {
      waveform: 'type-waveform',
      spectrum: 'type-spectrum',
      interference: 'type-interference',
      '3d': 'type-3d'
    };
    return classes[type] || 'type-default';
  }

  renderGrid(gridElement) {
    const works = this.getFilteredWorks();
    
    if (works.length === 0) {
      gridElement.innerHTML = '<p class="empty">暂无作品，快来上传你的第一张吧！</p>';
      return;
    }
    
    gridElement.innerHTML = works.map(work => {
      const typeLabel = this.getTypeLabel(work.type);
      const badgeClass = this.getTypeBadgeClass(work.type);
      const date = new Date(work.createdAt);
      const isLiked = this.isLiked(work.id);
      
      return `
        <div class="gallery-item" data-id="${work.id}">
          <div class="gallery-image-wrapper">
            <img src="${work.imageUrl}" alt="${work.title}" loading="lazy">
            <div class="gallery-overlay">
              <button class="view-btn" data-id="${work.id}">👁 查看详情</button>
            </div>
          </div>
          <div class="gallery-info">
            <h4>${work.title}</h4>
            <p class="gallery-desc">${work.description || '暂无描述'}</p>
            <div class="gallery-meta">
              <span class="type-badge ${badgeClass}">${typeLabel}</span>
              <span class="author">${work.author}</span>
              <span class="date">${date.toLocaleDateString()}</span>
            </div>
            <div class="gallery-actions">
              <span class="like-count ${isLiked ? 'liked' : ''}" data-id="${work.id}">
                ${isLiked ? '❤️' : '🤍'} ${work.likes || 0}
              </span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  renderDetail(detailElement, workId) {
    const work = this.getWorkById(workId);
    if (!work) return;
    
    this.currentWorkId = workId;
    const typeLabel = this.getTypeLabel(work.type);
    const badgeClass = this.getTypeBadgeClass(work.type);
    const date = new Date(work.createdAt);
    const isLiked = this.isLiked(workId);
    
    detailElement.querySelector('#detailImage').src = work.imageUrl;
    detailElement.querySelector('#detailImage').alt = work.title;
    detailElement.querySelector('#detailTitle').textContent = work.title;
    detailElement.querySelector('#detailDesc').textContent = work.description || '暂无描述';
    detailElement.querySelector('#detailAuthor').textContent = `作者: ${work.author}`;
    detailElement.querySelector('#detailType').textContent = typeLabel;
    detailElement.querySelector('#detailType').className = `type-badge ${badgeClass}`;
    detailElement.querySelector('#detailDate').textContent = date.toLocaleString();
    detailElement.querySelector('#likeCount').textContent = work.likes || 0;
    
    const likeBtn = detailElement.querySelector('#likeBtn');
    likeBtn.classList.toggle('liked', isLiked);
    likeBtn.innerHTML = `${isLiked ? '❤️' : '🤍'} <span id="likeCount">${work.likes || 0}</span>`;
  }
}

window.GalleryManager = GalleryManager;
