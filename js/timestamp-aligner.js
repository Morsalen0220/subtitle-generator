/**
 * timestamp-aligner.js
 * Word-level timestamp normalization, Bengali cue grouping, and proportional re-alignment
 * when the user edits Bengali text or cue timings.
 */

const SENTENCE_END_RE = /[।?!.…]$/;
const PAUSE_PUNCT_RE = /[,;:—–-]$/;

/**
 * Normalize raw TinyASR words: merge `join: true` tokens, strip empty/newline tokens,
 * and guarantee valid monotonic [start, end] bounds.
 * @param {Array<{text:string, start:number, end:number, join?:boolean}>} rawWords
 * @returns {Array<{text:string, start:number, end:number}>}
 */
export function normalizeWords(rawWords) {
  const out = [];
  for (const w of rawWords || []) {
    if (!w || typeof w.text !== "string") continue;
    const text = w.text.replace(/\s+/g, " ").trim();
    if (!text) continue;

    const start = Number.isFinite(w.start) ? Math.max(0, w.start) : 0;
    const end = Number.isFinite(w.end) ? Math.max(start + 0.06, w.end) : start + 0.25;

    if (w.join && out.length > 0) {
      const prev = out[out.length - 1];
      prev.text += text;
      prev.end = Math.max(prev.end, end);
    } else {
      out.push({ text, start, end });
    }
  }

  // Ensure monotonic non-overlapping starts
  for (let i = 1; i < out.length; i++) {
    if (out[i].start < out[i - 1].start) {
      out[i].start = out[i - 1].end;
    }
    if (out[i].end <= out[i].start) {
      out[i].end = out[i].start + 0.08;
    }
  }
  return out;
}

/**
 * Group a flat list of timed words into subtitle cues using Premiere Pro-style caption rules:
 *   - lines: 1 (Single Line) or 2 (Double Line)
 *   - maxWordsPerLine: maximum words per line
 *   - maxCharsPerLine: maximum characters per line
 *   - minDurationSec: minimum cue duration (merges tiny cues when gap is small)
 *   - maxGapSec: natural speech pause split threshold
 *   - maxDurationSec: maximum duration of a single cue
 */
export function groupWordsIntoCues(words, options = {}) {
  const lines = options.lines === 2 ? 2 : 1;
  const maxWordsPerLine = Math.max(1, options.maxWordsPerLine || options.maxWordsPerCue || 3);
  const maxWordsTotal = maxWordsPerLine * lines;
  const maxCharsPerLine = Math.max(8, options.maxCharsPerLine || 28);
  const maxCharsTotal = maxCharsPerLine * lines;
  const minDuration = Math.max(0, options.minDurationSec ?? 0.6);
  const maxGap = options.maxGapSec ?? 0.65;
  const maxDuration = options.maxDurationSec ?? (lines === 2 ? 5.5 : 3.8);

  const clean = normalizeWords(words);
  const cues = [];
  let bucket = [];
  let idx = 1;

  const bucketChars = (arr) => arr.reduce((sum, w, i) => sum + w.text.length + (i > 0 ? 1 : 0), 0);

  const flush = () => {
    if (!bucket.length) return;
    cues.push({
      id: `cue_${idx++}`,
      start: round2(bucket[0].start),
      end: round2(bucket[bucket.length - 1].end),
      text: bucket.map((w) => w.text).join(" "),
      words: bucket.map((w) => ({
        text: w.text,
        start: round2(w.start),
        end: round2(w.end),
      })),
    });
    bucket = [];
  };

  for (let i = 0; i < clean.length; i++) {
    const w = clean[i];
    if (bucket.length > 0) {
      const prev = bucket[bucket.length - 1];
      const gap = w.start - prev.end;
      const dur = w.end - bucket[0].start;
      const curDur = prev.end - bucket[0].start;
      const nextChars = bucketChars(bucket) + 1 + w.text.length;
      const prevEndedSentence = SENTENCE_END_RE.test(prev.text);

      const hitWordLimit = bucket.length >= maxWordsTotal;
      const hitCharLimit = nextChars > maxCharsTotal;
      const hitPauseOrSentence = (gap > maxGap || prevEndedSentence) && curDur >= minDuration * 0.6;
      const hitMaxDur = dur > maxDuration;

      if (hitWordLimit || hitCharLimit || hitPauseOrSentence || hitMaxDur) {
        flush();
      }
    }
    bucket.push(w);
  }
  flush();

  // Enforce minimum duration cleanly without overlapping the next cue
  if (minDuration > 0) {
    for (let i = 0; i < cues.length; i++) {
      const cur = cues[i];
      const next = cues[i + 1];
      if (cur.end - cur.start < minDuration) {
        const targetEnd = cur.start + minDuration;
        const limitEnd = next ? Math.max(cur.end, next.start - 0.04) : targetEnd;
        cur.end = round2(Math.min(targetEnd, limitEnd));
        if (cur.words.length) {
          cur.words[cur.words.length - 1].end = cur.end;
        }
      }
    }
  }

  return cues;
}

/**
 * Re-align word-level timestamps when a user edits a cue's text or start/end time.
 * Uses Bengali grapheme-aware character weight + punctuation pause weighting.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {Array<{text:string, start:number, end:number}>} [prevWords]
 */
export function alignWordsToCue(text, start, end, prevWords = []) {
  const tokens = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const safeStart = Math.max(0, Number(start) || 0);
  const safeEnd = Math.max(safeStart + 0.1, Number(end) || safeStart + 1.0);

  if (!tokens.length) return [];

  // If the word count didn't change and prevWords fit inside [safeStart, safeEnd], preserve relative timings
  if (prevWords && prevWords.length === tokens.length) {
    const oldStart = prevWords[0].start;
    const oldEnd = prevWords[prevWords.length - 1].end;
    const oldSpan = Math.max(0.05, oldEnd - oldStart);
    const newSpan = safeEnd - safeStart;
    return tokens.map((tok, i) => {
      const relS = (prevWords[i].start - oldStart) / oldSpan;
      const relE = (prevWords[i].end - oldStart) / oldSpan;
      return {
        text: tok,
        start: round2(safeStart + relS * newSpan),
        end: round2(Math.max(safeStart + relS * newSpan + 0.04, safeStart + relE * newSpan)),
      };
    });
  }

  // Otherwise distribute duration by weighted character length + punctuation pause
  const weights = tokens.map((tok) => {
    // Count base characters (excluding combining vowel signs slightly discounted so যুক্তবর্ণ feels natural)
    const stripped = tok.replace(/[\u09BC\u09BE-\u09CD\u09D7]/g, "");
    let weight = Math.max(1.2, stripped.length + (tok.length - stripped.length) * 0.35);
    if (SENTENCE_END_RE.test(tok)) weight += 1.4;
    else if (PAUSE_PUNCT_RE.test(tok)) weight += 0.7;
    return weight;
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const totalDur = safeEnd - safeStart;
  let cursor = safeStart;

  return tokens.map((tok, i) => {
    const share = (weights[i] / totalWeight) * totalDur;
    const wStart = cursor;
    const wEnd = i === tokens.length - 1 ? safeEnd : Math.min(safeEnd, cursor + share);
    cursor = wEnd;
    return {
      text: tok,
      start: round2(wStart),
      end: round2(Math.max(wStart + 0.04, wEnd)),
    };
  });
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
