/**
 * state.js
 * Central Single-Source-of-Truth state store with Undo/Redo history
 * and targeted change reasons (so typing in a cue never loses textarea focus!).
 */
import { alignWordsToCue, groupWordsIntoCues } from "./timestamp-aligner.js";

export const DEFAULT_STYLE = {
  preset: "hormozi-gold",
  fontFamily: "Hind Siliguri",
  fontSize: 68,
  fontWeight: 700,
  textColor: "#FFFFFF",
  activeWordColor: "#FFD700",
  activeBgColor: "#E11D48",
  strokeColor: "#000000",
  strokeWidth: 11,
  shadowBlur: 18,
  boxPadding: 20,
  wordSpacing: 1,
  positionY: 0.76,
  maxWordsPerLine: 3,
  captionLines: 1,
  maxCharsPerLine: 28,
  minDurationSec: 0.8,
  animationType: "spring-pop",
  showSafeZone: false,
};

const MAX_HISTORY = 30;

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

class Store {
  constructor() {
    this.state = {
      video: {
        name: "",
        url: null,
        file: null,
        width: 1080,
        height: 1920,
        fps: 30,
        duration: 0,
      },
      style: { ...DEFAULT_STYLE },
      cues: [],
      selectedCueId: null,
      engine: {
        ready: false,
        wasmVariant: "",
        threads: 1,
        modelLoaded: false,
        modelCached: false,
      },
      ui: {
        transcribing: false,
        exporting: false,
        currentTime: 0,
      },
    };
    this._listeners = new Set();
    this._undoStack = [];
    this._redoStack = [];
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  notify(reason = "update", payload = null) {
    for (const fn of this._listeners) {
      try {
        fn(this.state, reason, payload);
      } catch (err) {
        console.error("Store listener error:", err);
      }
    }
  }

  _pushHistory() {
    this._undoStack.push({
      cues: deepClone(this.state.cues),
      style: deepClone(this.state.style),
    });
    if (this._undoStack.length > MAX_HISTORY) this._undoStack.shift();
    this._redoStack.length = 0;
  }

  canUndo() {
    return this._undoStack.length > 0;
  }

  canRedo() {
    return this._redoStack.length > 0;
  }

  undo() {
    if (!this._undoStack.length) return false;
    this._redoStack.push({
      cues: deepClone(this.state.cues),
      style: deepClone(this.state.style),
    });
    const prev = this._undoStack.pop();
    this.state.cues = prev.cues;
    this.state.style = prev.style;
    this.notify("history");
    return true;
  }

  redo() {
    if (!this._redoStack.length) return false;
    this._undoStack.push({
      cues: deepClone(this.state.cues),
      style: deepClone(this.state.style),
    });
    const next = this._redoStack.pop();
    this.state.cues = next.cues;
    this.state.style = next.style;
    this.notify("history");
    return true;
  }

  setVideo(meta) {
    if (this.state.video.url && this.state.video.url !== meta.url) {
      URL.revokeObjectURL(this.state.video.url);
    }
    this.state.video = { ...this.state.video, ...meta };
    this.notify("video");
  }

  setEngine(patch) {
    this.state.engine = { ...this.state.engine, ...patch };
    this.notify("engine");
  }

  setUI(patch) {
    this.state.ui = { ...this.state.ui, ...patch };
    this.notify("ui");
  }

  updateStyle(patch, { recordHistory = false } = {}) {
    if (recordHistory) this._pushHistory();
    this.state.style = { ...this.state.style, ...patch };
    this.notify("style");
  }

  setCues(cues, { recordHistory = false } = {}) {
    if (recordHistory && this.state.cues.length) this._pushHistory();
    this.state.cues = cues;
    this.state.selectedCueId = cues[0]?.id || null;
    this.notify("cues");
  }

  selectCue(id) {
    this.state.selectedCueId = id;
    this.notify("selection");
  }

  /**
   * Updates cue text IN-PLACE without triggering a full cue-list DOM rebuild,
   * so the user's cursor and keyboard never lose focus while typing Bengali!
   */
  updateCueText(id, newText) {
    const cue = this.state.cues.find((c) => c.id === id);
    if (!cue) return;
    cue.text = newText;
    cue.words = alignWordsToCue(newText, cue.start, cue.end, cue.words);
    this.notify("cue-text", { id, cue });
  }

  updateCueTiming(id, start, end) {
    const cue = this.state.cues.find((c) => c.id === id);
    if (!cue) return;
    this._pushHistory();
    const s = Math.max(0, Number(start) || 0);
    const e = Math.max(s + 0.1, Number(end) || s + 0.5);
    cue.start = Math.round(s * 100) / 100;
    cue.end = Math.round(e * 100) / 100;
    cue.words = alignWordsToCue(cue.text, cue.start, cue.end, cue.words);
    this.notify("cues");
  }

  splitCue(id) {
    const idx = this.state.cues.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const cue = this.state.cues[idx];
    if (!cue.words || cue.words.length < 2) return;
    this._pushHistory();

    const mid = Math.ceil(cue.words.length / 2);
    const leftWords = cue.words.slice(0, mid);
    const rightWords = cue.words.slice(mid);

    const leftCue = {
      id: `cue_${Date.now()}_a`,
      start: leftWords[0].start,
      end: leftWords[leftWords.length - 1].end,
      text: leftWords.map((w) => w.text).join(" "),
      words: leftWords,
    };
    const rightCue = {
      id: `cue_${Date.now()}_b`,
      start: rightWords[0].start,
      end: rightWords[rightWords.length - 1].end,
      text: rightWords.map((w) => w.text).join(" "),
      words: rightWords,
    };

    this.state.cues.splice(idx, 1, leftCue, rightCue);
    this.state.selectedCueId = leftCue.id;
    this.notify("cues");
  }

  mergeWithNext(id) {
    const idx = this.state.cues.findIndex((c) => c.id === id);
    if (idx < 0 || idx >= this.state.cues.length - 1) return;
    this._pushHistory();
    const a = this.state.cues[idx];
    const b = this.state.cues[idx + 1];
    const mergedWords = [...a.words, ...b.words];
    const merged = {
      id: a.id,
      start: a.start,
      end: Math.max(a.end, b.end),
      text: `${a.text} ${b.text}`.trim(),
      words: mergedWords,
    };
    this.state.cues.splice(idx, 2, merged);
    this.state.selectedCueId = merged.id;
    this.notify("cues");
  }

  deleteCue(id) {
    const idx = this.state.cues.findIndex((c) => c.id === id);
    if (idx < 0) return;
    this._pushHistory();
    this.state.cues.splice(idx, 1);
    if (this.state.selectedCueId === id) {
      this.state.selectedCueId =
        this.state.cues[Math.min(idx, this.state.cues.length - 1)]?.id || null;
    }
    this.notify("cues");
  }

  addCue(afterId = null, defaultText = "New subtitle line") {
    this._pushHistory();
    const idx = afterId
      ? this.state.cues.findIndex((c) => c.id === afterId)
      : this.state.cues.length - 1;
    const prev = idx >= 0 ? this.state.cues[idx] : null;
    const start = prev ? Math.round((prev.end + 0.05) * 100) / 100 : 0;
    const end = Math.round((start + 2.0) * 100) / 100;
    const text = defaultText || "New subtitle line";
    const cue = {
      id: `cue_${Date.now()}`,
      start,
      end,
      text,
      words: alignWordsToCue(text, start, end),
    };
    this.state.cues.splice(idx + 1, 0, cue);
    this.state.selectedCueId = cue.id;
    this.notify("cues");
    return cue;
  }

  autoSplitForShorts(maxWords = null) {
    const limit = maxWords || this.state.style.maxWordsPerLine || 3;
    this.reflowCues({
      lines: this.state.style.captionLines || 1,
      maxWordsPerLine: limit,
      maxCharsPerLine: this.state.style.maxCharsPerLine || 28,
      minDurationSec: this.state.style.minDurationSec ?? 0.8,
    });
  }

  /**
   * Premiere Pro-style caption reflow: re-segments all cues based on
   * Single/Double line, Max Words/Line, Max Chars/Line, and Min Duration.
   */
  reflowCues(opts = {}) {
    const allWords = this.state.cues.flatMap((c) =>
      c.words && c.words.length ? c.words : alignWordsToCue(c.text, c.start, c.end)
    );
    if (!allWords.length) return;
    this._pushHistory();
    const lines = opts.lines ?? this.state.style.captionLines ?? 1;
    const maxWordsPerLine = opts.maxWordsPerLine ?? this.state.style.maxWordsPerLine ?? 3;
    const maxCharsPerLine = opts.maxCharsPerLine ?? this.state.style.maxCharsPerLine ?? 28;
    const minDurationSec = opts.minDurationSec ?? this.state.style.minDurationSec ?? 0.8;

    this.state.style = {
      ...this.state.style,
      captionLines: lines,
      maxWordsPerLine,
      maxCharsPerLine,
      minDurationSec,
    };

    const cues = groupWordsIntoCues(allWords, {
      lines,
      maxWordsPerLine,
      maxCharsPerLine,
      minDurationSec,
      maxGapSec: 0.65,
    });
    this.setCues(cues);
  }

  getActiveCue(time) {
    for (const cue of this.state.cues) {
      if (time >= cue.start && time <= cue.end) {
        return cue;
      }
    }
    return null;
  }

  toProjectJSON() {
    return JSON.stringify(
      {
        video: {
          name: this.state.video.name,
          width: this.state.video.width,
          height: this.state.video.height,
          fps: this.state.video.fps,
          duration: this.state.video.duration,
        },
        style: this.state.style,
        cues: this.state.cues,
      },
      null,
      2
    );
  }
}

export const store = new Store();
