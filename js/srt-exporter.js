/**
 * srt-exporter.js
 * Serializes AND parses .SRT, .VTT, .ASS/.SSA, and .JSON subtitle files (UTF-8 Bengali).
 */
import { alignWordsToCue } from "./timestamp-aligner.js";

function pad2(n) {
  return String(Math.floor(n)).padStart(2, "0");
}

function pad3(n) {
  return String(Math.floor(n)).padStart(3, "0");
}

function formatTime(sec, sep = ",") {
  const s = Math.max(0, Number(sec) || 0);
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000) % 1000;
  return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}${sep}${pad3(ms)}`;
}

export function cuesToSRT(cues) {
  return cues
    .map((cue, idx) => {
      const start = formatTime(cue.start, ",");
      const end = formatTime(cue.end, ",");
      return `${idx + 1}\r\n${start} --> ${end}\r\n${cue.text.trim()}\r\n`;
    })
    .join("\r\n");
}

export function cuesToVTT(cues) {
  const body = cues
    .map((cue) => {
      const start = formatTime(cue.start, ".");
      const end = formatTime(cue.end, ".");
      return `${start} --> ${end}\n${cue.text.trim()}\n`;
    })
    .join("\n");
  return `WEBVTT\n\n${body}`;
}

export function triggerTextDownload(content, filename, mime = "text/plain;charset=utf-8") {
  // Include UTF-8 BOM so Windows Premiere Pro / CapCut / Notepad never garble Bengali
  const blob = new Blob(["\uFEFF" + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ---- Subtitle Importers (.SRT / .VTT / .ASS / .SSA / .JSON) ----

function parseTimestamp(raw) {
  const s = String(raw || "").trim().replace(",", ".");
  const parts = s.split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return NaN;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return NaN;
}

function cleanCueText(raw) {
  return String(raw || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\\N|\\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSRT(text) {
  const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const blocks = src.split(/\n{2,}/);
  const cues = [];
  let idx = 1;

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx < 0) continue;

    const [startRaw, endRawFull] = lines[timeLineIdx].split("-->");
    const endRaw = (endRawFull || "").trim().split(/\s+/)[0];
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;

    const content = cleanCueText(lines.slice(timeLineIdx + 1).join(" "));
    if (!content) continue;

    const safeEnd = Math.max(start + 0.12, end);
    cues.push({
      id: `imp_${idx++}`,
      start: Math.round(start * 100) / 100,
      end: Math.round(safeEnd * 100) / 100,
      text: content,
      words: alignWordsToCue(content, start, safeEnd),
    });
  }
  return cues;
}

export function parseVTT(text) {
  const cleaned = String(text || "")
    .replace(/^\uFEFF/, "")
    .replace(/^WEBVTT[^\n]*\n*/i, "");
  return parseSRT(cleaned);
}

export function parseASS(text) {
  const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const cues = [];
  let idx = 1;
  for (const line of src.split("\n")) {
    if (!line.startsWith("Dialogue:")) continue;
    const body = line.slice("Dialogue:".length).trim();
    const parts = body.split(",");
    if (parts.length < 10) continue;
    const start = parseTimestamp(parts[1]);
    const end = parseTimestamp(parts[2]);
    const content = cleanCueText(parts.slice(9).join(","));
    if (!Number.isFinite(start) || !Number.isFinite(end) || !content) continue;
    const safeEnd = Math.max(start + 0.12, end);
    cues.push({
      id: `imp_${idx++}`,
      start: Math.round(start * 100) / 100,
      end: Math.round(safeEnd * 100) / 100,
      text: content,
      words: alignWordsToCue(content, start, safeEnd),
    });
  }
  return cues;
}

/**
 * Auto-detect and parse .SRT, .VTT, .ASS/.SSA, or .JSON subtitle/project files.
 * Returns { cues, style? }.
 */
export function parseSubtitleFile(filename, text) {
  const ext = (String(filename || "").split(".").pop() || "").toLowerCase();
  if (ext === "json") {
    const data = JSON.parse(String(text || "").replace(/^\uFEFF/, ""));
    const rawCues = Array.isArray(data) ? data : Array.isArray(data.cues) ? data.cues : [];
    const cues = rawCues
      .filter((c) => c && typeof c.text === "string" && c.text.trim())
      .map((c, i) => {
        const start = Math.max(0, Number(c.start) || 0);
        const end = Math.max(start + 0.12, Number(c.end) || start + 1.2);
        const words =
          Array.isArray(c.words) && c.words.length
            ? c.words
            : alignWordsToCue(c.text, start, end);
        return {
          id: c.id || `imp_${i + 1}`,
          start: Math.round(start * 100) / 100,
          end: Math.round(end * 100) / 100,
          text: c.text.trim(),
          words,
        };
      });
    return { cues, style: data && typeof data.style === "object" ? data.style : null };
  }
  if (ext === "vtt" || /^\uFEFF?\s*WEBVTT/i.test(text)) {
    return { cues: parseVTT(text), style: null };
  }
  if (ext === "ass" || ext === "ssa" || /\nDialogue:/i.test(text)) {
    return { cues: parseASS(text), style: null };
  }
  return { cues: parseSRT(text), style: null };
}
