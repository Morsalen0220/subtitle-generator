/**
 * model-cache.js
 * Smart WASM binary selection (MT + Relaxed SIMD detection) and persistent
 * Cache API / IndexedDB caching for bn.tzf.gz (~35.8 MB) and silero_vad.onnx.gz.
 */

const CACHE_NAME = "bangla-sub-studio-models-v1";
const ENGINE_BASE = "./engine/";
const MODEL_BASE = "./engine/models/";

export async function gunzipBuffer(buf) {
  const head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))
  ).arrayBuffer();
}

async function openCacheSafe() {
  if (!("caches" in self)) return null;
  try {
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

/**
 * Fetch a binary asset with Cache API persistence and streaming download progress.
 */
export async function fetchCachedBinary(url, { expectedBytes = 0, onProgress = null } = {}) {
  const cache = await openCacheSafe();
  if (cache) {
    const cached = await cache.match(url);
    if (cached && cached.ok) {
      const buf = await cached.arrayBuffer();
      if (onProgress) onProgress(buf.byteLength, buf.byteLength, true);
      return { buffer: buf, fromCache: true };
    }
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }

  const total = Number(res.headers.get("content-length")) || expectedBytes || 0;
  let buffer;

  if (res.body && onProgress) {
    const reader = res.body.getReader();
    const chunks = [];
    let received = 0;
    onProgress(0, total, false);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onProgress(received, total || received, false);
    }
    const blob = new Blob(chunks);
    buffer = await blob.arrayBuffer();
  } else {
    buffer = await res.arrayBuffer();
    if (onProgress) onProgress(buffer.byteLength, buffer.byteLength, false);
  }

  if (cache) {
    try {
      await cache.put(
        url,
        new Response(buffer.slice(0), {
          headers: { "Content-Type": "application/octet-stream" },
        })
      );
    } catch (err) {
      console.warn("Cache storage write skipped:", err);
    }
  }

  return { buffer, fromCache: false };
}

/**
 * Automatically detect the fastest supported TinyASR WASM binary:
 *   1. tinyasr-mt-relaxed.wasm (SharedArrayBuffer + Relaxed SIMD)
 *   2. tinyasr-mt.wasm         (SharedArrayBuffer + Standard SIMD)
 *   3. tinyasr-relaxed.wasm    (Single-thread + Relaxed SIMD)
 *   4. tinyasr.wasm            (Standard fallback)
 */
export async function loadOptimalWasm() {
  const canMT =
    self.crossOriginIsolated === true && typeof SharedArrayBuffer === "function";
  const threads = canMT ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;

  const tryBinary = async (filename) => {
    try {
      const { buffer } = await fetchCachedBinary(ENGINE_BASE + filename);
      if (WebAssembly.validate(buffer)) {
        return { buffer, filename };
      }
    } catch {
      // Fallback to next candidate
    }
    return null;
  };

  let st = (await tryBinary("tinyasr-relaxed.wasm")) || (await tryBinary("tinyasr.wasm"));
  if (!st) {
    throw new Error("Could not load TinyASR WASM binary (engine/tinyasr.wasm).");
  }

  let mt = null;
  if (canMT && threads > 1) {
    mt = (await tryBinary("tinyasr-mt-relaxed.wasm")) || (await tryBinary("tinyasr-mt.wasm"));
  }

  const activeName = mt ? mt.filename : st.filename;
  return {
    wasm: st.buffer,
    mt: mt ? mt.buffer : null,
    threads: mt ? threads : 1,
    variant: activeName,
  };
}

/**
 * Load and decompress Silero VAD model (~1.9 MB gzipped).
 */
export async function loadVadModel(onProgress = null) {
  const { buffer, fromCache } = await fetchCachedBinary(
    MODEL_BASE + "silero_vad.onnx.gz",
    { expectedBytes: 1_940_000, onProgress }
  );
  const unpacked = await gunzipBuffer(buffer);
  return { buffer: unpacked, fromCache };
}

export const ASR_MODELS = {
  en: {
    file: "en-ru-uk.tzf.gz",
    parts: ["en-ru-uk.tzf.gz.part0", "en-ru-uk.tzf.gz.part1"],
    bytes: 33_400_935,
    label: "English",
    labelEn: "English",
    labelBn: "English",
  },
  bn: {
    file: "bn.tzf.gz",
    parts: ["bn.tzf.gz.part0", "bn.tzf.gz.part1"],
    bytes: 35_834_382,
    label: "Bengali",
    labelEn: "Bengali",
    labelBn: "বাংলা",
  },
};

/**
 * Stream-download a multi-part binary asset (<25 MiB per chunk for Cloudflare Pages),
 * reassemble it into a single exact buffer, and persist in Cache API under one key.
 */
async function fetchCachedChunkedBinary(cacheKey, partUrls, { expectedBytes = 0, onProgress = null } = {}) {
  const cache = await openCacheSafe();
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached && cached.ok) {
      const buf = await cached.arrayBuffer();
      if (onProgress) onProgress(buf.byteLength, buf.byteLength, true);
      return { buffer: buf, fromCache: true };
    }
  }

  const chunks = [];
  let received = 0;
  if (onProgress) onProgress(0, expectedBytes, false);

  for (const url of partUrls) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
    }
    if (res.body && onProgress) {
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        onProgress(received, Math.max(expectedBytes, received), false);
      }
    } else {
      const ab = await res.arrayBuffer();
      chunks.push(new Uint8Array(ab));
      received += ab.byteLength;
      if (onProgress) onProgress(received, Math.max(expectedBytes, received), false);
    }
  }

  const merged = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  const buffer = merged.buffer;

  if (cache) {
    try {
      await cache.put(
        cacheKey,
        new Response(buffer.slice(0), {
          headers: { "Content-Type": "application/octet-stream" },
        })
      );
    } catch (err) {
      console.warn("Cache storage write skipped:", err);
    }
  }

  return { buffer, fromCache: false };
}

/**
 * Load and decompress a TinyASR language model ("en" or "bn") on demand with Cache API persistence.
 */
export async function loadLanguageModel(lang = "en", onProgress = null) {
  const info = ASR_MODELS[lang] || ASR_MODELS.en;
  const cacheKey = MODEL_BASE + info.file;
  const partUrls = info.parts.map((p) => MODEL_BASE + p);
  const { buffer, fromCache } = await fetchCachedChunkedBinary(cacheKey, partUrls, {
    expectedBytes: info.bytes,
    onProgress,
  });
  const unpacked = await gunzipBuffer(buffer);
  return { buffer: unpacked, fromCache, info };
}

export async function isLanguageModelCached(lang = "en") {
  const info = ASR_MODELS[lang] || ASR_MODELS.en;
  const cache = await openCacheSafe();
  if (!cache) return false;
  const hit = await cache.match(MODEL_BASE + info.file);
  return Boolean(hit);
}

// Backwards-compatible aliases
export const loadBengaliModel = (onProgress = null) => loadLanguageModel("bn", onProgress);
export const isBengaliModelCached = () => isLanguageModelCached("bn");

export async function clearModelCache() {
  if (!("caches" in self)) return false;
  return caches.delete(CACHE_NAME);
}
