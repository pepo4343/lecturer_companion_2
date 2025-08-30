class PCMProcessor extends AudioWorkletProcessor {
    process(inputs) {
      const pcmData = inputs[0][0];
      if (pcmData) {
        this.port.postMessage(pcmData);
      }
      return true;
    }
  }
  registerProcessor('pcm-processor', PCMProcessor);