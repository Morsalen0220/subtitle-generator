/**
 * video-exporter.js
 * Dual-mode client-side video exporter:
 *   1. Primary (Pro Mode): WebCodecs API (VideoEncoder H.264 + AudioEncoder AAC) + mp4-muxer -> .MP4
 *   2. Fallback (Universal): canvas.captureStream() + AudioContext + MediaRecorder -> .WebM
 */
import { renderFrame } from "./canvas-renderer.js?v=20270101f";

let mp4MuxerMod = null;

async function getMp4Muxer() {
  if (!mp4MuxerMod) {
    mp4MuxerMod = await import("./vendor/mp4-muxer.mjs");
  }
  return mp4MuxerMod;
}

export async function supportsWebCodecsMP4() {
  if (
    typeof VideoEncoder === "undefined" ||
    typeof VideoFrame === "undefined"
  ) {
    return false;
  }
  try {
    const check = await VideoEncoder.isConfigSupported({
      codec: "avc1.640028",
      width: 1080,
      height: 1920,
      bitrate: 5_000_000,
      framerate: 30,
    });
    return Boolean(check.supported);
  } catch {
    return false;
  }
}

function seekVideo(videoEl, timeSec) {
  return new Promise((resolve) => {
    const target = Math.max(0, Math.min(timeSec, Math.max(0, videoEl.duration - 0.01)));
    if (Math.abs(videoEl.currentTime - target) < 0.002 && videoEl.readyState >= 2) {
      resolve();
      return;
    }
    const onSeeked = () => {
      videoEl.removeEventListener("seeked", onSeeked);
      resolve();
    };
    videoEl.addEventListener("seeked", onSeeked, { once: true });
    videoEl.currentTime = target;
  });
}

const QUALITY_PROFILES = {
  standard: { videoMbps1080: 6, audioKbps: 128 },
  high: { videoMbps1080: 12, audioKbps: 192 },
  ultra: { videoMbps1080: 20, audioKbps: 256 },
};

function computeBitrates(width, height, fps, quality = "high") {
  const prof = QUALITY_PROFILES[quality] || QUALITY_PROFILES.high;
  const pixelScale = Math.max(0.45, Math.min(3.5, (width * height) / (1920 * 1080)));
  const fpsScale = fps >= 50 ? 1.35 : 1.0;
  const videoBitrate = Math.round(prof.videoMbps1080 * 1_000_000 * pixelScale * fpsScale);
  const audioBitrate = prof.audioKbps * 1000;
  return {
    videoBitrate: Math.min(45_000_000, Math.max(2_500_000, videoBitrate)),
    audioBitrate,
  };
}

/**
 * Primary Pro Mode Export: Frame-by-frame WebCodecs H.264 + AAC -> MP4
 */
export async function exportMP4WebCodecs({
  videoFile = null,
  videoUrl = null,
  state,
  fps = 30,
  quality = "high",
  backgroundMode = "video",
  onProgress = null,
  signal = null,
}) {
  const { Muxer, ArrayBufferTarget } = await getMp4Muxer();

  // Ensure even dimensions required by H.264
  const width = Math.max(2, Math.floor((state.video.width || 1080) / 2) * 2);
  const height = Math.max(2, Math.floor((state.video.height || 1920) / 2) * 2);
  const { videoBitrate, audioBitrate } = computeBitrates(width, height, fps, quality);
  const lastCueEnd = state.cues.length ? Math.max(...state.cues.map((c) => c.end)) + 0.3 : 1;
  const duration = state.video.duration || lastCueEnd;
  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const useVideo = backgroundMode === "video" && Boolean(videoUrl);

  // Dedicated off-screen video element for deterministic seeking (skip seeking for audio-only files = 5x faster!)
  let vid = null;
  let hasVisualTrack = false;
  if (useVideo) {
    vid = document.createElement("video");
    vid.src = videoUrl;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = "auto";
    await new Promise((res, rej) => {
      vid.onloadeddata = res;
      vid.onerror = () => rej(new Error("Could not load media file for export."));
    });
    hasVisualTrack = vid.videoWidth > 0 && vid.videoHeight > 0;
  }

  // Decode original audio for AAC muxing (only in normal video mode)
  let decodedAudio = null;
  let canEncodeAudio =
    useVideo && typeof AudioEncoder !== "undefined" && typeof AudioData !== "undefined";
  if (canEncodeAudio && videoFile) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const actx = new AudioCtx();
      try {
        decodedAudio = await actx.decodeAudioData(await videoFile.arrayBuffer());
      } finally {
        await actx.close().catch(() => {});
      }
      const aSupport = await AudioEncoder.isConfigSupported({
        codec: "mp4a.40.2",
        sampleRate: decodedAudio.sampleRate,
        numberOfChannels: Math.min(2, decodedAudio.numberOfChannels),
        bitrate: audioBitrate,
      });
      if (!aSupport.supported) canEncodeAudio = false;
    } catch {
      canEncodeAudio = false;
    }
  } else {
    canEncodeAudio = false;
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: "avc",
      width,
      height,
    },
    audio: canEncodeAudio && decodedAudio
      ? {
          codec: "aac",
          numberOfChannels: Math.min(2, decodedAudio.numberOfChannels),
          sampleRate: decodedAudio.sampleRate,
        }
      : undefined,
    fastStart: "in-memory",
  });

  let encodeError = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encodeError = e;
    },
  });

  // Pick a supported H.264 profile/level for this resolution & FPS (supports up to 1080p60 / 4K)
  const bitrate = videoBitrate;
  const candidates = [
    "avc1.640033",
    "avc1.640032",
    "avc1.64002a",
    "avc1.640028",
    "avc1.4d0028",
    "avc1.42001f",
  ];
  let chosenCodec = "avc1.42001f";
  for (const c of candidates) {
    try {
      const s = await VideoEncoder.isConfigSupported({
        codec: c,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (s.supported) {
        chosenCodec = c;
        break;
      }
    } catch {}
  }

  videoEncoder.configure({
    codec: chosenCodec,
    width,
    height,
    bitrate,
    framerate: fps,
    avc: { format: "avc" },
  });

  // Encode audio first (fast & off-thread)
  if (canEncodeAudio && decodedAudio) {
    if (onProgress) onProgress(0.02, "Encoding audio track (AAC)…");
    const numCh = Math.min(2, decodedAudio.numberOfChannels);
    const sr = decodedAudio.sampleRate;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => console.warn("AudioEncoder error:", e),
    });
    audioEncoder.configure({
      codec: "mp4a.40.2",
      sampleRate: sr,
      numberOfChannels: numCh,
      bitrate: audioBitrate,
    });

    const chunkFrames = 4096;
    const totalSamples = decodedAudio.length;
    for (let off = 0; off < totalSamples; off += chunkFrames) {
      if (signal?.aborted) break;
      const count = Math.min(chunkFrames, totalSamples - off);
      const planar = new Float32Array(count * numCh);
      for (let ch = 0; ch < numCh; ch++) {
        const chData = decodedAudio.getChannelData(ch);
        planar.set(chData.subarray(off, off + count), ch * count);
      }
      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate: sr,
        numberOfFrames: count,
        numberOfChannels: numCh,
        timestamp: Math.round((off / sr) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }
    await audioEncoder.flush();
    audioEncoder.close();
  }

  // Off-screen full-resolution render canvas
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new DOMException("Export cancelled", "AbortError");
      }
      if (encodeError) throw encodeError;

      const t = i / fps;
      if (vid && hasVisualTrack) await seekVideo(vid, t);
      renderFrame(ctx, hasVisualTrack ? vid : null, t, state, { isExport: true, backgroundMode });

      const frame = new VideoFrame(canvas, {
        timestamp: Math.round(t * 1_000_000),
        duration: Math.round((1 / fps) * 1_000_000),
      });

      // Backpressure guard so low-RAM machines never OOM
      while (videoEncoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 10));
      }

      videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();

      if (onProgress && (i % 3 === 0 || i === totalFrames - 1)) {
        const pct = 0.05 + 0.92 * ((i + 1) / totalFrames);
        onProgress(pct, `Rendering frame ${i + 1} / ${totalFrames}…`);
      }
    }

    if (onProgress) onProgress(0.98, "Finalizing MP4…");
    await videoEncoder.flush();
    muxer.finalize();
  } finally {
    try {
      videoEncoder.close();
    } catch {}
    if (vid) {
      vid.removeAttribute("src");
      vid.load();
    }
  }

  if (onProgress) onProgress(1, "MP4 export complete!");
  return new Blob([target.buffer], { type: "video/mp4" });
}

/**
 * Fallback Universal Mode Export: canvas.captureStream() + MediaRecorder -> WebM
 */
export async function exportWebMFallback({
  videoUrl,
  state,
  fps = 30,
  quality = "high",
  onProgress = null,
  signal = null,
}) {
  const width = state.video.width || 1080;
  const height = state.video.height || 1920;
  const duration = state.video.duration || 1;
  const { videoBitrate } = computeBitrates(width, height, fps, quality);

  const vid = document.createElement("video");
  vid.src = videoUrl;
  vid.playsInline = true;
  vid.crossOrigin = "anonymous";
  await new Promise((res, rej) => {
    vid.onloadeddata = res;
    vid.onerror = () => rej(new Error("Could not load media for WebM export."));
  });

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });

  const stream = canvas.captureStream(fps);

  // Route video audio into MediaRecorder stream
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const actx = new AudioCtx();
  const srcNode = actx.createMediaElementSource(vid);
  const destNode = actx.createMediaStreamDestination();
  srcNode.connect(destNode);
  const audioTracks = destNode.stream.getAudioTracks();
  if (audioTracks.length) stream.addTrack(audioTracks[0]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: videoBitrate,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
  });

  let rafId = 0;
  const drawLoop = () => {
    renderFrame(ctx, vid, vid.currentTime, state, { isExport: true });
    if (onProgress) {
      onProgress(
        Math.min(0.99, vid.currentTime / duration),
        `Recording WebM (${vid.currentTime.toFixed(1)}s / ${duration.toFixed(1)}s)…`
      );
    }
    if (!vid.paused && !vid.ended && !signal?.aborted) {
      rafId = requestAnimationFrame(drawLoop);
    }
  };

  recorder.start(250);
  vid.currentTime = 0;
  await vid.play();
  drawLoop();

  await new Promise((resolve, reject) => {
    const onAbort = () => {
      vid.pause();
      recorder.stop();
      reject(new DOMException("Export cancelled", "AbortError"));
    };
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
    vid.onended = () => {
      if (signal) signal.removeEventListener("abort", onAbort);
      resolve();
    };
  });

  cancelAnimationFrame(rafId);
  if (recorder.state !== "inactive") recorder.stop();
  const blob = await stopped;

  await actx.close().catch(() => {});
  vid.removeAttribute("src");
  vid.load();

  if (onProgress) onProgress(1, "WebM export complete!");
  return blob;
}

/**
 * True Alpha-Channel Transparent Overlay Export (VP9 WebM with RGBA transparency).
 * Renders ONLY the animated Bengali subtitles on a 100% transparent background.
 */
export async function exportTransparentWebM({
  state,
  fps = 30,
  quality = "high",
  onProgress = null,
  signal = null,
}) {
  const width = state.video.width || 1080;
  const height = state.video.height || 1920;
  const lastCueEnd = state.cues.length ? Math.max(...state.cues.map((c) => c.end)) + 0.3 : 1;
  const duration = state.video.duration || lastCueEnd;
  const { videoBitrate } = computeBitrates(width, height, fps, quality);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  // alpha: true is essential for preserving RGBA transparency!
  const ctx = canvas.getContext("2d", { alpha: true });

  const stream = canvas.captureStream(fps);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
    ? "video/webm;codecs=vp8"
    : "video/webm";

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: videoBitrate,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
  });

  recorder.start(250);
  const startWall = performance.now();

  await new Promise((resolve, reject) => {
    let rafId = 0;
    const onAbort = () => {
      cancelAnimationFrame(rafId);
      if (recorder.state !== "inactive") recorder.stop();
      reject(new DOMException("Export cancelled", "AbortError"));
    };
    if (signal) signal.addEventListener("abort", onAbort, { once: true });

    const step = () => {
      if (signal?.aborted) return;
      const elapsed = (performance.now() - startWall) / 1000;
      renderFrame(ctx, null, elapsed, state, {
        isExport: true,
        backgroundMode: "transparent",
      });

      if (onProgress) {
        onProgress(
          Math.min(0.99, elapsed / duration),
          `Rendering Transparent WebM (${elapsed.toFixed(1)}s / ${duration.toFixed(1)}s)…`
        );
      }

      if (elapsed >= duration) {
        if (signal) signal.removeEventListener("abort", onAbort);
        resolve();
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  });

  if (recorder.state !== "inactive") recorder.stop();
  const blob = await stopped;
  if (onProgress) onProgress(1, "Transparent WebM complete!");
  return blob;
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
