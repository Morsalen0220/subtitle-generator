/**
 * audio-extractor.js
 * Decodes video/audio files in-browser via Web Audio API and resamples to
 * 16,000 Hz Mono Float32 PCM for TinyASR, with optional peak normalization.
 */

const TARGET_SAMPLE_RATE = 16000;

/**
 * Read video dimensions and duration using an off-DOM HTMLVideoElement.
 * @param {string} objectUrl
 * @returns {Promise<{width:number, height:number, duration:number}>}
 */
export function probeVideoMetadata(objectUrl) {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.playsInline = true;

    const cleanup = () => {
      v.removeAttribute("src");
      v.load();
    };

    v.onloadedmetadata = () => {
      const hasVideoTrack = v.videoWidth > 0 && v.videoHeight > 0;
      const meta = {
        width: hasVideoTrack ? v.videoWidth : 1080,
        height: hasVideoTrack ? v.videoHeight : 1920,
        duration: Number.isFinite(v.duration) ? v.duration : 0,
        hasVideoTrack,
      };
      cleanup();
      resolve(meta);
    };

    v.onerror = () => {
      cleanup();
      reject(new Error("Could not read media metadata. Please select a valid video or audio file."));
    };

    v.src = objectUrl;
  });
}

/**
 * Extract 16kHz Mono Float32Array PCM from a File/Blob.
 * @param {File|Blob} file
 * @param {object} [options]
 * @param {boolean} [options.normalize=true] Peak normalize quiet audio to -1 dBFS
 * @param {(msg:string)=>void} [options.onStatus]
 * @returns {Promise<{pcm: Float32Array, duration: number, peakDb: number}>}
 */
export async function extractPcm16k(file, { normalize = true, onStatus = null } = {}) {
  if (onStatus) onStatus("Decoding audio track…");

  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();

  let decoded;
  try {
    decoded = await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close().catch(() => {});
  }

  if (onStatus) onStatus("Resampling to 16kHz Mono PCM…");

  const targetLength = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE));
  const offlineCtx = new OfflineAudioContext(1, targetLength, TARGET_SAMPLE_RATE);
  const source = offlineCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  const pcm = rendered.getChannelData(0).slice();

  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > peak) peak = a;
  }

  const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -120;

  // Normalize quiet audio up to 0.89 (-1 dBFS) while avoiding amplifying pure silence
  if (normalize && peak > 0.002 && peak < 0.75) {
    const gain = Math.min(10, 0.89 / peak);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
    }
  }

  return {
    pcm,
    duration: decoded.duration,
    peakDb,
  };
}
