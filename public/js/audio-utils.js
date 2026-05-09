(function(global) {
  'use strict';
  
  const AudioUtils = {
    VALID_FFT_SIZES: [32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768],
    MIN_FFT_SIZE: 32,
    MAX_FFT_SIZE: 32768,
    MIN_SMOOTHING: 0,
    MAX_SMOOTHING: 0.999,
    
    validateFFTSize: function(size) {
      if (typeof size !== 'number' || isNaN(size)) {
        return {
          valid: false,
          reason: 'FFT大小必须是数字',
          normalized: 1024
        };
      }
      
      if (!Number.isInteger(size)) {
        return {
          valid: false,
          reason: 'FFT大小必须是整数',
          normalized: 1024
        };
      }
      
      if (size < this.MIN_FFT_SIZE || size > this.MAX_FFT_SIZE) {
        return {
          valid: false,
          reason: `FFT大小必须在 ${this.MIN_FFT_SIZE} 到 ${this.MAX_FFT_SIZE} 之间`,
          normalized: this.clamp(size, this.MIN_FFT_SIZE, this.MAX_FFT_SIZE)
        };
      }
      
      if ((size & (size - 1)) !== 0) {
        return {
          valid: false,
          reason: 'FFT大小必须是2的幂',
          normalized: this.nearestPowerOfTwo(size)
        };
      }
      
      if (!this.VALID_FFT_SIZES.includes(size)) {
        return {
          valid: false,
          reason: 'FFT大小不是Web Audio API支持的有效值',
          normalized: this.closestValidFFTSize(size)
        };
      }
      
      return {
        valid: true,
        reason: 'FFT大小有效',
        normalized: size
      };
    },
    
    validateSmoothing: function(value) {
      if (typeof value !== 'number' || isNaN(value)) {
        return {
          valid: false,
          reason: '平滑度必须是数字',
          normalized: 0.8
        };
      }
      
      if (value < this.MIN_SMOOTHING || value > this.MAX_SMOOTHING) {
        return {
          valid: false,
          reason: `平滑度必须在 ${this.MIN_SMOOTHING} 到 ${this.MAX_SMOOTHING} 之间`,
          normalized: this.clamp(value, this.MIN_SMOOTHING, this.MAX_SMOOTHING)
        };
      }
      
      return {
        valid: true,
        reason: '平滑度有效',
        normalized: value
      };
    },
    
    isSilence: function(dataArray) {
      if (!dataArray || dataArray.length === 0) {
        return true;
      }
      
      for (let i = 0; i < dataArray.length; i++) {
        if (dataArray[i] !== 128 && dataArray[i] !== 0) {
          return false;
        }
      }
      return true;
    },
    
    hasAllZeros: function(dataArray) {
      if (!dataArray || dataArray.length === 0) {
        return true;
      }
      
      for (let i = 0; i < dataArray.length; i++) {
        if (dataArray[i] !== 0) {
          return false;
        }
      }
      return true;
    },
    
    isAtBaseline: function(dataArray, baseline = 128) {
      if (!dataArray || dataArray.length === 0) {
        return true;
      }
      
      for (let i = 0; i < dataArray.length; i++) {
        if (Math.abs(dataArray[i] - baseline) > 1) {
          return false;
        }
      }
      return true;
    },
    
    normalizeSilentData: function(dataArray, baseline = 128) {
      if (!dataArray) {
        return new Uint8Array([baseline]);
      }
      
      const normalized = new Uint8Array(dataArray.length);
      for (let i = 0; i < dataArray.length; i++) {
        normalized[i] = baseline;
      }
      return normalized;
    },
    
    calculateAverage: function(dataArray) {
      if (!dataArray || dataArray.length === 0) {
        return 0;
      }
      
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      return sum / dataArray.length;
    },
    
    calculateFrequencyBands: function(frequencyData, bands = 3) {
      if (!frequencyData || frequencyData.length === 0) {
        return new Array(bands).fill(0);
      }
      
      const result = [];
      const samplesPerBand = Math.max(1, Math.floor(frequencyData.length / bands));
      
      for (let b = 0; b < bands; b++) {
        let sum = 0;
        let count = 0;
        const start = b * samplesPerBand;
        const end = Math.min(start + samplesPerBand, frequencyData.length);
        
        for (let i = start; i < end; i++) {
          sum += frequencyData[i];
          count++;
        }
        
        result.push(count > 0 ? sum / count : 0);
      }
      
      return result;
    },
    
    calculatePeak: function(dataArray) {
      if (!dataArray || dataArray.length === 0) {
        return { value: 0, index: -1 };
      }
      
      let max = dataArray[0];
      let maxIndex = 0;
      
      for (let i = 1; i < dataArray.length; i++) {
        if (dataArray[i] > max) {
          max = dataArray[i];
          maxIndex = i;
        }
      }
      
      return { value: max, index: maxIndex };
    },
    
    calculateEnergy: function(dataArray) {
      if (!dataArray || dataArray.length === 0) {
        return 0;
      }
      
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const normalized = (dataArray[i] - 128) / 128;
        sum += normalized * normalized;
      }
      return Math.sqrt(sum / dataArray.length);
    },
    
    clamp: function(value, min, max) {
      return Math.min(Math.max(value, min), max);
    },
    
    nearestPowerOfTwo: function(n) {
      if (n <= 0) return 1;
      return Math.pow(2, Math.round(Math.log(n) / Math.log(2)));
    },
    
    closestValidFFTSize: function(size) {
      let closest = this.VALID_FFT_SIZES[0];
      let minDiff = Math.abs(size - closest);
      
      for (let i = 1; i < this.VALID_FFT_SIZES.length; i++) {
        const diff = Math.abs(size - this.VALID_FFT_SIZES[i]);
        if (diff < minDiff) {
          minDiff = diff;
          closest = this.VALID_FFT_SIZES[i];
        }
      }
      
      return closest;
    },
    
    generateSilentData: function(length, baseline = 128) {
      const data = new Uint8Array(length);
      for (let i = 0; i < length; i++) {
        data[i] = baseline;
      }
      return data;
    },
    
    generateZeroData: function(length) {
      return new Uint8Array(length);
    },
    
    generateRandomData: function(length, min = 0, max = 255) {
      const data = new Uint8Array(length);
      for (let i = 0; i < length; i++) {
        data[i] = Math.floor(Math.random() * (max - min + 1)) + min;
      }
      return data;
    },
    
    generateSineData: function(length, frequency = 0.1, amplitude = 100, baseline = 128) {
      const data = new Uint8Array(length);
      for (let i = 0; i < length; i++) {
        data[i] = baseline + Math.sin(i * frequency) * amplitude;
      }
      return data;
    },
    
    applySmoothing: function(currentData, previousData, smoothingFactor) {
      if (!currentData) return previousData || new Uint8Array(0);
      if (!previousData || previousData.length !== currentData.length) {
        return new Uint8Array(currentData);
      }
      
      const result = new Uint8Array(currentData.length);
      const inverseFactor = 1 - smoothingFactor;
      
      for (let i = 0; i < currentData.length; i++) {
        result[i] = Math.round(
          smoothingFactor * previousData[i] + inverseFactor * currentData[i]
        );
      }
      
      return result;
    },
    
    interpolateData: function(sourceData, targetLength) {
      if (!sourceData || sourceData.length === 0) {
        return new Uint8Array(targetLength);
      }
      
      if (sourceData.length === targetLength) {
        return new Uint8Array(sourceData);
      }
      
      const result = new Uint8Array(targetLength);
      const scale = (sourceData.length - 1) / (targetLength - 1);
      
      for (let i = 0; i < targetLength; i++) {
        const srcIndex = i * scale;
        const lower = Math.floor(srcIndex);
        const upper = Math.min(lower + 1, sourceData.length - 1);
        const fraction = srcIndex - lower;
        
        result[i] = Math.round(
          sourceData[lower] * (1 - fraction) + sourceData[upper] * fraction
        );
      }
      
      return result;
    },
    
    deepClone: function(obj) {
      if (obj === null || typeof obj !== 'object') {
        return obj;
      }
      
      if (obj instanceof Uint8Array) {
        return new Uint8Array(obj);
      }
      
      if (Array.isArray(obj)) {
        return obj.map(item => this.deepClone(item));
      }
      
      const cloned = {};
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          cloned[key] = this.deepClone(obj[key]);
        }
      }
      return cloned;
    }
  };
  
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioUtils;
  } else {
    global.AudioUtils = AudioUtils;
  }
  
})(typeof window !== 'undefined' ? window : global);
