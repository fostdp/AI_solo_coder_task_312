const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const AUDIO_DIR = path.join(__dirname, 'audio-uploads');
const GALLERY_DIR = path.join(__dirname, 'gallery-uploads');
const PRESETS_FILE = path.join(DATA_DIR, 'presets.json');
const GALLERY_DATA_FILE = path.join(DATA_DIR, 'gallery.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}
if (!fs.existsSync(GALLERY_DIR)) {
  fs.mkdirSync(GALLERY_DIR, { recursive: true });
}
if (!fs.existsSync(PRESETS_FILE)) {
  fs.writeFileSync(PRESETS_FILE, JSON.stringify([]));
}
if (!fs.existsSync(GALLERY_DATA_FILE)) {
  const demoGallery = [
    {
      id: '1001',
      title: '动态频谱瀑布',
      description: '演奏钢琴时捕捉的绚丽频谱图，色彩随频率高低变化。',
      type: 'spectrum',
      author: '音乐爱好者',
      imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Colorful%20audio%20frequency%20spectrum%20visualization%20with%20rainbow%20colors%20music%20equalizer&image_size=landscape_16_9',
      likes: 42,
      createdAt: '2026-05-01T10:30:00.000Z'
    },
    {
      id: '1002',
      title: '声波干涉艺术',
      description: '双扬声器实验产生的美丽驻波图案，如同水中涟漪。',
      type: 'interference',
      author: '声学研究员',
      imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Sound%20wave%20interference%20pattern%20circular%20waves%20overlapping%20colorful%20abstract&image_size=landscape_16_9',
      likes: 38,
      createdAt: '2026-05-02T14:20:00.000Z'
    },
    {
      id: '1003',
      title: '心跳波形',
      description: '录制的心跳声音可视化，展现生命的韵律。',
      type: 'waveform',
      author: '白衣天使',
      imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Heartbeat%20waveform%20visualization%20ECG%20style%20blue%20light%20on%20dark%20background%20medical%20clean&image_size=landscape_16_9',
      likes: 56,
      createdAt: '2026-05-03T09:15:00.000Z'
    },
    {
      id: '1004',
      title: '3D音浪峡谷',
      description: '摇滚演唱会的3D频谱可视化，低音如峡谷般深邃。',
      type: '3d',
      author: '视觉艺术家',
      imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=3D%20audio%20visualization%20bars%20music%20equalizer%20neon%20lights%20cyberpunk%20style%20perspective%20view&image_size=landscape_16_9',
      likes: 89,
      createdAt: '2026-05-04T18:45:00.000Z'
    },
    {
      id: '1005',
      title: '海洋之声',
      description: '海浪声音的波形图，如同真实的海浪起伏。',
      type: 'waveform',
      author: '自然录音师',
      imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Ocean%20wave%20sound%20visualization%20blue%20ocean%20waves%20pattern%20serene%20peaceful%20water&image_size=landscape_16_9',
      likes: 67,
      createdAt: '2026-05-05T12:00:00.000Z'
    },
    {
      id: '1006',
      title: '彩虹频率',
      description: '交响乐演奏时的全频段频谱，彩虹般绚丽。',
      type: 'spectrum',
      author: '音乐制作人',
      imageUrl: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Rainbow%20colored%20audio%20frequency%20spectrum%20orchestral%20music%20equalizer%20vibrant%20colors&image_size=landscape_16_9',
      likes: 75,
      createdAt: '2026-05-06T20:30:00.000Z'
    }
  ];
  fs.writeFileSync(GALLERY_DATA_FILE, JSON.stringify(demoGallery, null, 2));
}

app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/audio', express.static(AUDIO_DIR));
app.use('/gallery-images', express.static(GALLERY_DIR));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, AUDIO_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname) || '.wav';
    cb(null, 'audio-' + uniqueSuffix + ext);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.get('/api/presets', (req, res) => {
  try {
    const presets = JSON.parse(fs.readFileSync(PRESETS_FILE, 'utf-8'));
    res.json(presets);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load presets' });
  }
});

app.post('/api/presets', (req, res) => {
  try {
    const presets = JSON.parse(fs.readFileSync(PRESETS_FILE, 'utf-8'));
    const newPreset = {
      id: Date.now().toString(),
      name: req.body.name !== undefined ? req.body.name : '预设 ' + (presets.length + 1),
      fftSize: req.body.fftSize !== undefined ? req.body.fftSize : 1024,
      smoothing: req.body.smoothing !== undefined ? req.body.smoothing : 0.8,
      createdAt: new Date().toISOString()
    };
    presets.push(newPreset);
    fs.writeFileSync(PRESETS_FILE, JSON.stringify(presets, null, 2));
    res.json(newPreset);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save preset' });
  }
});

app.delete('/api/presets/:id', (req, res) => {
  try {
    const presets = JSON.parse(fs.readFileSync(PRESETS_FILE, 'utf-8'));
    const filtered = presets.filter(p => p.id !== req.params.id);
    fs.writeFileSync(PRESETS_FILE, JSON.stringify(filtered, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete preset' });
  }
});

app.get('/api/recordings', (req, res) => {
  try {
    const files = fs.readdirSync(AUDIO_DIR);
    const recordings = files
      .filter(f => f.endsWith('.wav') || f.endsWith('.webm') || f.endsWith('.mp3'))
      .map(f => {
        const stats = fs.statSync(path.join(AUDIO_DIR, f));
        return {
          filename: f,
          url: `/audio/${f}`,
          size: stats.size,
          createdAt: stats.birthtime.toISOString()
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(recordings);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load recordings' });
  }
});

app.post('/api/recordings', upload.single('audio'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No audio file uploaded' });
  }
  res.json({
    filename: req.file.filename,
    url: `/audio/${req.file.filename}`,
    size: req.file.size
  });
});

app.delete('/api/recordings/:filename', (req, res) => {
  try {
    const filepath = path.join(AUDIO_DIR, req.params.filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'File not found' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete recording' });
  }
});

const galleryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, GALLERY_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname) || '.png';
    cb(null, 'gallery-' + uniqueSuffix + ext);
  }
});

const galleryUpload = multer({
  storage: galleryStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('只支持 JPG、PNG、GIF、WebP 格式的图片'));
    }
  }
});

app.get('/api/gallery', (req, res) => {
  try {
    const gallery = JSON.parse(fs.readFileSync(GALLERY_DATA_FILE, 'utf-8'));
    gallery.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(gallery);
  } catch (err) {
    console.error('加载展廊失败:', err);
    res.status(500).json({ error: 'Failed to load gallery' });
  }
});

app.post('/api/gallery', galleryUpload.single('image'), (req, res) => {
  try {
    const gallery = JSON.parse(fs.readFileSync(GALLERY_DATA_FILE, 'utf-8'));
    
    const newWork = {
      id: Date.now().toString(),
      title: req.body.title || '未命名作品',
      description: req.body.description || '',
      type: req.body.type || 'waveform',
      author: req.body.author || '匿名',
      imageUrl: req.file ? `/gallery-images/${req.file.filename}` : '',
      likes: 0,
      createdAt: new Date().toISOString()
    };
    
    gallery.unshift(newWork);
    fs.writeFileSync(GALLERY_DATA_FILE, JSON.stringify(gallery, null, 2));
    res.json(newWork);
  } catch (err) {
    console.error('保存作品失败:', err);
    res.status(500).json({ error: 'Failed to save work' });
  }
});

app.post('/api/gallery/:id/like', (req, res) => {
  try {
    const gallery = JSON.parse(fs.readFileSync(GALLERY_DATA_FILE, 'utf-8'));
    const work = gallery.find(w => w.id === req.params.id);
    
    if (!work) {
      return res.status(404).json({ error: 'Work not found' });
    }
    
    work.likes = (work.likes || 0) + 1;
    fs.writeFileSync(GALLERY_DATA_FILE, JSON.stringify(gallery, null, 2));
    res.json({ likes: work.likes });
  } catch (err) {
    console.error('点赞失败:', err);
    res.status(500).json({ error: 'Failed to like work' });
  }
});

app.delete('/api/gallery/:id', (req, res) => {
  try {
    const gallery = JSON.parse(fs.readFileSync(GALLERY_DATA_FILE, 'utf-8'));
    const workIndex = gallery.findIndex(w => w.id === req.params.id);
    
    if (workIndex === -1) {
      return res.status(404).json({ error: 'Work not found' });
    }
    
    const work = gallery[workIndex];
    if (work.imageUrl && work.imageUrl.startsWith('/gallery-images/')) {
      const filepath = path.join(__dirname, work.imageUrl);
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    }
    
    gallery.splice(workIndex, 1);
    fs.writeFileSync(GALLERY_DATA_FILE, JSON.stringify(gallery, null, 2));
    res.json({ success: true });
  } catch (err) {
    console.error('删除作品失败:', err);
    res.status(500).json({ error: 'Failed to delete work' });
  }
});

app.listen(PORT, () => {
  console.log(`音场可视化实验服务运行在 http://localhost:${PORT}`);
});
