export async function startCapture(
  seconds: number,
  onComplete: () => void,
  onInterrupted: () => void,
) {
  if (
    !navigator.mediaDevices?.getUserMedia ||
    !globalThis.AudioContext ||
    !globalThis.AudioWorkletNode
  )
    throw new Error(
      "This browser cannot record here. Open the studio over HTTPS or localhost in a browser with microphone and Web Audio support.",
    );
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1 },
    video: false,
  });
  let ctx: AudioContext | undefined;
  try {
    ctx = new AudioContext();
    await ctx.resume();
    await ctx.audioWorklet.addModule("/capture.js");
    const context = ctx;
    const source = context.createMediaStreamSource(stream);
    const recorder = new AudioWorkletNode(context, "practice-capture", {
      channelCount: 1,
      channelCountMode: "explicit",
      processorOptions: { seconds },
    });
    const mute = context.createGain();
    mute.gain.value = 0;
    source.connect(recorder).connect(mute).connect(context.destination);
    const chunks: Float32Array[] = [];
    recorder.port.onmessage = (e) => {
      if (e.data === "complete") onComplete();
      else chunks.push(e.data);
    };
    stream.getAudioTracks()[0].onended = onInterrupted;
    function release() {
      stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      recorder.disconnect();
      source.disconnect();
      recorder.port.close();
      void context.close();
    }
    return {
      discard: release,
      finish() {
        release();
        // A mono 16 kHz take fits below 10 MB even at the five-minute limit.
        const inputSize = chunks.reduce((n, c) => n + c.length, 0);
        const rate = Math.min(16000, context.sampleRate);
        const ratio = context.sampleRate / rate;
        const size = Math.floor(inputSize / ratio);
        const view = new DataView(new ArrayBuffer(44 + size * 2));
        const tag = (s: string, offset: number) =>
          [...s].forEach((ch, i) =>
            view.setUint8(offset + i, ch.charCodeAt(0)),
          );
        tag("RIFF", 0);
        view.setUint32(4, 36 + size * 2, true);
        tag("WAVEfmt ", 8);
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, rate, true);
        view.setUint32(28, rate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        tag("data", 36);
        view.setUint32(40, size * 2, true);
        let input = 0,
          output = 0,
          sum = 0,
          count = 0;
        for (const block of chunks)
          for (const sample of block) {
            input++;
            sum += sample;
            count++;
            if (input >= Math.round((output + 1) * ratio) && output < size) {
              view.setInt16(
                44 + 2 * output,
                Math.max(-1, Math.min(1, sum / count)) * 32767,
                true,
              );
              output++;
              sum = 0;
              count = 0;
            }
          }
        return new Blob([view.buffer], { type: "audio/wav" });
      },
    };
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    if (ctx) void ctx.close();
    throw e;
  }
}
