class MicCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetSampleRate = options.processorOptions?.targetSampleRate || 16000;
    this.chunkSamples = options.processorOptions?.chunkSamples || 1600;
    this.sourceSampleRate = sampleRate;
    this.ratio = this.sourceSampleRate / this.targetSampleRate;
    this.pending = [];
    this.output = [];
    this.readOffset = 0;
    this.levelTick = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input || input.length === 0) {
      return true;
    }

    let sum = 0;
    for (let i = 0; i < input.length; i += 1) {
      const sample = input[i];
      this.pending.push(sample);
      sum += sample * sample;
    }

    while (this.readOffset + 1 < this.pending.length) {
      const index = Math.floor(this.readOffset);
      const fraction = this.readOffset - index;
      const current = this.pending[index] || 0;
      const next = this.pending[index + 1] || current;
      const sample = current + (next - current) * fraction;
      this.output.push(Math.max(-1, Math.min(1, sample)));
      this.readOffset += this.ratio;

      if (this.output.length >= this.chunkSamples) {
        const pcm = new Int16Array(this.output.length);
        for (let i = 0; i < this.output.length; i += 1) {
          const value = this.output[i];
          pcm[i] = value < 0 ? value * 0x8000 : value * 0x7fff;
        }
        this.port.postMessage({ type: 'audio', buffer: pcm.buffer }, [pcm.buffer]);
        this.output = [];
      }
    }

    if (this.readOffset > 4096) {
      const consumed = Math.floor(this.readOffset);
      this.pending = this.pending.slice(consumed);
      this.readOffset -= consumed;
    }

    this.levelTick += 1;
    if (this.levelTick >= 38) {
      this.levelTick = 0;
      const rms = Math.sqrt(sum / input.length);
      this.port.postMessage({ type: 'level', level: Math.min(1, rms * 10) });
    }

    return true;
  }
}

registerProcessor('mic-capture-processor', MicCaptureProcessor);
