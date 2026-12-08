class Capture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.remaining = Math.round(sampleRate * options.processorOptions.seconds);
  }
  process(inputs) {
    const mono = inputs[0]?.[0];
    if (mono?.length) {
      const block = mono.slice(0, this.remaining);
      this.port.postMessage(block, [block.buffer]);
      this.remaining -= block.length;
      if (!this.remaining) {
        this.port.postMessage("complete");
        return false;
      }
    }
    return true;
  }
}
registerProcessor("practice-capture", Capture);
