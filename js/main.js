/**
 * main.js
 * Application controller for Bangla Sub Studio:
 *   - TinyASR WASM Worker orchestration + Cache API persistence
 *   - True 60fps interpolated playback clock & Canvas 2D live renderer
 *   - Focus-preserving Bengali cue editor + Undo/Redo history
 *   - 24 categorized presets with visual Bengali thumbnails
 *   - CapCut-style Mobile Bottom Navigation + Desktop Export Modal + Toasts
 */
import { store } from "./state.js";
import {
  ASR_MODELS,
  loadOptimalWasm,
  loadVadModel,
  loadLanguageModel,
  isLanguageModelCached,
  clearModelCache,
} from "./model-cache.js";
import { probeVideoMetadata, extractPcm16k } from "./audio-extractor.js";
import { groupWordsIntoCues } from "./timestamp-aligner.js";
import {
  BENGALI_FONTS,
  PRESET_CATEGORIES,
  ANIMATION_TYPES,
  PRESETS,
  getPresetsByCategory,
  getPresetPreviewText,
  getPresetName,
  getAnimationLabel,
} from "./presets.js";
import { t as getDict } from "./i18n.js";
import {
  extractSpeechProbeSlice,
  detectSpokenLanguageFromEnProbe,
} from "./lang-detect.js";
import { renderFrame } from "./canvas-renderer.js";
import {
  cuesToSRT,
  cuesToVTT,
  triggerTextDownload,
  parseSubtitleFile,
} from "./srt-exporter.js";
import {
  supportsWebCodecsMP4,
  exportMP4WebCodecs,
  exportWebMFallback,
  exportTransparentWebM,
  triggerBlobDownload,
} from "./video-exporter.js";

const $ = (id) => document.getElementById(id);

const els = {
  engineDot: $("engineDot"),
  engineStatusText: $("engineStatusText"),
  undoBtn: $("undoBtn"),
  redoBtn: $("redoBtn"),
  videoInput: $("videoInput"),
  videoInputHero: $("videoInputHero"),
  subtitleInput: $("subtitleInput"),
  asrLangToggle: $("asrLangToggle"),
  transcribeBtn: $("transcribeBtn"),
  openExportModalBtn: $("openExportModalBtn"),
  closeExportModalBtn: $("closeExportModalBtn"),
  exportModal: $("exportModal"),
  desktopExportSlot: $("desktopExportSlot"),
  mobileExportSlot: $("mobileExportSlot"),
  exportCardsContainer: $("exportCardsContainer"),
  exportFpsToggle: $("exportFpsToggle"),
  exportQualityToggle: $("exportQualityToggle"),
  exportModeBadge: $("exportModeBadge"),
  progressBanner: $("progressBanner"),
  progressLabel: $("progressLabel"),
  progressPct: $("progressPct"),
  progressFill: $("progressFill"),
  cancelExportBtn: $("cancelExportBtn"),
  cueList: $("cueList"),
  cueCountBadge: $("cueCountBadge"),
  toggleRulesBtn: $("toggleRulesBtn"),
  captionRulesBox: $("captionRulesBox"),
  lineModeToggle: $("lineModeToggle"),
  ruleMaxWords: $("ruleMaxWords"),
  ruleMaxWordsVal: $("ruleMaxWordsVal"),
  ruleMaxChars: $("ruleMaxChars"),
  ruleMaxCharsVal: $("ruleMaxCharsVal"),
  ruleMinDur: $("ruleMinDur"),
  ruleMinDurVal: $("ruleMinDurVal"),
  applyCaptionRulesBtn: $("applyCaptionRulesBtn"),
  addCueBtn: $("addCueBtn"),
  loadDemoBtn: $("loadDemoBtn"),
  loadDemoHeroBtn: $("loadDemoHeroBtn"),
  dropZone: $("dropZone"),
  dropOverlay: $("dropOverlay"),
  stageMetaPill: $("stageMetaPill"),
  previewCanvas: $("previewCanvas"),
  sourceVideo: $("sourceVideo"),
  expandPreviewBtn: $("expandPreviewBtn"),
  playPauseBtn: $("playPauseBtn"),
  muteBtn: $("muteBtn"),
  timecode: $("timecode"),
  aspectPills: $("aspectPills"),
  safeZoneToggle: $("safeZoneToggle"),
  timelineCues: $("timelineCues"),
  timelineScrubber: $("timelineScrubber"),
  categoryStrip: $("categoryStrip"),
  presetGrid: $("presetGrid"),
  presetsView: $("presetsView"),
  styleView: $("styleView"),
  animationSelect: $("animationSelect"),
  fontSelect: $("fontSelect"),
  fontSizeSlider: $("fontSizeSlider"),
  fontSizeVal: $("fontSizeVal"),
  posYSlider: $("posYSlider"),
  posYVal: $("posYVal"),
  maxWordsSlider: $("maxWordsSlider"),
  maxWordsVal: $("maxWordsVal"),
  strokeWidthSlider: $("strokeWidthSlider"),
  strokeWidthVal: $("strokeWidthVal"),
  shadowBlurSlider: $("shadowBlurSlider"),
  shadowBlurVal: $("shadowBlurVal"),
  boxPaddingSlider: $("boxPaddingSlider"),
  boxPaddingVal: $("boxPaddingVal"),
  textColorInput: $("textColorInput"),
  activeWordColorInput: $("activeWordColorInput"),
  activeBgColorInput: $("activeBgColorInput"),
  strokeColorInput: $("strokeColorInput"),
  clearCacheBtn: $("clearCacheBtn"),
  mobileSubNavLabel: $("mobileSubNavLabel"),
  toastContainer: $("toastContainer"),
};

const previewCtx = els.previewCanvas.getContext("2d", { alpha: false, desynchronized: false });
let asrWorker = null;
let demoPlaying = false;
let demoTime = 0;
let lastFrameWallMs = performance.now();
let needsRender = true;
let isScrubbing = false;
let lastTimecodeStr = "";
let exportAbortController = null;
let hasWebCodecs = false;
let activeCategory = "all";
let selectedAsrLang = "en";   // UI language: "en" (default) | "bn"
let speechLangMode = "auto";  // Speech detection: "auto" (auto-detects EN vs BN!) | "en" | "bn"
let activeTranscribeLang = "en";
let loadedAsrLang = null;
let exportFps = 30;       // Best universal default: 30 FPS (fast, smooth, wide compatibility)
let exportQuality = "high"; // Best universal default: High Full HD (12 Mbps video + 192 kbps AAC)

function modelLabelFor(lang = selectedAsrLang) {
  const info = ASR_MODELS[lang] || ASR_MODELS.en;
  return selectedAsrLang === "bn" ? info.labelBn || info.label : info.labelEn || info.label;
}

function renderAnimationOptions() {
  const current = store.state.style.animationType;
  els.animationSelect.innerHTML = ANIMATION_TYPES.map(
    (a) => `<option value="${a.id}">${getAnimationLabel(a, selectedAsrLang)}</option>`
  ).join("");
  els.animationSelect.value = current;
}

function applyUiLanguage(lang = "en") {
  selectedAsrLang = lang === "bn" ? "bn" : "en";
  const d = getDict(selectedAsrLang);
  document.documentElement.lang = selectedAsrLang;

  if (els.asrLangToggle) {
    els.asrLangToggle.querySelectorAll(".lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === selectedAsrLang);
    });
  }

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof d[key] === "string") el.textContent = d[key];
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (typeof d[key] === "string") el.innerHTML = d[key];
  });

  if (els.ruleMaxWordsVal) {
    els.ruleMaxWordsVal.textContent = d.wordsUnit(store.state.style.maxWordsPerLine);
  }
  if (els.exportModeBadge) {
    els.exportModeBadge.textContent = hasWebCodecs ? d.exportModePro : d.exportModeUni;
  }
  if (els.expandPreviewBtn) {
    const expanded = document.body.classList.contains("preview-expanded");
    els.expandPreviewBtn.title = expanded ? d.collapseTitle : d.expandTitle;
    els.expandPreviewBtn.setAttribute("aria-label", els.expandPreviewBtn.title);
  }
  if (store.state.engine.ready) {
    const eng = store.state.engine;
    const readyText = loadedAsrLang === selectedAsrLang
      ? d.engineModelReady(eng.wasmVariant, eng.threads, modelLabelFor(selectedAsrLang), eng.modelCached)
      : eng.modelCached
        ? d.engineReadyCached(eng.wasmVariant, eng.threads)
        : d.engineReadyIdle(eng.wasmVariant, eng.threads);
    setEnginePill("ready", readyText);
  } else {
    setEnginePill("ready", store.state.engine.modelCached ? d.engineIdleCached : d.engineIdle);
  }

  renderAnimationOptions();
  renderCategories();
  renderPresetGrid();

  // If demo cues are active (no user media loaded), swap demo subtitles to the selected language!
  const cues = store.state.cues;
  const isDemoActive =
    !store.state.video.url &&
    cues.length > 0 &&
    cues.every((c) => typeof c.id === "string" && c.id.startsWith("demo_"));
  if (isDemoActive) {
    store.setCues(JSON.parse(JSON.stringify(d.demoCues)));
  } else {
    renderCueList();
  }
  markDirty();
}

function markDirty() {
  needsRender = true;
}

// ---- Non-blocking Toast Notifications ----
function showToast(message, type = "info", durationMs = 2800) {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  els.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.2s";
    setTimeout(() => el.remove(), 220);
  }, durationMs);
}

// ---- Service Worker for COOP / COEP (Skipped for crawlers/bots) ----
function registerIsolationSW() {
  const ua = navigator.userAgent || "";
  const isBot =
    navigator.webdriver === true ||
    /bot|crawl|spider|slurp|google|bing|yandex|duckduckbot|facebookexternalhit|lighthouse/i.test(ua);
  if (isBot) return;

  if (!self.crossOriginIsolated && window.isSecureContext && "serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("./sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        let reloaded = false;
        try {
          reloaded = sessionStorage.getItem("bss.coi") === "1";
          sessionStorage.setItem("bss.coi", "1");
        } catch {}
        if (!reloaded) location.reload();
      })
      .catch((err) => console.warn("SW registration skipped:", err));
  }
}

// ---- Progress Banner ----
function showProgress(label, fraction, { cancellable = false } = {}) {
  els.progressBanner.classList.remove("hidden");
  els.progressLabel.textContent = label;
  const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
  els.progressPct.textContent = `${pct}%`;
  els.progressFill.style.width = `${pct}%`;
  els.cancelExportBtn.classList.toggle("hidden", !cancellable);
}

function hideProgress() {
  els.progressBanner.classList.add("hidden");
  els.cancelExportBtn.classList.add("hidden");
}

function setEnginePill(status, text) {
  els.engineDot.className = `dot ${status}`;
  els.engineStatusText.textContent = text;
}

// ---- Local-Only Cache Status Check (ZERO Network Requests on Page Load!) ----
async function refreshEngineIdleStatus() {
  const cached = await isLanguageModelCached(selectedAsrLang);
  store.setEngine({ modelCached: cached });
  if (!store.state.engine.ready) {
    const d = getDict(selectedAsrLang);
    setEnginePill("ready", cached ? d.engineIdleCached : d.engineIdle);
  }
}

// ---- Lazy On-Demand TinyASR Engine Bootstrap (Downloads ONLY when Auto Caption runs!) ----
let engineBootPromise = null;

async function ensureEngineBooted() {
  if (store.state.engine.ready && asrWorker) return;
  if (engineBootPromise) return engineBootPromise;

  engineBootPromise = (async () => {
    const d = getDict(selectedAsrLang);
    setEnginePill("loading", d.engineBootingVad);
    showProgress(d.engineBootingVad, 0.04);

    try {
      const [wasmInfo, vadInfo, cached] = await Promise.all([
        loadOptimalWasm(),
        loadVadModel(),
        isLanguageModelCached(selectedAsrLang),
      ]);

      asrWorker = new Worker("./js/asr-worker.js?v=20270101b");
      asrWorker.onmessage = onWorkerMessage;
      asrWorker.onerror = (err) => {
        setEnginePill("error", "Worker error: " + err.message);
      };

      const transfers = [wasmInfo.wasm, vadInfo.buffer];
      if (wasmInfo.mt) transfers.push(wasmInfo.mt);

      await new Promise((resolve, reject) => {
        const handler = (ev) => {
          if (ev.data.type === "ready") {
            asrWorker.removeEventListener("message", handler);
            store.setEngine({
              ready: true,
              wasmVariant: wasmInfo.variant,
              threads: ev.data.threads,
              modelCached: cached,
            });
            resolve();
          } else if (ev.data.type === "error") {
            asrWorker.removeEventListener("message", handler);
            reject(new Error(ev.data.message));
          }
        };
        asrWorker.addEventListener("message", handler);
        asrWorker.postMessage(
          {
            type: "init",
            wasm: wasmInfo.wasm,
            mt: wasmInfo.mt,
            threads: wasmInfo.threads,
            vad: vadInfo.buffer,
          },
          transfers
        );
      });

      const cur = getDict(selectedAsrLang);
      const statusText = cached
        ? cur.engineReadyCached(wasmInfo.variant, store.state.engine.threads)
        : cur.engineReadyIdle(wasmInfo.variant, store.state.engine.threads);
      setEnginePill("ready", statusText);
      updateActionButtons();
    } catch (err) {
      engineBootPromise = null;
      console.error("Engine boot failed:", err);
      const cur = getDict(selectedAsrLang);
      setEnginePill("error", cur.engineFailed);
      showToast(cur.toastEngineFail(err.message), "error", 4500);
      throw err;
    }
  })();

  return engineBootPromise;
}

async function ensureLanguageModelLoaded(lang = "en") {
  if (loadedAsrLang === lang) return;
  const info = ASR_MODELS[lang] || ASR_MODELS.en;
  const d = getDict(selectedAsrLang);
  const labelText = modelLabelFor(lang);

  const { buffer, fromCache } = await loadLanguageModel(lang, (loaded, total, cached) => {
    const mbDone = (loaded / 1e6).toFixed(1);
    const mbTotal = ((total || info.bytes) / 1e6).toFixed(1);
    const msg = cached
      ? d.progLoadingCache(labelText)
      : d.progDownloading(labelText, mbDone, mbTotal);
    showProgress(msg, total > 0 ? loaded / total : 0.5);
  });

  showProgress(d.progInitModel(labelText), 0.95);

  await new Promise((resolve, reject) => {
    const handler = (ev) => {
      if (ev.data.type === "model-loaded") {
        asrWorker.removeEventListener("message", handler);
        loadedAsrLang = lang;
        store.setEngine({ modelLoaded: true, modelCached: true });
        setEnginePill(
          "ready",
          getDict(selectedAsrLang).engineModelReady(
            store.state.engine.wasmVariant,
            store.state.engine.threads,
            modelLabelFor(lang),
            fromCache
          )
        );
        resolve();
      } else if (ev.data.type === "error") {
        asrWorker.removeEventListener("message", handler);
        reject(new Error(ev.data.message));
      }
    };
    asrWorker.addEventListener("message", handler);
    asrWorker.postMessage({ type: "load-model", lang, buf: buffer }, [buffer]);
  });
}

let liveStreamingWords = [];

function onWorkerMessage(ev) {
  const m = ev.data;
  const d = getDict(selectedAsrLang);
  if (m.type === "progress") {
    if (m.words && m.words.length) {
      liveStreamingWords.push(...m.words);
      const s = store.state.style;
      const cues = groupWordsIntoCues(liveStreamingWords, {
        lines: s.captionLines || 1,
        maxWordsPerLine: s.maxWordsPerLine || 3,
        maxCharsPerLine: s.maxCharsPerLine || 28,
        minDurationSec: s.minDurationSec ?? 0.8,
      });
      store.setCues(cues);
    }
    showProgress(d.progTranscribing(modelLabelFor(activeTranscribeLang)), m.done);
  } else if (m.type === "done") {
    const s = store.state.style;
    const cues = groupWordsIntoCues(m.words, {
      lines: s.captionLines || 1,
      maxWordsPerLine: s.maxWordsPerLine || 3,
      maxCharsPerLine: s.maxCharsPerLine || 28,
      minDurationSec: s.minDurationSec ?? 0.8,
    });
    store.setCues(cues, { recordHistory: true });
    store.setUI({ transcribing: false });
    hideProgress();
    setEnginePill("ready", d.engineDone(cues.length, m.speedX));
    showToast(d.toastTranscribed(cues.length), "success");
    updateActionButtons();
  } else if (m.type === "error") {
    store.setUI({ transcribing: false });
    hideProgress();
    setEnginePill("error", d.engineTranscribeFail);
    showToast(d.toastTranscribeFail(m.message), "error", 4500);
    updateActionButtons();
  }
}

const SUBTITLE_EXT_RE = /\.(srt|vtt|ass|ssa|json)$/i;

async function handleSubtitleImport(file) {
  if (!file) return;
  const d = getDict(selectedAsrLang);
  try {
    const text = await file.text();
    const { cues, style } = parseSubtitleFile(file.name, text);
    if (!cues.length) {
      showToast(d.toastNoSubFound, "error", 3500);
      return;
    }
    store.setCues(cues, { recordHistory: true });
    if (style) {
      store.updateStyle(style);
      syncInspectorFromState();
    }

    const lastEnd = Math.max(...cues.map((c) => c.end)) + 0.4;
    if (!store.state.video.url) {
      store.setVideo({ duration: lastEnd, width: 1080, height: 1920, fps: exportFps });
      els.timelineScrubber.max = String(lastEnd);
      els.dropOverlay.classList.add("hidden");
      demoTime = cues[0].start + 0.05;
      els.timelineScrubber.value = String(demoTime);
      if (!demoPlaying) togglePlayPause();
    }
    updateActionButtons();
    markDirty();
    showToast(d.toastSubLoaded(file.name, cues.length), "success");
  } catch (err) {
    showToast(d.toastSubReadError(err.message), "error", 4000);
  }
}

// ---- Universal File Upload (Video / Audio / .SRT / .VTT / .ASS / .JSON) ----
async function handleVideoFile(file) {
  if (!file) return;
  if (SUBTITLE_EXT_RE.test(file.name)) {
    return handleSubtitleImport(file);
  }
  stopDemoPlayback();
  const url = URL.createObjectURL(file);

  try {
    const meta = await probeVideoMetadata(url);
    store.setVideo({
      name: file.name,
      url,
      file,
      width: meta.width,
      height: meta.height,
      duration: meta.duration,
      hasVideoTrack: meta.hasVideoTrack,
      fps: exportFps,
    });

    const maxPreviewShort = 720;
    const shortSide = Math.min(meta.width, meta.height);
    const scale = shortSide > maxPreviewShort ? maxPreviewShort / shortSide : 1;
    els.previewCanvas.width = Math.round(meta.width * scale);
    els.previewCanvas.height = Math.round(meta.height * scale);

    els.sourceVideo.src = url;
    els.sourceVideo.load();
    els.dropOverlay.classList.add("hidden");
    // Keep 9:16 / 16:9 / 1:1 aspect ratio switcher visible when importing audio-only files!
    els.aspectPills.classList.toggle("hidden", meta.hasVideoTrack);
    if (els.stageMetaPill) {
      els.stageMetaPill.textContent = `${meta.width} × ${meta.height} • ${exportFps} FPS`;
    }
    els.timelineScrubber.max = String(meta.duration || 1);
    els.timelineScrubber.value = "0";
    syncSmoothClock();
    updateActionButtons();
    renderCueList();
    renderTimelineCues();
    // On mobile, jump straight to the Generate Subtitles tab when media is imported with no cues yet
    if (window.innerWidth < 1024 && !store.state.cues.length) {
      document.body.dataset.mobileTab = "cues";
      document.querySelectorAll(".nav-tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === "cues");
      });
    }
    showToast(getDict(selectedAsrLang).toastFileLoaded(meta.duration), "success");
  } catch (err) {
    URL.revokeObjectURL(url);
    showToast(err.message, "error", 4000);
  }
}

function runLanguageProbe(probePcm, lang = "en", timeoutMs = 18000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      asrWorker.removeEventListener("message", handler);
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Language probe timed out"));
    }, timeoutMs);
    const handler = (ev) => {
      if (settled) return;
      if (ev.data.type === "probe-done") {
        settled = true;
        cleanup();
        resolve(ev.data.words || []);
      } else if (ev.data.type === "error") {
        settled = true;
        cleanup();
        reject(new Error(ev.data.message));
      }
    };
    asrWorker.addEventListener("message", handler);
    asrWorker.postMessage({ type: "probe", pcm: probePcm, lang }, [probePcm.buffer]);
  });
}

async function runTranscription() {
  const file = store.state.video.file;
  if (!file || store.state.ui.transcribing) return;

  store.setUI({ transcribing: true });
  updateActionButtons();
  liveStreamingWords = [];
  const d = getDict(selectedAsrLang);

  try {
    showProgress(d.progAudio, 0.06);
    const { pcm } = await extractPcm16k(file, {
      normalize: true,
      onStatus: (msg) => showProgress(msg, 0.1),
    });

    await ensureEngineBooted();

    let targetLang = speechLangMode === "bn" ? "bn" : speechLangMode === "en" ? "en" : "auto";
    let precomputedEnWords = null;

    if (targetLang === "auto") {
      await ensureLanguageModelLoaded("en");
      showProgress(d.progDetecting, 0.22);
      const probeSlice = extractSpeechProbeSlice(pcm, 14);
      const isFullClipProbed = pcm.length <= 16000 * 14;
      try {
        const probeWords = await runLanguageProbe(probeSlice, "en");
        const verdict = detectSpokenLanguageFromEnProbe(probeWords, selectedAsrLang);
        targetLang = verdict.lang;
        showToast(d.toastDetectedLang(targetLang), "info", 2400);
        if (targetLang === "en" && isFullClipProbed && probeWords.length > 0) {
          precomputedEnWords = probeWords;
        }
      } catch (probeErr) {
        console.warn("Auto language probe fallback:", probeErr);
        targetLang = selectedAsrLang || "en";
      }
    }

    activeTranscribeLang = targetLang;

    // Fast-path: short English clip was already completely transcribed during the probe!
    if (precomputedEnWords) {
      const s = store.state.style;
      const cues = groupWordsIntoCues(precomputedEnWords, {
        lines: s.captionLines || 1,
        maxWordsPerLine: s.maxWordsPerLine || 3,
        maxCharsPerLine: s.maxCharsPerLine || 28,
        minDurationSec: s.minDurationSec ?? 0.8,
      });
      store.setCues(cues, { recordHistory: true });
      store.setUI({ transcribing: false });
      hideProgress();
      setEnginePill("ready", d.engineDone(cues.length, 0));
      showToast(d.toastTranscribed(cues.length), "success");
      updateActionButtons();
      return;
    }

    await ensureLanguageModelLoaded(targetLang);
    showProgress(d.progTranscribing(modelLabelFor(targetLang)), 0.25);
    asrWorker.postMessage({ type: "transcribe", pcm, lang: targetLang }, [pcm.buffer]);
  } catch (err) {
    store.setUI({ transcribing: false });
    hideProgress();
    showToast(d.toastTranscribeFail(err.message), "error", 4500);
    updateActionButtons();
  }
}

// ---- Demo Subtitles (English by default, Bengali when BN is selected) ----
function loadDemoSubtitles() {
  const d = getDict(selectedAsrLang);
  const demoCues = JSON.parse(JSON.stringify(d.demoCues));
  store.setCues(demoCues, { recordHistory: true });
  if (!store.state.video.url) {
    store.setVideo({ duration: 8.2, width: 1080, height: 1920 });
    els.timelineScrubber.max = "8.2";
    els.dropOverlay.classList.add("hidden");
    demoTime = 0.2;
    els.timelineScrubber.value = String(demoTime);
    markDirty();
    if (!demoPlaying) togglePlayPause();
  }
  updateActionButtons();
  showToast(d.toastDemo, "success");
}

function setDemoAspect(ratio) {
  if (store.state.video.url && store.state.video.hasVideoTrack) return;
  const map = {
    "9:16": { vw: 1080, vh: 1920, cw: 720, ch: 1280 },
    "16:9": { vw: 1920, vh: 1080, cw: 1280, ch: 720 },
    "1:1": { vw: 1080, vh: 1080, cw: 720, ch: 720 },
  };
  const cfg = map[ratio] || map["9:16"];
  store.setVideo({ width: cfg.vw, height: cfg.vh });
  els.previewCanvas.width = cfg.cw;
  els.previewCanvas.height = cfg.ch;
  if (els.stageMetaPill) {
    els.stageMetaPill.textContent = `${cfg.vw} × ${cfg.vh} • 30 FPS`;
  }
  els.aspectPills.querySelectorAll(".aspect-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.aspect === ratio);
  });
  markDirty();
}

// ---- High-FPS Slew-Synced Playback Clock (Zero 25Hz Video Time Micro-Stutter) ----
let clockVideoTime = 0;
let clockWallMs = 0;

function syncSmoothClock() {
  clockVideoTime = els.sourceVideo.currentTime || 0;
  clockWallMs = performance.now();
  markDirty();
}

function getCurrentTime() {
  if (store.state.video.url) {
    const raw = els.sourceVideo.currentTime || 0;
    if (els.sourceVideo.paused || els.sourceVideo.ended) {
      clockVideoTime = raw;
      clockWallMs = performance.now();
      return raw;
    }
    const now = performance.now();
    const rate = els.sourceVideo.playbackRate || 1;
    const est = clockVideoTime + ((now - clockWallMs) / 1000) * rate;
    const diff = raw - est;
    if (Math.abs(diff) > 0.12) {
      // Large jump (seek / stall): re-anchor immediately
      clockVideoTime = raw;
      clockWallMs = now;
      return raw;
    }
    // Gentle slew correction (no frame snap!)
    const corrected = est + diff * 0.08;
    clockVideoTime = corrected;
    clockWallMs = now;
    return Math.max(0, corrected);
  }
  return demoTime;
}

function setCurrentTime(t) {
  const max = getEffectiveDuration();
  const clamped = Math.max(0, Math.min(t, max));
  if (store.state.video.url) {
    els.sourceVideo.currentTime = clamped;
    clockVideoTime = clamped;
    clockWallMs = performance.now();
  } else {
    demoTime = clamped;
  }
  if (!isScrubbing) {
    els.timelineScrubber.value = String(clamped);
  }
  markDirty();
}

function getEffectiveDuration() {
  const lastCue = store.state.cues.length
    ? Math.max(...store.state.cues.map((c) => c.end)) + 0.3
    : 0;
  return Math.max(store.state.video.duration || 0, lastCue, 1);
}

function stopDemoPlayback() {
  demoPlaying = false;
  markDirty();
}

const SVG_PLAY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const SVG_PAUSE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;
const SVG_VOL_ON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const SVG_VOL_OFF = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

function setPlayIcon(playing) {
  els.playPauseBtn.innerHTML = playing ? SVG_PAUSE : SVG_PLAY;
}

function togglePlayPause() {
  if (store.state.video.url) {
    if (els.sourceVideo.paused) {
      syncSmoothClock();
      els.sourceVideo.play().catch(() => {});
      setPlayIcon(true);
    } else {
      els.sourceVideo.pause();
      setPlayIcon(false);
    }
    markDirty();
  } else if (store.state.cues.length) {
    demoPlaying = !demoPlaying;
    lastFrameWallMs = performance.now();
    setPlayIcon(demoPlaying);
    markDirty();
  }
}

function formatShortTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, "0");
  return `${String(m).padStart(2, "0")}:${rem}`;
}

let lastActiveCueId = null;

/**
 * Single Unified 60/120 FPS Render Loop:
 *   - Frame-locks demo clock advancement and canvas draw in one callback (zero dual-RAF jitter).
 *   - Sleeps at 0% CPU/GPU when paused & clean so UI scrolling/sliders feel instantaneous.
 *   - Avoids redundant DOM writes on timecode & scrubber.
 */
function startPreviewLoop() {
  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrameWallMs) / 1000));
    lastFrameWallMs = now;

    const hasVideo = Boolean(store.state.video.url);
    const isVideoPlaying = hasVideo && !els.sourceVideo.paused && !els.sourceVideo.ended;

    if (!hasVideo && demoPlaying && !isScrubbing) {
      const dur = getEffectiveDuration();
      demoTime += dt;
      if (demoTime > dur) demoTime = 0;
    }

    const activeMotion = isVideoPlaying || (demoPlaying && !hasVideo);

    if (activeMotion || needsRender) {
      needsRender = false;
      const t = getCurrentTime();
      const dur = getEffectiveDuration();

      renderFrame(
        previewCtx,
        hasVideo ? els.sourceVideo : null,
        t,
        store.state,
        { isExport: false }
      );

      if (activeMotion && !isScrubbing) {
        els.timelineScrubber.value = t.toFixed(3);
      }

      const tc = `${formatShortTime(t)} / ${formatShortTime(dur)}`;
      if (tc !== lastTimecodeStr) {
        lastTimecodeStr = tc;
        els.timecode.textContent = tc;
      }

      const active = store.getActiveCue(t);
      const activeId = active?.id || null;
      if (activeId !== lastActiveCueId) {
        lastActiveCueId = activeId;
        document.querySelectorAll(".cue-card").forEach((el) => {
          el.classList.toggle("active", el.dataset.id === activeId);
        });
        document.querySelectorAll(".timeline-cue-bar").forEach((el) => {
          el.classList.toggle("active", el.dataset.id === activeId);
        });
      }
    }

    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---- Focus-Preserving Subtitle Cue List ----
function renderWordChips(container, cue) {
  container.innerHTML = "";
  for (const w of cue.words || []) {
    const chip = document.createElement("span");
    chip.className = "word-chip";
    chip.textContent = `${w.text} · ${w.start.toFixed(1)}s`;
    chip.addEventListener("click", (e) => {
      e.stopPropagation();
      setCurrentTime(w.start + 0.01);
    });
    container.appendChild(chip);
  }
}

function renderCueList() {
  const cues = store.state.cues;
  const d = getDict(selectedAsrLang);
  els.cueCountBadge.textContent = String(cues.length);
  els.timelineScrubber.max = String(getEffectiveDuration());
  if (els.mobileSubNavLabel) {
    els.mobileSubNavLabel.textContent = cues.length > 0 ? d.navSubtitles : d.navGenerateSub;
  }

  if (!cues.length) {
    if (store.state.video.file) {
      const dur = (store.state.video.duration || 0).toFixed(1);
      const safeName = String(store.state.video.name || "Media").replace(
        /[&<>"']/g,
        (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
      );
      els.cueList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
          </div>
          <p class="empty-title">${d.readyTitle}</p>
          <span class="ready-file-meta mono" title="${safeName}">${safeName} · ${dur}s</span>
          <p class="muted">${d.readyDesc}</p>
          <div class="voice-lang-switch" id="voiceLangSwitch" role="group" aria-label="Voice language">
            <button type="button" class="vl-btn ${speechLangMode === "auto" ? "active" : ""}" data-vlang="auto">${d.voiceLangAuto}</button>
            <button type="button" class="vl-btn ${speechLangMode === "en" ? "active" : ""}" data-vlang="en">${d.voiceLangEn}</button>
            <button type="button" class="vl-btn ${speechLangMode === "bn" ? "active" : ""}" data-vlang="bn">${d.voiceLangBn}</button>
          </div>
          <button type="button" class="btn btn-primary" id="generateSubInlineBtn">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
            <span>${d.generateSubBtn}</span>
          </button>
        </div>`;

      const genBtn = document.getElementById("generateSubInlineBtn");
      if (genBtn) {
        genBtn.disabled = store.state.ui.transcribing;
        genBtn.addEventListener("click", runTranscription);
      }
      const vSwitch = document.getElementById("voiceLangSwitch");
      if (vSwitch) {
        vSwitch.querySelectorAll(".vl-btn").forEach((b) => {
          b.addEventListener("click", () => {
            speechLangMode = b.dataset.vlang || "auto";
            vSwitch.querySelectorAll(".vl-btn").forEach((x) => {
              x.classList.toggle("active", x === b);
            });
          });
        });
      }
      renderTimelineCues();
      return;
    }

    els.cueList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/></svg>
        </div>
        <p class="empty-title">${d.emptyTitle}</p>
        <p class="muted">${d.emptyDesc}</p>
        <button class="btn btn-primary btn-sm" id="loadDemoBtnInline">${d.tryDemoBtn}</button>
      </div>`;
    const btn = document.getElementById("loadDemoBtnInline");
    if (btn) btn.addEventListener("click", loadDemoSubtitles);
    renderTimelineCues();
    return;
  }

  const frag = document.createDocumentFragment();
  cues.forEach((cue, idx) => {
    const card = document.createElement("div");
    card.className = "cue-card" + (cue.id === lastActiveCueId ? " active" : "");
    card.dataset.id = cue.id;

    card.innerHTML = `
      <div class="cue-top">
        <div class="cue-times">
          <span class="cue-index mono">#${String(idx + 1).padStart(2, "0")}</span>
          <input class="time-input start-in" type="number" inputmode="decimal" step="0.05" min="0" value="${cue.start.toFixed(2)}" title="Start (sec)" />
          <span>→</span>
          <input class="time-input end-in" type="number" inputmode="decimal" step="0.05" min="0" value="${cue.end.toFixed(2)}" title="End (sec)" />
        </div>
        <div class="cue-actions">
          <button type="button" class="btn btn-xs btn-ghost split-btn" title="${d.splitTitle}">${d.splitBtn}</button>
          ${idx < cues.length - 1 ? `<button type="button" class="btn btn-xs btn-ghost merge-btn" title="${d.mergeTitle}">${d.mergeBtn}</button>` : ""}
          <button type="button" class="btn btn-xs btn-ghost del-btn" title="${d.delTitle}">✕</button>
        </div>
      </div>
      <textarea class="cue-text" rows="2" spellcheck="false"></textarea>
      <div class="cue-words-preview"></div>
    `;

    const ta = card.querySelector(".cue-text");
    ta.value = cue.text;
    const wordsWrap = card.querySelector(".cue-words-preview");
    renderWordChips(wordsWrap, cue);

    card.addEventListener("click", () => {
      setCurrentTime(cue.start + 0.02);
    });

    // In-place update: never destroys textarea while typing Bengali!
    ta.addEventListener("input", () => {
      store.updateCueText(cue.id, ta.value);
    });

    const startIn = card.querySelector(".start-in");
    const endIn = card.querySelector(".end-in");
    const commitTime = () => store.updateCueTiming(cue.id, startIn.value, endIn.value);
    startIn.addEventListener("change", commitTime);
    endIn.addEventListener("change", commitTime);

    card.querySelector(".split-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      store.splitCue(cue.id);
    });
    const mergeBtn = card.querySelector(".merge-btn");
    if (mergeBtn) {
      mergeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        store.mergeWithNext(cue.id);
      });
    }
    card.querySelector(".del-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      store.deleteCue(cue.id);
    });

    frag.appendChild(card);
  });

  els.cueList.innerHTML = "";
  els.cueList.appendChild(frag);
  renderTimelineCues();
}

function renderTimelineCues() {
  const dur = getEffectiveDuration();
  els.timelineCues.innerHTML = "";
  for (const cue of store.state.cues) {
    const bar = document.createElement("div");
    bar.className = "timeline-cue-bar" + (cue.id === lastActiveCueId ? " active" : "");
    bar.dataset.id = cue.id;
    const leftPct = Math.max(0, Math.min(100, (cue.start / dur) * 100));
    const widthPct = Math.max(0.8, Math.min(100 - leftPct, ((cue.end - cue.start) / dur) * 100));
    bar.style.left = `${leftPct}%`;
    bar.style.width = `${widthPct}%`;
    els.timelineCues.appendChild(bar);
  }
}

// ---- Inspector: 100 Presets + Categories + Custom Style ----
function renderCategories() {
  const d = getDict(selectedAsrLang);
  els.categoryStrip.innerHTML = "";
  for (const cat of PRESET_CATEGORIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-pill" + (cat.id === activeCategory ? " active" : "");
    btn.textContent = d.categories[cat.id] || cat.label;
    btn.addEventListener("click", () => {
      activeCategory = cat.id;
      renderCategories();
      renderPresetGrid();
    });
    els.categoryStrip.appendChild(btn);
  }
}

function buildPresetThumbHTML(p) {
  const st = p.style;
  const anim = st.animationType;
  const text = getPresetPreviewText(p, selectedAsrLang);

  if (anim === "pill-outline-glide") {
    return `<span style="color:${st.activeWordColor};padding:2px 11px;border-radius:999px;border:2px solid ${st.activeBgColor};box-shadow:0 0 10px ${st.activeBgColor}66;">${text}</span>`;
  }
  if (anim === "sticker-cutout") {
    return `<span style="color:${st.activeWordColor};background:#fff;padding:2px 10px;border-radius:8px;font-weight:800;box-shadow:0 3px 10px rgba(0,0,0,0.45);display:inline-block;transform:rotate(-2deg);">${text}</span>`;
  }
  if (anim === "spark-burst") {
    return `<span style="color:${st.activeWordColor};text-shadow:0 0 12px ${st.activeBgColor}88;">✦ ${text} ✦</span>`;
  }
  if (anim === "double-bar-frame") {
    return `<span style="color:${st.activeWordColor};padding:2px 8px;border-top:2.5px solid ${st.activeBgColor};border-bottom:2.5px solid ${st.activeBgColor};">${text}</span>`;
  }
  if (anim === "brush-stroke") {
    return `<span style="background:${st.activeBgColor};color:${st.activeWordColor};padding:3px 12px;border-radius:14px 4px 12px 5px;display:inline-block;transform:rotate(-1.5deg);">${text}</span>`;
  }
  if (anim === "spotlight-sweep") {
    return `<span style="color:${st.activeWordColor};padding:4px 12px;border-radius:999px;background:radial-gradient(circle,${st.activeBgColor}44 0%,transparent 75%);">${text}</span>`;
  }
  if (anim === "tag-ribbon-left") {
    return `<span style="background:rgba(12,13,18,0.9);color:${st.activeWordColor};padding:3px 10px 3px 9px;border-left:3.5px solid ${st.activeBgColor};border-radius:4px;font-size:16px;">${text}</span>`;
  }
  if (anim === "underline-double") {
    return `<span style="color:${st.textColor};padding-bottom:2px;border-bottom:3px double ${st.activeWordColor};">${text}</span>`;
  }
  if (anim === "rainbow-prism") {
    return `<span style="background:linear-gradient(90deg,#FF5A36,#FACC15,#34D399,#38BDF8,#C084FC);-webkit-background-clip:text;background-clip:text;color:transparent;">${text}</span>`;
  }
  if (anim === "glitch-rgb") {
    return `<span style="color:#fff;text-shadow:-2.5px 0 #00F5FF,2.5px 0 #FF2A85;letter-spacing:0.5px;">${text}</span>`;
  }
  if (anim === "bracket-focus") {
    return `<span style="color:#fff;padding:2px 9px;border-left:2.5px solid ${st.activeBgColor};border-right:2.5px solid ${st.activeBgColor};border-radius:3px;">${text.replace(/[\[\]]/g, "")}</span>`;
  }
  if (anim === "ribbon-wipe") {
    return `<span style="background:${st.activeBgColor};color:${st.activeWordColor};padding:2px 13px;display:inline-block;transform:skewX(-12deg);"><span style="display:inline-block;transform:skewX(12deg);">${text}</span></span>`;
  }
  if (anim === "double-outline") {
    return `<span style="color:${st.activeWordColor};text-shadow:3px 3px 0 ${st.activeBgColor};">${text}</span>`;
  }
  if (anim === "stamp-slam") {
    return `<span style="color:${st.activeWordColor};font-weight:800;text-shadow:0 3px 12px ${st.activeWordColor}55;letter-spacing:0.4px;">${text}</span>`;
  }
  if (anim === "mirror-reflect") {
    return `<span style="color:${st.activeWordColor};text-shadow:0 10px 6px ${st.activeWordColor}44;">${text}</span>`;
  }
  if (anim === "duo-box-glide") {
    const inner = st.strokeColor && st.strokeColor !== "#000000" ? st.strokeColor : "rgba(0,0,0,0.28)";
    const parts = text.split(" ");
    const first = parts[0] || (selectedAsrLang === "bn" ? "নম্বর" : "ALL");
    const second = parts[1] || (selectedAsrLang === "bn" ? "সব" : "PRO");
    return `<span style="background:${st.activeBgColor};color:${st.textColor};padding:4px 9px;border-radius:4px;display:inline-flex;align-items:center;gap:4px;font-size:15.5px;"><span>${first}</span><span style="background:${inner};padding:1px 6px;border-radius:5px;">${second}</span></span>`;
  }
  if (anim === "padded-box") {
    return `<span style="background:${st.activeBgColor};color:${st.textColor};padding:4px 14px;border-radius:8px;box-shadow:0 3px 10px rgba(0,0,0,0.35);">${text}</span>`;
  }
  if (anim === "highlight-marker") {
    return `<span style="background:${st.activeBgColor};color:${st.activeWordColor};padding:2px 11px;border-radius:5px;display:inline-block;transform:rotate(-2.5deg);">${text}</span>`;
  }
  if (anim === "glide-pill" || anim === "box-pop") {
    return `<span style="background:${st.activeBgColor};color:${st.activeWordColor};padding:2px 11px;border-radius:8px;box-shadow:0 3px 10px ${st.activeBgColor}55;">${text}</span>`;
  }
  if (anim === "underline-glide") {
    return `<span style="color:${st.textColor};padding-bottom:2px;border-bottom:3px solid ${st.activeWordColor};box-shadow:0 4px 8px -3px ${st.activeWordColor};">${text}</span>`;
  }
  if (anim === "gradient-flow") {
    return `<span style="background:linear-gradient(90deg,${st.activeWordColor},#ffffff,${st.activeBgColor});-webkit-background-clip:text;background-clip:text;color:transparent;">${text}</span>`;
  }
  if (anim === "karaoke-sweep" || anim === "glow-karaoke") {
    return `<span style="background:linear-gradient(90deg,${st.activeWordColor} 58%,rgba(255,255,255,0.42) 58%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 6px ${st.activeWordColor}44);">${text}</span>`;
  }
  if (anim === "neon-glow") {
    return `<span style="color:#fff;text-shadow:0 0 8px ${st.activeWordColor},0 0 18px ${st.activeWordColor};">${text}</span>`;
  }
  if (anim === "tilt-pop") {
    return `<span style="color:${st.activeWordColor};display:inline-block;transform:rotate(-4deg) scale(1.05);text-shadow:0 3px 0 #000;">${text}</span>`;
  }
  if (anim === "classic-glass") {
    return `<span style="background:rgba(9,9,11,0.85);color:${st.activeWordColor};padding:3px 11px;border-radius:7px;border:1px solid rgba(255,255,255,0.18);font-size:16px;">${text}</span>`;
  }
  return `<span style="color:${st.activeWordColor};text-shadow:0 2px 10px ${st.activeWordColor}55;">${text}</span>`;
}

function renderPresetGrid() {
  const filtered = getPresetsByCategory(activeCategory);

  els.presetGrid.innerHTML = "";
  for (const p of filtered) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-card" + (store.state.style.preset === p.id ? " active" : "");
    btn.dataset.preset = p.id;
    const st = p.style;

    btn.innerHTML = `
      <div class="preset-thumb" style="font-family:'${st.fontFamily}','Montserrat',sans-serif;">
        ${buildPresetThumbHTML(p)}
      </div>
      <div class="preset-meta">
        <span class="preset-name">${getPresetName(p, selectedAsrLang)}</span>
        <span class="preset-badge">${p.badge}</span>
      </div>
    `;
    btn.addEventListener("click", () => {
      store.updateStyle({ ...p.style }, { recordHistory: true });
      syncInspectorFromState();
      if (!store.state.cues.length) {
        loadDemoSubtitles();
      } else if (!store.state.video.url && !demoPlaying) {
        // Auto-play demo when user taps a preset so they immediately see the smooth motion!
        togglePlayPause();
      }
    });
    els.presetGrid.appendChild(btn);
  }
}

function initInspector() {
  els.fontSelect.innerHTML = BENGALI_FONTS.map(
    (f) => `<option value="${f.name}">${f.label}</option>`
  ).join("");

  renderAnimationOptions();
  renderCategories();
  renderPresetGrid();

  // Desktop right-panel segmented switch
  document.querySelectorAll("[data-inspector-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.inspectorTab;
      document.querySelectorAll("[data-inspector-tab]").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      els.presetsView.classList.toggle("hidden-desktop", tab !== "presets");
      els.styleView.classList.toggle("hidden-desktop", tab !== "style");
    });
  });

  // Mobile bottom nav switch
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      document.body.dataset.mobileTab = tab;
      document.querySelectorAll(".nav-tab").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      syncExportCardsPlacement();
    });
  });

  // Style inputs
  els.animationSelect.addEventListener("change", () =>
    store.updateStyle({ animationType: els.animationSelect.value }, { recordHistory: true })
  );
  els.fontSelect.addEventListener("change", () =>
    store.updateStyle({ fontFamily: els.fontSelect.value }, { recordHistory: true })
  );
  els.fontSizeSlider.addEventListener("input", () => {
    const v = Number(els.fontSizeSlider.value);
    els.fontSizeVal.textContent = `${v}px`;
    store.updateStyle({ fontSize: v });
  });
  els.posYSlider.addEventListener("input", () => {
    const v = Number(els.posYSlider.value);
    els.posYVal.textContent = `${v}%`;
    store.updateStyle({ positionY: v / 100 });
  });
  els.maxWordsSlider.addEventListener("input", () => {
    const v = Number(els.maxWordsSlider.value);
    els.maxWordsVal.textContent = String(v);
    store.updateStyle({ maxWordsPerLine: v });
  });
  els.strokeWidthSlider.addEventListener("input", () => {
    const v = Number(els.strokeWidthSlider.value);
    els.strokeWidthVal.textContent = `${v}px`;
    store.updateStyle({ strokeWidth: v });
  });
  els.shadowBlurSlider.addEventListener("input", () => {
    const v = Number(els.shadowBlurSlider.value);
    els.shadowBlurVal.textContent = `${v}px`;
    store.updateStyle({ shadowBlur: v });
  });
  els.boxPaddingSlider.addEventListener("input", () => {
    const v = Number(els.boxPaddingSlider.value);
    els.boxPaddingVal.textContent = `${v}px`;
    store.updateStyle({ boxPadding: v });
  });
  els.textColorInput.addEventListener("input", () =>
    store.updateStyle({ textColor: els.textColorInput.value })
  );
  els.activeWordColorInput.addEventListener("input", () =>
    store.updateStyle({ activeWordColor: els.activeWordColorInput.value })
  );
  els.activeBgColorInput.addEventListener("input", () =>
    store.updateStyle({ activeBgColor: els.activeBgColorInput.value })
  );
  els.strokeColorInput.addEventListener("input", () =>
    store.updateStyle({ strokeColor: els.strokeColorInput.value })
  );
  els.safeZoneToggle.addEventListener("change", () =>
    store.updateStyle({ showSafeZone: els.safeZoneToggle.checked })
  );

  syncInspectorFromState();
}

function syncInspectorFromState() {
  const s = store.state.style;
  els.animationSelect.value = s.animationType;
  els.fontSelect.value = s.fontFamily;
  els.fontSizeSlider.value = String(s.fontSize);
  els.fontSizeVal.textContent = `${s.fontSize}px`;
  els.posYSlider.value = String(Math.round(s.positionY * 100));
  els.posYVal.textContent = `${Math.round(s.positionY * 100)}%`;
  els.maxWordsSlider.value = String(s.maxWordsPerLine);
  els.maxWordsVal.textContent = String(s.maxWordsPerLine);
  els.ruleMaxWords.value = String(s.maxWordsPerLine);
  els.ruleMaxWordsVal.textContent = getDict(selectedAsrLang).wordsUnit(s.maxWordsPerLine);
  els.ruleMaxChars.value = String(s.maxCharsPerLine || 28);
  els.ruleMaxCharsVal.textContent = String(s.maxCharsPerLine || 28);
  els.ruleMinDur.value = String(s.minDurationSec ?? 0.8);
  els.ruleMinDurVal.textContent = `${(s.minDurationSec ?? 0.8).toFixed(1)}s`;
  els.lineModeToggle.querySelectorAll(".lm-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.lines) === (s.captionLines || 1));
  });
  els.strokeWidthSlider.value = String(s.strokeWidth);
  els.strokeWidthVal.textContent = `${s.strokeWidth}px`;
  els.shadowBlurSlider.value = String(s.shadowBlur);
  els.shadowBlurVal.textContent = `${s.shadowBlur}px`;
  els.boxPaddingSlider.value = String(s.boxPadding ?? 20);
  els.boxPaddingVal.textContent = `${s.boxPadding ?? 20}px`;
  els.textColorInput.value = s.textColor;
  els.activeWordColorInput.value = s.activeWordColor;
  els.activeBgColorInput.value = s.activeBgColor;
  els.strokeColorInput.value = s.strokeColor;
  els.safeZoneToggle.checked = Boolean(s.showSafeZone);

  document.querySelectorAll(".preset-card").forEach((el) => {
    el.classList.toggle("active", el.dataset.preset === s.preset);
  });
}

// Move shared export cards cleanly between Desktop Modal and Mobile Export Tab
function syncExportCardsPlacement() {
  const isMobile = window.innerWidth < 1024;
  if (isMobile) {
    if (!els.mobileExportSlot.contains(els.exportCardsContainer)) {
      els.mobileExportSlot.appendChild(els.exportCardsContainer);
    }
  } else {
    if (!els.desktopExportSlot.contains(els.exportCardsContainer)) {
      els.desktopExportSlot.appendChild(els.exportCardsContainer);
    }
  }
}

function updateActionButtons() {
  const hasVideo = Boolean(store.state.video.file);
  const hasCues = store.state.cues.length > 0;
  const busy = store.state.ui.transcribing || store.state.ui.exporting;

  els.transcribeBtn.disabled = !hasVideo || busy;
  const genInline = document.getElementById("generateSubInlineBtn");
  if (genInline) genInline.disabled = !hasVideo || busy;
  els.openExportModalBtn.disabled = (!hasVideo && !hasCues) || busy;
  els.undoBtn.disabled = !store.canUndo() || busy;
  els.redoBtn.disabled = !store.canRedo() || busy;

  // Update individual export cards
  const setCard = (key, disabled) => {
    const btn = els.exportCardsContainer.querySelector(`[data-export="${key}"]`);
    if (btn) btn.disabled = disabled;
  };
  setCard("auto", !hasVideo || busy);
  setCard("webm", !hasVideo || busy);
  setCard("transparent", !hasCues || busy);
  setCard("greenscreen", !hasCues || !hasWebCodecs || busy);
  setCard("srt", !hasCues);
  setCard("vtt", !hasCues);
  setCard("json", !hasCues);
}

// ---- Export Execution ----
async function runExportAction(kind) {
  const d = getDict(selectedAsrLang);
  const base = (store.state.video.name || "subtitle-cv").replace(/\.[^.]+$/, "");

  if (kind === "srt") {
    triggerTextDownload(cuesToSRT(store.state.cues), `${base}.srt`);
    showToast(d.toastExportDone(".SRT"), "success");
    return;
  }
  if (kind === "vtt") {
    triggerTextDownload(cuesToVTT(store.state.cues), `${base}.vtt`, "text/vtt;charset=utf-8");
    showToast(d.toastExportDone(".VTT"), "success");
    return;
  }
  if (kind === "json") {
    triggerTextDownload(store.toProjectJSON(), `${base}.json`, "application/json;charset=utf-8");
    showToast(d.toastExportDone(".JSON"), "success");
    return;
  }

  // Video / Overlay exports
  const isOverlay = kind === "transparent" || kind === "greenscreen";
  if ((!isOverlay && !store.state.video.url) || store.state.ui.exporting) return;
  if (isOverlay && !store.state.cues.length) return;

  els.exportModal.classList.add("hidden");
  els.sourceVideo.pause();
  stopDemoPlayback();
  setPlayIcon(false);

  store.setUI({ exporting: true });
  updateActionButtons();
  exportAbortController = new AbortController();

  const useMp4 = kind === "mp4" || (kind === "auto" && hasWebCodecs);

  try {
    await document.fonts.ready;
    if (kind === "transparent") {
      showProgress(d.exportingTransparent(exportFps), 0.01, { cancellable: true });
      const blob = await exportTransparentWebM({
        state: store.state,
        fps: exportFps,
        quality: exportQuality,
        signal: exportAbortController.signal,
        onProgress: (p, msg) => showProgress(msg, p, { cancellable: true }),
      });
      triggerBlobDownload(blob, `${base}-transparent-sub.webm`);
      showToast(d.toastExportDone("Transparent WebM"), "success");
    } else if (kind === "greenscreen") {
      showProgress(d.exportingGreen(exportFps), 0.01, { cancellable: true });
      const blob = await exportMP4WebCodecs({
        state: store.state,
        fps: exportFps,
        quality: exportQuality,
        backgroundMode: "greenscreen",
        signal: exportAbortController.signal,
        onProgress: (p, msg) => showProgress(msg, p, { cancellable: true }),
      });
      triggerBlobDownload(blob, `${base}-greenscreen-sub.mp4`);
      showToast(d.toastExportDone("Green Screen MP4"), "success");
    } else if (useMp4) {
      showProgress(d.exportingMp4(exportFps, exportQuality.toUpperCase()), 0.01, { cancellable: true });
      const blob = await exportMP4WebCodecs({
        videoFile: store.state.video.file,
        videoUrl: store.state.video.url,
        state: store.state,
        fps: exportFps,
        quality: exportQuality,
        backgroundMode: "video",
        signal: exportAbortController.signal,
        onProgress: (p, msg) => showProgress(msg, p, { cancellable: true }),
      });
      triggerBlobDownload(blob, `${base}-subtitled.mp4`);
      showToast(d.toastExportDone("Full HD MP4"), "success");
    } else {
      showProgress(d.exportingWebm(exportFps), 0.01, { cancellable: true });
      const blob = await exportWebMFallback({
        videoUrl: store.state.video.url,
        state: store.state,
        fps: exportFps,
        quality: exportQuality,
        signal: exportAbortController.signal,
        onProgress: (p, msg) => showProgress(msg, p, { cancellable: true }),
      });
      triggerBlobDownload(blob, `${base}-subtitled.webm`);
      showToast(d.toastExportDone("WebM"), "success");
    }
  } catch (err) {
    if (err.name === "AbortError") {
      showToast(d.toastExportCancelled, "info");
    } else {
      console.error("Export failed:", err);
      showToast(d.toastExportFail(err.message), "error", 4500);
    }
  } finally {
    exportAbortController = null;
    store.setUI({ exporting: false });
    hideProgress();
    updateActionButtons();
  }
}

// ---- Global Event Bindings ----
function bindEvents() {
  const onFilePick = (input) => {
    if (input.files[0]) handleVideoFile(input.files[0]);
    input.value = "";
  };
  els.videoInput.addEventListener("change", () => onFilePick(els.videoInput));
  els.videoInputHero.addEventListener("change", () => onFilePick(els.videoInputHero));
  if (els.subtitleInput) {
    els.subtitleInput.addEventListener("change", () => {
      if (els.subtitleInput.files[0]) handleSubtitleImport(els.subtitleInput.files[0]);
      els.subtitleInput.value = "";
    });
  }

  ["dragenter", "dragover"].forEach((evt) => {
    els.dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropZone.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach((evt) => {
    els.dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropZone.classList.remove("drag-over");
    });
  });
  els.dropZone.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleVideoFile(file);
  });

  els.transcribeBtn.addEventListener("click", runTranscription);
  if (els.asrLangToggle) {
    els.asrLangToggle.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nextLang = btn.dataset.lang === "bn" ? "bn" : "en";
        // Switching UI to BN sets direct Bengali speech mode; switching to EN keeps smart Auto-Detect!
        speechLangMode = nextLang === "bn" ? "bn" : "auto";
        const cached = await isLanguageModelCached(nextLang);
        store.setEngine({ modelCached: cached });
        applyUiLanguage(nextLang);
        showToast(getDict(nextLang).toastModeSwitched(cached), "info", 2000);
      });
    });
  }
  els.playPauseBtn.addEventListener("click", togglePlayPause);
  els.expandPreviewBtn.addEventListener("click", () => {
    const expanded = document.body.classList.toggle("preview-expanded");
    const d = getDict(selectedAsrLang);
    els.expandPreviewBtn.title = expanded ? d.collapseTitle : d.expandTitle;
    els.expandPreviewBtn.setAttribute("aria-label", els.expandPreviewBtn.title);
  });
  els.muteBtn.addEventListener("click", () => {
    els.sourceVideo.muted = !els.sourceVideo.muted;
    els.muteBtn.innerHTML = els.sourceVideo.muted ? SVG_VOL_OFF : SVG_VOL_ON;
  });

  els.sourceVideo.addEventListener("loadeddata", syncSmoothClock);
  els.sourceVideo.addEventListener("play", syncSmoothClock);
  els.sourceVideo.addEventListener("pause", markDirty);
  els.sourceVideo.addEventListener("seeked", syncSmoothClock);
  els.sourceVideo.addEventListener("ended", () => {
    setPlayIcon(false);
    markDirty();
  });

  els.timelineScrubber.addEventListener("pointerdown", () => {
    isScrubbing = true;
  });
  window.addEventListener("pointerup", () => {
    if (isScrubbing) {
      isScrubbing = false;
      markDirty();
    }
  });
  els.timelineScrubber.addEventListener("input", () => {
    setCurrentTime(Number(els.timelineScrubber.value));
  });

  els.aspectPills.querySelectorAll(".aspect-btn").forEach((b) => {
    b.addEventListener("click", () => setDemoAspect(b.dataset.aspect));
  });

  els.addCueBtn.addEventListener("click", () => {
    store.addCue(null, getDict(selectedAsrLang).newCueDefault);
    updateActionButtons();
  });

  // Premiere Pro-style Caption Preferences controls (smooth expand/collapse)
  els.toggleRulesBtn.addEventListener("click", () => {
    const isCollapsed = els.captionRulesBox.classList.toggle("collapsed");
    els.toggleRulesBtn.setAttribute("aria-expanded", String(!isCollapsed));
  });

  els.lineModeToggle.querySelectorAll(".lm-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lines = Number(btn.dataset.lines);
      const d = getDict(selectedAsrLang);
      store.updateStyle({ captionLines: lines });
      syncInspectorFromState();
      if (store.state.cues.length) {
        store.reflowCues({ lines });
        showToast(lines === 1 ? d.toastSingleLine : d.toastDoubleLine);
      }
    });
  });

  els.ruleMaxWords.addEventListener("input", () => {
    const v = Number(els.ruleMaxWords.value);
    els.ruleMaxWordsVal.textContent = getDict(selectedAsrLang).wordsUnit(v);
    els.maxWordsSlider.value = String(v);
    els.maxWordsVal.textContent = String(v);
    store.updateStyle({ maxWordsPerLine: v });
  });

  els.ruleMaxChars.addEventListener("input", () => {
    const v = Number(els.ruleMaxChars.value);
    els.ruleMaxCharsVal.textContent = String(v);
    store.updateStyle({ maxCharsPerLine: v });
  });

  els.ruleMinDur.addEventListener("input", () => {
    const v = Number(els.ruleMinDur.value);
    els.ruleMinDurVal.textContent = `${v.toFixed(1)}s`;
    store.updateStyle({ minDurationSec: v });
  });

  els.applyCaptionRulesBtn.addEventListener("click", () => {
    const d = getDict(selectedAsrLang);
    if (!store.state.cues.length) {
      showToast(d.toastNeedCues, "info");
      return;
    }
    store.reflowCues({
      lines: store.state.style.captionLines || 1,
      maxWordsPerLine: Number(els.ruleMaxWords.value),
      maxCharsPerLine: Number(els.ruleMaxChars.value),
      minDurationSec: Number(els.ruleMinDur.value),
    });
    showToast(
      d.toastRulesApplied(store.state.style.captionLines, els.ruleMaxWords.value),
      "success"
    );
  });

  if (els.loadDemoBtn) els.loadDemoBtn.addEventListener("click", loadDemoSubtitles);
  if (els.loadDemoHeroBtn) els.loadDemoHeroBtn.addEventListener("click", loadDemoSubtitles);

  // Undo / Redo
  els.undoBtn.addEventListener("click", () => {
    if (store.undo()) showToast(getDict(selectedAsrLang).toastUndo);
  });
  els.redoBtn.addEventListener("click", () => {
    if (store.redo()) showToast(getDict(selectedAsrLang).toastRedo);
  });

  // Export Modal & Cards
  els.openExportModalBtn.addEventListener("click", () => {
    syncExportCardsPlacement();
    els.exportModal.classList.remove("hidden");
  });
  els.closeExportModalBtn.addEventListener("click", () => {
    els.exportModal.classList.add("hidden");
  });
  els.exportModal.addEventListener("click", (e) => {
    if (e.target === els.exportModal) els.exportModal.classList.add("hidden");
  });

  els.exportFpsToggle.querySelectorAll(".es-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      exportFps = Number(btn.dataset.fps) || 30;
      store.setVideo({ fps: exportFps });
      els.exportFpsToggle.querySelectorAll(".es-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      if (els.stageMetaPill) {
        els.stageMetaPill.textContent = `${store.state.video.width} × ${store.state.video.height} • ${exportFps} FPS`;
      }
    });
  });

  els.exportQualityToggle.querySelectorAll(".es-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      exportQuality = btn.dataset.quality || "high";
      els.exportQualityToggle.querySelectorAll(".es-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
    });
  });

  els.exportCardsContainer.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-export]");
    if (!btn || btn.disabled) return;
    runExportAction(btn.dataset.export);
  });

  els.cancelExportBtn.addEventListener("click", () => {
    if (exportAbortController) exportAbortController.abort();
  });

  els.clearCacheBtn.addEventListener("click", async () => {
    await clearModelCache();
    store.setEngine({ modelCached: false });
    if (!store.state.engine.ready) {
      setEnginePill("ready", getDict(selectedAsrLang).engineIdle);
    }
    showToast(getDict(selectedAsrLang).toastCacheCleared, "info");
  });

  window.addEventListener("resize", syncExportCardsPlacement);

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    const inInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && !inInput) {
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        if (store.undo()) showToast(getDict(selectedAsrLang).toastUndo);
        return;
      }
      if (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey)) {
        e.preventDefault();
        if (store.redo()) showToast(getDict(selectedAsrLang).toastRedo);
        return;
      }
    }
    if (e.code === "Space" && !inInput) {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === "Escape") {
      els.exportModal.classList.add("hidden");
      document.body.classList.remove("preview-expanded");
    }
  });

  // Reactive store listener (with focus-preserving cue-text handler!)
  store.subscribe((state, reason, payload) => {
    markDirty();
    if (reason === "cues") {
      renderCueList();
      updateActionButtons();
    } else if (reason === "cue-text" && payload) {
      // Update ONLY word chips in-place — never re-render textarea!
      const card = els.cueList.querySelector(`.cue-card[data-id="${payload.id}"]`);
      const chips = card?.querySelector(".cue-words-preview");
      if (chips) renderWordChips(chips, payload.cue);
      updateActionButtons();
    } else if (reason === "history") {
      renderCueList();
      syncInspectorFromState();
      updateActionButtons();
    } else if (reason === "style") {
      updateActionButtons();
    }
  });
}

// ---- App Init (Zero AI Model / WASM Downloads Until User Imports Media & Runs Auto Caption!) ----
async function init() {
  registerIsolationSW();
  initInspector();
  bindEvents();
  syncExportCardsPlacement();
  applyUiLanguage("en");
  startPreviewLoop();

  hasWebCodecs = await supportsWebCodecsMP4();
  const d = getDict(selectedAsrLang);
  els.exportModeBadge.textContent = hasWebCodecs ? d.exportModePro : d.exportModeUni;
  updateActionButtons();

  document.fonts.ready.then(() => {
    markDirty();
  });

  // Only inspects local Cache API — 0 bytes downloaded from network before user imports media!
  await refreshEngineIdleStatus();

  // Support direct "Try Interactive Demo" link from Home Page (studio.html?demo=1)
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("lang") === "bn") {
      applyUiLanguage("bn");
    }
    if (params.get("demo") === "1" && !store.state.cues.length) {
      loadDemoSubtitles();
    }
  } catch {}
}

init();
