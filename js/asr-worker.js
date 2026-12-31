/**
 * asr-worker.js
 * Dedicated Web Worker running TinyASR WASM (single-thread or multi-thread with
 * SharedArrayBuffer helper pool) for Bengali speech-to-text with word timestamps.
 */

let MEM = null;
let H = 0;
let ctl = null;
let runTask = null;
let x = null;
let vadBytes = null;
let modelPtr = 0;
let loadedLang = null;

const BEAM = 1; // Greedy full-context pass (fast in WASM; set 4 for max beam)
const SPIN = 2000;

const HELPER_SOURCE = `
onmessage = ev => {
  const w = ev.data;
  const e = new WebAssembly.Instance(w.mod, {
    env: {
      memory: w.memory,
      now: () => performance.now() / 1000,
      parallel_for: () => { throw new Error("nested parallel step"); }
    }
  }).exports;
  e.__stack_pointer.value = w.top;
  e.__wasm_init_tls(w.tls);
  postMessage("up");
  const ctl = w.ctl;
  const runTask = e[w.name + "_web_task"];
  let seen = 0;
  for (;;) {
    for (let k = 0; Atomics.load(ctl, 0) === seen; k++) {
      if (k > w.spin) Atomics.wait(ctl, 0, seen);
    }
    seen = Atomics.load(ctl, 0);
    const n = ctl[1], task = ctl[4], ctx = ctl[5];
    for (;;) {
      const i = Atomics.add(ctl, 2, 1);
      if (i >= n) break;
      runTask(task, ctx, i);
    }
    Atomics.add(ctl, 3, 1);
    Atomics.notify(ctl, 3);
  }
};
`;

const mem = () => new Uint8Array(MEM.buffer);

function readCStr(ptr) {
  if (!ptr) return null;
  const m = mem();
  let end = ptr;
  while (m[end]) end++;
  return new TextDecoder().decode(m.slice(ptr, end));
}

function putBytes(bytes) {
  const p = x.tinyasr_alloc(bytes.length);
  mem().set(bytes, p);
  return [p, bytes.length];
}

function putCStr(s) {
  return putBytes(new TextEncoder().encode(s + "\0"));
}

function freeBuf([p, n]) {
  x.tinyasr_dealloc(p, n);
}

function withPcm(samples, fn) {
  const p = x.tinyasr_alloc(samples.length * 4);
  new Float32Array(MEM.buffer, p, samples.length).set(samples);
  try {
    return fn(p);
  } finally {
    x.tinyasr_dealloc(p, samples.length * 4);
  }
}

function parallel_for(n, task, ctx) {
  ctl[1] = n;
  ctl[4] = task;
  ctl[5] = ctx;
  Atomics.store(ctl, 2, 0);
  Atomics.store(ctl, 3, 0);
  Atomics.add(ctl, 0, 1);
  Atomics.notify(ctl, 0);
  for (;;) {
    const i = Atomics.add(ctl, 2, 1);
    if (i >= n) break;
    runTask(task, ctx, i);
  }
  for (let k = 0, done; (done = Atomics.load(ctl, 3)) < H; k++) {
    if (k > SPIN) Atomics.wait(ctl, 3, done, 1);
  }
}

async function instantiateWasm(msg) {
  const now = () => performance.now() / 1000;
  if (
    msg.mt &&
    msg.threads > 1 &&
    self.crossOriginIsolated &&
    typeof SharedArrayBuffer === "function"
  ) {
    const helpers = [];
    let srcUrl = null;
    let timeout = null;
    try {
      MEM = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true });
      ctl = new Int32Array(new SharedArrayBuffer(64));
      const mod = new WebAssembly.Module(msg.mt);
      const ex = new WebAssembly.Instance(mod, {
        env: { memory: MEM, now, parallel_for },
      }).exports;

      runTask = ex.tinyasr_web_task;
      if (!runTask) throw new Error("Not a threaded TinyASR build");

      const STACK = 1 << 20;
      const alloc = ex.tinyasr_alloc;
      srcUrl = URL.createObjectURL(
        new Blob([HELPER_SOURCE], { type: "text/javascript" })
      );

      await new Promise((resolve, reject) => {
        let up = 0;
        timeout = setTimeout(() => reject(new Error("Helper startup timed out")), 10000);
        for (let k = 1; k < msg.threads; k++) {
          const w = new Worker(srcUrl);
          helpers.push(w);
          w.onerror = w.onmessageerror = (e) => {
            e.preventDefault();
            reject(e);
          };
          w.onmessage = () => {
            if (++up === msg.threads - 1) resolve();
          };
          w.postMessage({
            mod,
            name: "tinyasr",
            memory: MEM,
            ctl,
            top: alloc(STACK) + STACK,
            tls: alloc(ex.__tls_size.value),
            spin: SPIN,
          });
        }
      });

      H = helpers.length;
      for (const w of helpers) {
        w.onerror = w.onmessageerror = w.onmessage = null;
      }
      return ex;
    } catch (err) {
      helpers.forEach((w) => w.terminate());
      runTask = null;
      H = 0;
      console.warn("TinyASR MT fallback to single thread:", err);
    } finally {
      clearTimeout(timeout);
      if (srcUrl) URL.revokeObjectURL(srcUrl);
    }
  }

  const ex = new WebAssembly.Instance(new WebAssembly.Module(msg.wasm), {
    env: { now },
  }).exports;
  MEM = ex.memory;
  H = 0;
  return ex;
}

function loadAsrModel(lang, buf) {
  if (modelPtr) {
    x.tinyasr_free(modelPtr);
    modelPtr = 0;
    loadedLang = null;
  }
  const asr = putBytes(new Uint8Array(buf));
  const vad = putBytes(vadBytes);
  const err = x.tinyasr_alloc(256);
  mem()[err] = 0;
  const m = x.tinyasr_load(asr[0], asr[1], vad[0], vad[1], err, 256);
  freeBuf(asr);
  freeBuf(vad);
  const errMsg = readCStr(err);
  x.tinyasr_dealloc(err, 256);
  if (!m) {
    throw new Error(errMsg || `TinyASR (${lang}) মডেল লোড করতে ব্যর্থ হয়েছে।`);
  }
  if (H > 0) {
    x.tinyasr_set_parallel_for(m, x.tinyasr_web_parallel_for(), 0, H + 1);
  }
  modelPtr = m;
  loadedLang = lang;
}

self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vadBytes = new Uint8Array(m.vad);
      x = await instantiateWasm(m);
      self.postMessage({ type: "ready", threads: H + 1 });
    } else if (m.type === "load-model") {
      const t0 = performance.now();
      const lang = m.lang || "bn";
      loadAsrModel(lang, m.buf);
      self.postMessage({ type: "model-loaded", lang, ms: Math.round(performance.now() - t0) });
    } else if (m.type === "probe") {
      const lang = m.lang || "en";
      if (!modelPtr || loadedLang !== lang) {
        throw new Error(`${lang === "en" ? "English" : "Bengali"} model not loaded yet.`);
      }
      const pcm = m.pcm;
      const langBuf = putCStr(lang);
      const err = x.tinyasr_alloc(512);
      mem()[err] = 0;
      const fileHandle = x.tinyasr_file_new(modelPtr, langBuf[0], BEAM, err, 512);
      const errMsg = readCStr(err);
      freeBuf(langBuf);
      x.tinyasr_dealloc(err, 512);

      if (!fileHandle) {
        throw new Error(errMsg || "Could not start language detection probe.");
      }

      const probeWords = [];
      const drainProbe = () => {
        for (let r; (r = x.tinyasr_file_next(fileHandle)); ) {
          const chunkWords = JSON.parse(readCStr(r));
          probeWords.push(...chunkWords);
        }
      };

      const CHUNK = 80000;
      for (let off = 0; off < pcm.length; off += CHUNK) {
        const slice = pcm.subarray(off, Math.min(off + CHUNK, pcm.length));
        withPcm(slice, (p) => x.tinyasr_file_push(fileHandle, p, slice.length));
        drainProbe();
      }
      x.tinyasr_file_finish(fileHandle);
      drainProbe();
      x.tinyasr_file_free(fileHandle);

      self.postMessage({ type: "probe-done", lang, words: probeWords });
    } else if (m.type === "transcribe") {
      const lang = m.lang || "bn";
      if (!modelPtr || loadedLang !== lang) {
        throw new Error(`${lang === "en" ? "English" : "বাংলা"} মডেল এখনো লোড হয়নি।`);
      }
      const pcm = m.pcm;
      const totalSec = pcm.length / 16000;
      const t0 = performance.now();

      const langBuf = putCStr(lang);
      const err = x.tinyasr_alloc(512);
      mem()[err] = 0;
      const fileHandle = x.tinyasr_file_new(modelPtr, langBuf[0], BEAM, err, 512);
      const errMsg = readCStr(err);
      freeBuf(langBuf);
      x.tinyasr_dealloc(err, 512);

      if (!fileHandle) {
        throw new Error(errMsg || "ট্রান্সক্রিপশন সেশন শুরু করা যায়নি।");
      }

      const allWords = [];
      const drain = () => {
        for (let r; (r = x.tinyasr_file_next(fileHandle)); ) {
          const chunkWords = JSON.parse(readCStr(r));
          allWords.push(...chunkWords);
          const pos = x.tinyasr_file_position(fileHandle);
          self.postMessage({
            type: "progress",
            done: totalSec > 0 ? Math.min(0.99, pos / totalSec) : 1,
            words: chunkWords,
          });
        }
      };

      // Feed in 5-second chunks (80,000 samples) for low RAM footprint & responsive progress
      const CHUNK = 80000;
      for (let off = 0; off < pcm.length; off += CHUNK) {
        const slice = pcm.subarray(off, Math.min(off + CHUNK, pcm.length));
        withPcm(slice, (p) => x.tinyasr_file_push(fileHandle, p, slice.length));
        drain();
      }

      x.tinyasr_file_finish(fileHandle);
      drain();
      x.tinyasr_file_free(fileHandle);

      const elapsedSec = (performance.now() - t0) / 1000;
      const rtf = totalSec > 0 ? elapsedSec / totalSec : 0;
      self.postMessage({
        type: "done",
        words: allWords,
        elapsedSec,
        rtf,
        speedX: rtf > 0 ? 1 / rtf : 0,
      });
    } else {
      throw new Error("Unsupported worker message: " + String(m?.type));
    }
  } catch (err) {
    self.postMessage({
      type: "error",
      message: err?.message || String(err),
    });
  }
};
