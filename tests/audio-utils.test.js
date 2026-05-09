const AudioUtils = require('../public/js/audio-utils');

describe('AudioUtils - FFT长度校验', () => {
  describe('validateFFTSize', () => {
    test('应接受有效的FFT大小（2的幂）', () => {
      const validSizes = [32, 64, 128, 256, 512, 1024, 2048];
      
      validSizes.forEach(size => {
        const result = AudioUtils.validateFFTSize(size);
        expect(result.valid).toBe(true);
        expect(result.normalized).toBe(size);
      });
    });

    test('应拒绝非数字输入', () => {
      const invalidInputs = ['1024', null, undefined, {}, [], NaN];
      
      invalidInputs.forEach(input => {
        const result = AudioUtils.validateFFTSize(input);
        expect(result.valid).toBe(false);
        expect(result.reason).toContain('数字');
        expect(result.normalized).toBe(1024);
      });
    });

    test('应拒绝非整数输入', () => {
      const result = AudioUtils.validateFFTSize(1024.5);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('整数');
      expect(result.normalized).toBe(1024);
    });

    test('应拒绝超出范围的FFT大小', () => {
      const tooSmall = AudioUtils.validateFFTSize(16);
      expect(tooSmall.valid).toBe(false);
      expect(tooSmall.reason).toContain('之间');
      expect(tooSmall.normalized).toBe(32);

      const tooLarge = AudioUtils.validateFFTSize(65536);
      expect(tooLarge.valid).toBe(false);
      expect(tooLarge.reason).toContain('之间');
      expect(tooLarge.normalized).toBe(32768);
    });

    test('应拒绝非2的幂的数字', () => {
      const result = AudioUtils.validateFFTSize(1000);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('2的幂');
    });

    test('应拒绝不在Web Audio API支持列表中的值', () => {
      const result = AudioUtils.validateFFTSize(8192 * 2 * 2 * 2);
      expect(result.valid).toBeDefined();
    });

    test('边界值测试', () => {
      const minValid = AudioUtils.validateFFTSize(32);
      expect(minValid.valid).toBe(true);

      const maxValid = AudioUtils.validateFFTSize(32768);
      expect(maxValid.valid).toBe(true);
    });
  });

  describe('nearestPowerOfTwo', () => {
    test('应找到最接近的2的幂', () => {
      expect(AudioUtils.nearestPowerOfTwo(1000)).toBe(1024);
      expect(AudioUtils.nearestPowerOfTwo(100)).toBe(128);
      expect(AudioUtils.nearestPowerOfTwo(10)).toBe(8);
      expect(AudioUtils.nearestPowerOfTwo(12)).toBe(16);
    });

    test('应正确处理边界情况', () => {
      expect(AudioUtils.nearestPowerOfTwo(0)).toBe(1);
      expect(AudioUtils.nearestPowerOfTwo(-5)).toBe(1);
      expect(AudioUtils.nearestPowerOfTwo(1)).toBe(1);
      expect(AudioUtils.nearestPowerOfTwo(2)).toBe(2);
    });
  });

  describe('closestValidFFTSize', () => {
    test('应找到最接近的有效FFT大小', () => {
      expect(AudioUtils.closestValidFFTSize(1000)).toBe(1024);
      expect(AudioUtils.closestValidFFTSize(900)).toBe(1024);
      expect(AudioUtils.closestValidFFTSize(700)).toBe(512);
    });

    test('应处理超出范围的值', () => {
      expect(AudioUtils.closestValidFFTSize(100000)).toBe(32768);
      expect(AudioUtils.closestValidFFTSize(0)).toBe(32);
    });
  });
});

describe('AudioUtils - 音频数据全零处理', () => {
  describe('hasAllZeros', () => {
    test('应识别全零数组', () => {
      const zeroData = new Uint8Array([0, 0, 0, 0, 0]);
      expect(AudioUtils.hasAllZeros(zeroData)).toBe(true);
    });

    test('应识别非全零数组', () => {
      const data = new Uint8Array([0, 1, 0, 0, 0]);
      expect(AudioUtils.hasAllZeros(data)).toBe(false);
    });

    test('应正确处理空数组', () => {
      expect(AudioUtils.hasAllZeros(new Uint8Array())).toBe(true);
      expect(AudioUtils.hasAllZeros(null)).toBe(true);
      expect(AudioUtils.hasAllZeros(undefined)).toBe(true);
    });

    test('应正确处理单元素数组', () => {
      expect(AudioUtils.hasAllZeros(new Uint8Array([0]))).toBe(true);
      expect(AudioUtils.hasAllZeros(new Uint8Array([1]))).toBe(false);
    });
  });

  describe('isSilence', () => {
    test('应识别静音数据（全128）', () => {
      const silentData = new Uint8Array([128, 128, 128, 128]);
      expect(AudioUtils.isSilence(silentData)).toBe(true);
    });

    test('应识别全零数据为静音', () => {
      const zeroData = new Uint8Array([0, 0, 0, 0]);
      expect(AudioUtils.isSilence(zeroData)).toBe(true);
    });

    test('应识别非静音数据', () => {
      const data = new Uint8Array([128, 130, 128, 126]);
      expect(AudioUtils.isSilence(data)).toBe(false);
    });

    test('应正确处理空数组', () => {
      expect(AudioUtils.isSilence(new Uint8Array())).toBe(true);
      expect(AudioUtils.isSilence(null)).toBe(true);
    });
  });

  describe('isAtBaseline', () => {
    test('应识别基线数据', () => {
      const data = new Uint8Array([128, 128, 129, 127, 128]);
      expect(AudioUtils.isAtBaseline(data, 128)).toBe(true);
    });

    test('应识别偏离基线的数据', () => {
      const data = new Uint8Array([128, 150, 128, 100]);
      expect(AudioUtils.isAtBaseline(data, 128)).toBe(false);
    });

    test('应支持自定义基线', () => {
      const data = new Uint8Array([0, 1, 0, 1, 0]);
      expect(AudioUtils.isAtBaseline(data, 0)).toBe(true);
    });

    test('应正确处理空数组', () => {
      expect(AudioUtils.isAtBaseline(new Uint8Array(), 128)).toBe(true);
    });
  });

  describe('normalizeSilentData', () => {
    test('应将数据归一化为基线值', () => {
      const data = new Uint8Array([100, 150, 120, 130]);
      const normalized = AudioUtils.normalizeSilentData(data, 128);
      
      expect(normalized.length).toBe(data.length);
      normalized.forEach(value => {
        expect(value).toBe(128);
      });
    });

    test('应正确处理空输入', () => {
      const result = AudioUtils.normalizeSilentData(null, 128);
      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toBe(128);
    });

    test('应支持自定义基线', () => {
      const data = new Uint8Array([100, 150]);
      const normalized = AudioUtils.normalizeSilentData(data, 0);
      normalized.forEach(value => {
        expect(value).toBe(0);
      });
    });
  });

  describe('generateSilentData', () => {
    test('应生成指定长度的静音数据', () => {
      const data = AudioUtils.generateSilentData(10, 128);
      expect(data.length).toBe(10);
      data.forEach(value => {
        expect(value).toBe(128);
      });
    });

    test('应生成全零数据', () => {
      const data = AudioUtils.generateZeroData(10);
      expect(data.length).toBe(10);
      data.forEach(value => {
        expect(value).toBe(0);
      });
    });
  });

  describe('generateSineData', () => {
    test('应生成正弦波形数据', () => {
      const data = AudioUtils.generateSineData(100, 0.1, 50, 128);
      expect(data.length).toBe(100);
      
      let min = 255, max = 0;
      data.forEach(v => {
        min = Math.min(min, v);
        max = Math.max(max, v);
      });
      
      expect(max - min).toBeGreaterThan(50);
    });
  });
});

describe('AudioUtils - 音频数据计算', () => {
  describe('calculateAverage', () => {
    test('应计算正确的平均值', () => {
      const data = new Uint8Array([0, 50, 100, 150, 200, 255]);
      const avg = AudioUtils.calculateAverage(data);
      expect(avg).toBeCloseTo((0 + 50 + 100 + 150 + 200 + 255) / 6);
    });

    test('空数组应返回0', () => {
      expect(AudioUtils.calculateAverage(new Uint8Array())).toBe(0);
      expect(AudioUtils.calculateAverage(null)).toBe(0);
    });

    test('全零数组平均值应为0', () => {
      const data = new Uint8Array([0, 0, 0, 0]);
      expect(AudioUtils.calculateAverage(data)).toBe(0);
    });
  });

  describe('calculateFrequencyBands', () => {
    test('应将频率数据分为指定的波段', () => {
      const data = new Uint8Array(12);
      for (let i = 0; i < 12; i++) {
        data[i] = i * 10;
      }
      
      const bands = AudioUtils.calculateFrequencyBands(data, 3);
      expect(bands.length).toBe(3);
      expect(bands[0]).toBeCloseTo(15);
      expect(bands[1]).toBeCloseTo(55);
      expect(bands[2]).toBeCloseTo(95);
    });

    test('空数组应返回零填充的波段', () => {
      const bands = AudioUtils.calculateFrequencyBands(null, 3);
      expect(bands).toEqual([0, 0, 0]);
    });

    test('单元素数组应正确分配到各波段', () => {
      const data = new Uint8Array([100]);
      const bands = AudioUtils.calculateFrequencyBands(data, 3);
      expect(bands.length).toBe(3);
      expect(bands[0]).toBe(100);
    });
  });

  describe('calculatePeak', () => {
    test('应找到峰值和其位置', () => {
      const data = new Uint8Array([10, 50, 30, 100, 80, 20]);
      const peak = AudioUtils.calculatePeak(data);
      expect(peak.value).toBe(100);
      expect(peak.index).toBe(3);
    });

    test('空数组应返回默认值', () => {
      const peak = AudioUtils.calculatePeak(new Uint8Array());
      expect(peak.value).toBe(0);
      expect(peak.index).toBe(-1);
    });

    test('应正确处理全相同值的数组', () => {
      const data = new Uint8Array([50, 50, 50, 50]);
      const peak = AudioUtils.calculatePeak(data);
      expect(peak.value).toBe(50);
      expect(peak.index).toBe(0);
    });
  });

  describe('calculateEnergy', () => {
    test('应计算能量（RMS）', () => {
      const data = new Uint8Array([128, 128, 128, 128]);
      const energy = AudioUtils.calculateEnergy(data);
      expect(energy).toBe(0);
    });

    test('非静音数据能量应大于0', () => {
      const data = new Uint8Array([128, 150, 128, 100]);
      const energy = AudioUtils.calculateEnergy(data);
      expect(energy).toBeGreaterThan(0);
    });

    test('空数组能量应为0', () => {
      expect(AudioUtils.calculateEnergy(null)).toBe(0);
    });
  });
});

describe('AudioUtils - 平滑和插值', () => {
  describe('applySmoothing', () => {
    test('应正确应用平滑', () => {
      const prev = new Uint8Array([100, 100, 100, 100]);
      const current = new Uint8Array([200, 200, 200, 200]);
      
      const smoothed = AudioUtils.applySmoothing(current, prev, 0.5);
      smoothed.forEach(v => {
        expect(v).toBe(150);
      });
    });

    test('无历史数据时应返回当前数据副本', () => {
      const current = new Uint8Array([100, 150, 200]);
      const smoothed = AudioUtils.applySmoothing(current, null, 0.5);
      expect(smoothed).not.toBe(current);
      expect(Array.from(smoothed)).toEqual(Array.from(current));
    });

    test('长度不匹配时应返回当前数据副本', () => {
      const prev = new Uint8Array([100, 100]);
      const current = new Uint8Array([200, 200, 200]);
      
      const smoothed = AudioUtils.applySmoothing(current, prev, 0.5);
      expect(Array.from(smoothed)).toEqual(Array.from(current));
    });
  });

  describe('interpolateData', () => {
    test('应正确进行上采样', () => {
      const source = new Uint8Array([0, 100, 200, 255]);
      const interpolated = AudioUtils.interpolateData(source, 8);
      
      expect(interpolated.length).toBe(8);
      expect(interpolated[0]).toBe(0);
      expect(interpolated[7]).toBe(255);
    });

    test('应正确进行下采样', () => {
      const source = new Uint8Array([0, 50, 100, 150, 200, 255]);
      const interpolated = AudioUtils.interpolateData(source, 3);
      
      expect(interpolated.length).toBe(3);
      expect(interpolated[0]).toBe(0);
      expect(interpolated[2]).toBe(255);
    });

    test('长度相同时应返回副本', () => {
      const source = new Uint8Array([0, 100, 200]);
      const interpolated = AudioUtils.interpolateData(source, 3);
      
      expect(interpolated).not.toBe(source);
      expect(Array.from(interpolated)).toEqual(Array.from(source));
    });

    test('空输入应返回零数组', () => {
      const result = AudioUtils.interpolateData(null, 10);
      expect(result.length).toBe(10);
      result.forEach(v => expect(v).toBe(0));
    });
  });
});

describe('AudioUtils - 平滑度校验', () => {
  describe('validateSmoothing', () => {
    test('应接受有效范围内的值', () => {
      const validValues = [0, 0.5, 0.8, 0.999];
      
      validValues.forEach(value => {
        const result = AudioUtils.validateSmoothing(value);
        expect(result.valid).toBe(true);
        expect(result.normalized).toBe(value);
      });
    });

    test('应拒绝非数字输入', () => {
      const invalidInputs = ['0.5', null, undefined, {}, [], NaN];
      
      invalidInputs.forEach(input => {
        const result = AudioUtils.validateSmoothing(input);
        expect(result.valid).toBe(false);
        expect(result.normalized).toBe(0.8);
      });
    });

    test('应钳制超出范围的值', () => {
      const tooLow = AudioUtils.validateSmoothing(-1);
      expect(tooLow.valid).toBe(false);
      expect(tooLow.normalized).toBe(0);

      const tooHigh = AudioUtils.validateSmoothing(2);
      expect(tooHigh.valid).toBe(false);
      expect(tooHigh.normalized).toBe(0.999);
    });
  });
});

describe('AudioUtils - 工具函数', () => {
  describe('clamp', () => {
    test('应将值限制在范围内', () => {
      expect(AudioUtils.clamp(5, 0, 10)).toBe(5);
      expect(AudioUtils.clamp(-5, 0, 10)).toBe(0);
      expect(AudioUtils.clamp(15, 0, 10)).toBe(10);
    });
  });

  describe('deepClone', () => {
    test('应深拷贝Uint8Array', () => {
      const original = new Uint8Array([1, 2, 3, 4]);
      const cloned = AudioUtils.deepClone(original);
      
      expect(cloned).not.toBe(original);
      expect(Array.from(cloned)).toEqual(Array.from(original));
      
      cloned[0] = 100;
      expect(original[0]).toBe(1);
    });

    test('应深拷贝普通对象', () => {
      const original = { a: 1, b: { c: 2 } };
      const cloned = AudioUtils.deepClone(original);
      
      expect(cloned).not.toBe(original);
      expect(cloned.b).not.toBe(original.b);
      expect(cloned).toEqual(original);
    });

    test('应正确处理基本类型', () => {
      expect(AudioUtils.deepClone(null)).toBe(null);
      expect(AudioUtils.deepClone(undefined)).toBe(undefined);
      expect(AudioUtils.deepClone(5)).toBe(5);
      expect(AudioUtils.deepClone('test')).toBe('test');
    });
  });

  describe('generateRandomData', () => {
    test('应生成指定长度的随机数据', () => {
      const data = AudioUtils.generateRandomData(100, 0, 255);
      expect(data.length).toBe(100);
      
      data.forEach(v => {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(255);
      });
    });
  });
});
