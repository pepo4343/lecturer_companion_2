class PcmCaptureProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        this.targetSampleRate = 16_000;
        this.ratio = sampleRate / this.targetSampleRate;
        this.previousSample = 0;
        this.hasPreviousSample = false;
        this.distanceToNextOutput = 0;
        this.output = new Float32Array(512);
        this.outputOffset = 0;
    }

    emit(sample) {
        this.output[this.outputOffset] = sample;
        this.outputOffset += 1;

        if (this.outputOffset === this.output.length) {
            const completed = this.output;
            this.port.postMessage(completed, [completed.buffer]);
            this.output = new Float32Array(512);
            this.outputOffset = 0;
        }
    }

    process(inputs) {
        const channel = inputs[0]?.[0];
        if (!channel || channel.length === 0) {
            return true;
        }

        for (const currentSample of channel) {
            if (!this.hasPreviousSample) {
                this.previousSample = currentSample;
                this.hasPreviousSample = true;
                this.emit(currentSample);
                this.distanceToNextOutput = this.ratio;
                continue;
            }

            while (this.distanceToNextOutput <= 1) {
                const sample =
                    this.previousSample +
                    (currentSample - this.previousSample) *
                        this.distanceToNextOutput;
                this.emit(sample);
                this.distanceToNextOutput += this.ratio;
            }

            this.distanceToNextOutput -= 1;
            this.previousSample = currentSample;
        }

        return true;
    }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
