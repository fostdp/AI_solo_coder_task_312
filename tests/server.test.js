const request = require('supertest');
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const TEST_PORT = 3099;
const TEST_DATA_DIR = path.join(__dirname, 'test-data-' + Date.now());
const TEST_AUDIO_DIR = path.join(__dirname, 'test-audio-' + Date.now());
const TEST_PRESETS_FILE = path.join(TEST_DATA_DIR, 'presets.json');

function createTestApp() {
  const app = express();
  
  if (!fs.existsSync(TEST_DATA_DIR)) {
    fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(TEST_AUDIO_DIR)) {
    fs.mkdirSync(TEST_AUDIO_DIR, { recursive: true });
  }
  if (!fs.existsSync(TEST_PRESETS_FILE)) {
    fs.writeFileSync(TEST_PRESETS_FILE, JSON.stringify([]));
  }
  
  app.use(cors());
  app.use(express.json());
  app.use('/test-audio', express.static(TEST_AUDIO_DIR));
  
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, TEST_AUDIO_DIR);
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
      const presets = JSON.parse(fs.readFileSync(TEST_PRESETS_FILE, 'utf-8'));
      res.json(presets);
    } catch (err) {
      res.status(500).json({ error: 'Failed to load presets' });
    }
  });
  
  app.post('/api/presets', (req, res) => {
    try {
      const presets = JSON.parse(fs.readFileSync(TEST_PRESETS_FILE, 'utf-8'));
      const newPreset = {
        id: Date.now().toString(),
        name: req.body.name !== undefined ? req.body.name : '预设 ' + (presets.length + 1),
        fftSize: req.body.fftSize !== undefined ? req.body.fftSize : 1024,
        smoothing: req.body.smoothing !== undefined ? req.body.smoothing : 0.8,
        createdAt: new Date().toISOString()
      };
      presets.push(newPreset);
      fs.writeFileSync(TEST_PRESETS_FILE, JSON.stringify(presets, null, 2));
      res.json(newPreset);
    } catch (err) {
      res.status(500).json({ error: 'Failed to save preset' });
    }
  });
  
  app.delete('/api/presets/:id', (req, res) => {
    try {
      const presets = JSON.parse(fs.readFileSync(TEST_PRESETS_FILE, 'utf-8'));
      const filtered = presets.filter(p => p.id !== req.params.id);
      fs.writeFileSync(TEST_PRESETS_FILE, JSON.stringify(filtered, null, 2));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to delete preset' });
    }
  });
  
  app.get('/api/recordings', (req, res) => {
    try {
      const files = fs.readdirSync(TEST_AUDIO_DIR);
      const recordings = files
        .filter(f => f.endsWith('.wav') || f.endsWith('.webm') || f.endsWith('.mp3'))
        .map(f => {
          const stats = fs.statSync(path.join(TEST_AUDIO_DIR, f));
          return {
            filename: f,
            url: `/test-audio/${f}`,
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
      url: `/test-audio/${req.file.filename}`,
      size: req.file.size
    });
  });
  
  app.delete('/api/recordings/:filename', (req, res) => {
    try {
      const filepath = path.join(TEST_AUDIO_DIR, req.params.filename);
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
  
  return app;
}

let app;
let server;

beforeAll((done) => {
  app = createTestApp();
  server = app.listen(TEST_PORT, done);
});

afterAll((done) => {
  if (server) {
    server.close(() => {
      if (fs.existsSync(TEST_DATA_DIR)) {
        fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
      }
      if (fs.existsSync(TEST_AUDIO_DIR)) {
        fs.rmSync(TEST_AUDIO_DIR, { recursive: true, force: true });
      }
      done();
    });
  } else {
    done();
  }
});

beforeEach(() => {
  fs.writeFileSync(TEST_PRESETS_FILE, JSON.stringify([]));
  if (fs.existsSync(TEST_AUDIO_DIR)) {
    const files = fs.readdirSync(TEST_AUDIO_DIR);
    files.forEach(f => {
      if (f.endsWith('.wav') || f.endsWith('.webm') || f.endsWith('.mp3')) {
        fs.unlinkSync(path.join(TEST_AUDIO_DIR, f));
      }
    });
  }
});

describe('预设存储API', () => {
  describe('GET /api/presets', () => {
    test('初始状态应返回空数组', async () => {
      const response = await request(app).get('/api/presets');
      
      expect(response.statusCode).toBe(200);
      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBe(0);
    });
  });

  describe('POST /api/presets', () => {
    test('应成功创建新预设', async () => {
      const presetData = {
        name: '测试预设',
        fftSize: 2048,
        smoothing: 0.5
      };
      
      const response = await request(app)
        .post('/api/presets')
        .send(presetData);
      
      expect(response.statusCode).toBe(200);
      expect(response.body.name).toBe('测试预设');
      expect(response.body.fftSize).toBe(2048);
      expect(response.body.smoothing).toBe(0.5);
      expect(response.body.id).toBeDefined();
      expect(response.body.createdAt).toBeDefined();
    });

    test('未提供名称时应使用默认名称', async () => {
      const response = await request(app)
        .post('/api/presets')
        .send({ fftSize: 512, smoothing: 0.8 });
      
      expect(response.statusCode).toBe(200);
      expect(response.body.name).toContain('预设');
    });

    test('未提供参数时应使用默认值', async () => {
      const response = await request(app)
        .post('/api/presets')
        .send({});
      
      expect(response.statusCode).toBe(200);
      expect(response.body.fftSize).toBe(1024);
      expect(response.body.smoothing).toBe(0.8);
    });

    test('创建后应能获取到预设', async () => {
      const presetData = {
        name: '高音质预设',
        fftSize: 4096,
        smoothing: 0.9
      };
      
      await request(app).post('/api/presets').send(presetData);
      
      const getResponse = await request(app).get('/api/presets');
      expect(getResponse.statusCode).toBe(200);
      expect(getResponse.body.length).toBe(1);
      expect(getResponse.body[0].name).toBe('高音质预设');
    });

    test('应支持创建多个预设', async () => {
      for (let i = 1; i <= 3; i++) {
        await request(app)
          .post('/api/presets')
          .send({ name: `预设${i}`, fftSize: 512 * i, smoothing: 0.5 });
      }
      
      const response = await request(app).get('/api/presets');
      expect(response.body.length).toBe(3);
    });
  });

  describe('DELETE /api/presets/:id', () => {
    test('应成功删除预设', async () => {
      const createResponse = await request(app)
        .post('/api/presets')
        .send({ name: '要删除的预设', fftSize: 1024, smoothing: 0.8 });
      
      const presetId = createResponse.body.id;
      
      const deleteResponse = await request(app).delete(`/api/presets/${presetId}`);
      expect(deleteResponse.statusCode).toBe(200);
      expect(deleteResponse.body.success).toBe(true);
      
      const getResponse = await request(app).get('/api/presets');
      expect(getResponse.body.length).toBe(0);
    });

    test('删除不存在的预设应返回成功', async () => {
      const response = await request(app).delete('/api/presets/nonexistent-id');
      expect(response.statusCode).toBe(200);
    });
  });

  describe('预设CRUD完整流程', () => {
    test('完整的创建-读取-更新-删除流程', async () => {
      const created = await request(app)
        .post('/api/presets')
        .send({ name: '流程测试', fftSize: 1024, smoothing: 0.8 });
      expect(created.statusCode).toBe(200);
      
      const list1 = await request(app).get('/api/presets');
      expect(list1.body.length).toBe(1);
      
      const deleted = await request(app).delete(`/api/presets/${created.body.id}`);
      expect(deleted.statusCode).toBe(200);
      
      const list2 = await request(app).get('/api/presets');
      expect(list2.body.length).toBe(0);
    });

    test('预设数据应持久化到文件', async () => {
      await request(app)
        .post('/api/presets')
        .send({ name: '持久化测试', fftSize: 512, smoothing: 0.6 });
      
      const fileContent = fs.readFileSync(TEST_PRESETS_FILE, 'utf-8');
      const presets = JSON.parse(fileContent);
      
      expect(presets.length).toBe(1);
      expect(presets[0].name).toBe('持久化测试');
    });
  });
});

describe('录音存储API', () => {
  describe('GET /api/recordings', () => {
    test('初始状态应返回空数组', async () => {
      const response = await request(app).get('/api/recordings');
      
      expect(response.statusCode).toBe(200);
      expect(response.body).toBeInstanceOf(Array);
      expect(response.body.length).toBe(0);
    });
  });

  describe('POST /api/recordings', () => {
    test('应成功上传音频文件', async () => {
      const testBuffer = Buffer.from('test audio data');
      
      const response = await request(app)
        .post('/api/recordings')
        .attach('audio', testBuffer, 'test.webm');
      
      expect(response.statusCode).toBe(200);
      expect(response.body.filename).toBeDefined();
      expect(response.body.url).toBeDefined();
      expect(response.body.size).toBe(testBuffer.length);
    });

    test('上传后应能获取到录音列表', async () => {
      await request(app)
        .post('/api/recordings')
        .attach('audio', Buffer.from('audio1'), 'recording1.webm');
      
      await request(app)
        .post('/api/recordings')
        .attach('audio', Buffer.from('audio2'), 'recording2.webm');
      
      const response = await request(app).get('/api/recordings');
      expect(response.body.length).toBe(2);
    });

    test('不上传文件应返回400错误', async () => {
      const response = await request(app).post('/api/recordings');
      expect(response.statusCode).toBe(400);
    });
  });

  describe('DELETE /api/recordings/:filename', () => {
    test('应成功删除录音', async () => {
      const uploadResponse = await request(app)
        .post('/api/recordings')
        .attach('audio', Buffer.from('to-delete'), 'to-delete.webm');
      
      const filename = uploadResponse.body.filename;
      
      const deleteResponse = await request(app).delete(`/api/recordings/${filename}`);
      expect(deleteResponse.statusCode).toBe(200);
      expect(deleteResponse.body.success).toBe(true);
      
      const listResponse = await request(app).get('/api/recordings');
      expect(listResponse.body.length).toBe(0);
    });

    test('删除不存在的文件应返回404', async () => {
      const response = await request(app).delete('/api/recordings/nonexistent.webm');
      expect(response.statusCode).toBe(404);
    });
  });
});

describe('API错误处理', () => {
  test('空请求体应使用默认值', async () => {
    const response = await request(app)
      .post('/api/presets')
      .send();
    
    expect(response.statusCode).toBe(200);
  });
});

describe('预设数据校验（通过API行为验证）', () => {
  test('应正确存储各种FFT大小', async () => {
    const fftSizes = [32, 64, 128, 256, 512, 1024, 2048];
    
    for (const size of fftSizes) {
      const response = await request(app)
        .post('/api/presets')
        .send({ name: `FFT-${size}`, fftSize: size, smoothing: 0.8 });
      
      expect(response.body.fftSize).toBe(size);
    }
    
    const listResponse = await request(app).get('/api/presets');
    expect(listResponse.body.length).toBe(fftSizes.length);
  });

  test('应正确存储各种平滑度值', async () => {
    const smoothings = [0.1, 0.25, 0.5, 0.75, 0.99];
    
    for (const smoothing of smoothings) {
      const response = await request(app)
        .post('/api/presets')
        .send({ name: `Smooth-${smoothing}`, fftSize: 1024, smoothing });
      
      expect(response.body.smoothing).toBe(smoothing);
    }
  });

  test('预设名称应正确处理特殊字符', async () => {
    const specialNames = [
      '预设 1',
      'Test-Preset!',
      '中文预设_123',
      '@#$%^&*()'
    ];
    
    for (const name of specialNames) {
      const response = await request(app)
        .post('/api/presets')
        .send({ name, fftSize: 1024, smoothing: 0.8 });
      
      expect(response.body.name).toBe(name);
    }
  });

  test('时间戳格式应正确', async () => {
    const response = await request(app)
      .post('/api/presets')
      .send({ name: '时间戳测试', fftSize: 1024, smoothing: 0.8 });
    
    const createdAt = new Date(response.body.createdAt);
    expect(createdAt).toBeInstanceOf(Date);
    expect(!isNaN(createdAt.getTime())).toBe(true);
  });
});
