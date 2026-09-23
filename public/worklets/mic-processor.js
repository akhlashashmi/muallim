class MicCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetSampleRate = options.processorOptions?.targetSampleRate || 16000;
    this.chunkSamples = options.processorOptions?.chunkSamples || 1600; // 100ms at 16kHz
    this.sourceSampleRate = sampleRate;
    this.ratio = this.sourceSampleRate / this.targetSampleRate;

    // Fixed chunk output buffer (1600 Int16 samples)
    this.pcmChunk = new Int16Array(this.chunkSamples);
    this.pcmIndex = 0;

    // Resampling state: fractional index and last sample across block boundaries
    this.resampleIndex = 0;
    this.lastInputSample = 0;

    // Continuous RMS level accumulation across 100% of samples
    this.rmsSumSquares = 0;
    this.rmsSampleCount = 0;
    this.levelTickSamples = 0;
    this.levelIntervalSamples = Math.floor(this.sourceSampleRate * 0.05); // ~50ms
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input || input.length === 0) {
      return true;
    }

    const inputLen = input.length;

    // 1. Continuous RMS accumulation across ALL input samples
    for (let i = 0; i < inputLen; i += 1) {
      const s = input[i];
      this.rmsSumSquares += s * s;
    }
    this.rmsSampleCount += inputLen;
    this.levelTickSamples += inputLen;

    if (this.levelTickSamples >= this.levelIntervalSamples) {
      const rms = Math.sqrt(this.rmsSumSquares / Math.max(1, this.rmsSampleCount));
      // Boost RMS to standard 0..1 UI level
      this.port.postMessage({ type: 'level', level: Math.min(1, rms * 6) });
      this.rmsSumSquares = 0;
      this.rmsSampleCount = 0;
      this.levelTickSamples = 0;
    }

    // 2. Resampling from sourceSampleRate to targetSampleRate (16kHz)
    if (Math.abs(this.sourceSampleRate - this.targetSampleRate) < 1) {
      // 1:1 direct copy if sample rates match
      for (let i = 0; i < inputLen; i += 1) {
        const s = Math.max(-1, Math.min(1, input[i]));
        this.pcmChunk[this.pcmIndex] = s < 0 ? s * 0x8000 : s * 0x7fff;
        this.pcmIndex += 1;
        if (this.pcmIndex >= this.chunkSamples) {
          const chunkBuffer = this.pcmChunk.buffer.slice(0);
          this.port.postMessage({ type: 'audio', buffer: chunkBuffer }, [chunkBuffer]);
          this.pcmIndex = 0;
        }
      }
      return true;
    }

    // Resampling with linear interpolation
    let srcIdx = this.resampleIndex;
    while (srcIdx < inputLen) {
      const idxFloor = Math.floor(srcIdx);
      const frac = srcIdx - idxFloor;
      const s0 = idxFloor >= 0 ? input[idxFloor] : this.lastInputSample;
      const s1 = (idxFloor + 1 < inputLen) ? input[idxFloor + 1] : input[inputLen - 1];
      const interpolated = s0 + (s1 - s0) * frac;
      const clamped = Math.max(-1, Math.min(1, interpolated));

      this.pcmChunk[this.pcmIndex] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      this.pcmIndex += 1;

      if (this.pcmIndex >= this.chunkSamples) {
        const chunkBuffer = this.pcmChunk.buffer.slice(0);
        this.port.postMessage({ type: 'audio', buffer: chunkBuffer }, [chunkBuffer]);
        this.pcmIndex = 0;
      }

      srcIdx += this.ratio;
    }

    // Carry over phase offset and last sample into next block
    this.resampleIndex = srcIdx - inputLen;
    this.lastInputSample = input[inputLen - 1];

    return true;
  }
}

registerProcessor('mic-capture-processor', MicCaptureProcessor);
