class PcmPlaybackProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.sourceSampleRate = options.processorOptions?.sourceSampleRate || 24000;
    this.outputSampleRate = sampleRate;
    this.queue = [];
    this.offset = 0;
    this.levelSumSquares = 0;
    this.levelSampleCount = 0;
    this.port.onmessage = (event) => {
      const message = event.data || {};
      if (message.type === 'clear') {
        this.queue = [];
        this.offset = 0;
        this.levelSumSquares = 0;
        this.levelSampleCount = 0;
        this.port.postMessage({ type: 'playbackLevel', level: 0, isPlaying: false });
        return;
      }
      if (message.type === 'audio' && message.buffer) {
        this.enqueue(message.buffer);
      }
    };
  }

  enqueue(buffer) {
    if (!buffer || buffer.byteLength < 2) {
      return;
    }
    const alignedBytes = buffer.byteLength - (buffer.byteLength % 2);
    const pcm = new Int16Array(buffer, 0, alignedBytes / 2);
    if (pcm.length === 0) {
      return;
    }

    const outputLength = Math.max(1, Math.floor((pcm.length * this.outputSampleRate) / this.sourceSampleRate));
    const output = new Float32Array(outputLength);
    for (let i = 0; i < outputLength; i += 1) {
      const sourcePosition = (i * this.sourceSampleRate) / this.outputSampleRate;
      const index = Math.floor(sourcePosition);
      const fraction = sourcePosition - index;
      const current = (pcm[index] || 0) / 32768;
      const next = (pcm[Math.min(index + 1, pcm.length - 1)] || 0) / 32768;
      output[i] = current + (next - current) * fraction;
    }

    this.queue.push(output);
  }

  nextSample() {
    while (this.queue.length > 0) {
      const head = this.queue[0];
      if (this.offset < head.length) {
        const value = head[this.offset];
        this.offset += 1;
        return value;
      }
      this.queue.shift();
      this.offset = 0;
    }
    return 0;
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || output.length === 0) {
      return true;
    }

    let sum = 0;
    const firstChannel = output[0];
    for (let i = 0; i < firstChannel.length; i += 1) {
      const value = this.nextSample();
      sum += value * value;
      for (let channel = 0; channel < output.length; channel += 1) {
        output[channel][i] = value;
      }
    }

    this.levelSumSquares += sum;
    this.levelSampleCount += firstChannel.length;
    this.levelTick = (this.levelTick || 0) + 1;
    if (this.levelTick >= 18) {
      this.levelTick = 0;
      const rms = Math.sqrt(this.levelSumSquares / Math.max(1, this.levelSampleCount));
      this.levelSumSquares = 0;
      this.levelSampleCount = 0;
      const isPlaying = this.queue.length > 0 || rms > 0.005;
      this.port.postMessage({
        type: 'playbackLevel',
        level: Math.min(1, rms * 8),
        isPlaying,
      });
    }

    return true;
  }
}

registerProcessor('pcm-playback-processor', PcmPlaybackProcessor);
