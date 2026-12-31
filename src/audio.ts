export interface Capture {
  track: MediaStreamTrack;
  level(): number;
  stop(): void;
}

export async function captureMicrophone(onEnded: () => void): Promise<Capture> {
  return wrap(
    await navigator.mediaDevices.getUserMedia({
      // Echo cancellation would erase voices coming out of the computer's own speakers.
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    }),
    onEnded,
    false,
  );
}
/** `streamId` comes from chrome.tabCapture.getMediaStreamId, which needs the user to have clicked the extension on that tab. */
export async function captureTab(streamId: string, onEnded: () => void): Promise<Capture> {
  return wrap(
    await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId },
      } as MediaTrackConstraints,
    }),
    onEnded,
    true,
  );
}
function wrap(stream: MediaStream, onEnded: () => void, playBack: boolean): Capture {
  const ctx = new AudioContext(),
    src = ctx.createMediaStreamSource(stream),
    meter = ctx.createAnalyser(),
    buf = new Float32Array(meter.fftSize);
  src.connect(meter);
  if (playBack) src.connect(ctx.destination); // capturing a tab mutes it for the user unless we play it back
  const track = stream.getAudioTracks()[0]!;
  track.onended = onEnded; // unplugged, tab closed, or permission revoked
  return {
    track,
    stop() {
      track.onended = null;
      track.stop();
      void ctx.close();
    },
    level() {
      meter.getFloatTimeDomainData(buf);
      return Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
    },
  };
}
