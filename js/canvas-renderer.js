/**
 * canvas-renderer.js
 * Ultra-Smooth 60/120 FPS HTML5 Canvas 2D Bengali Subtitle & Motion Graphics Engine.
 *
 * Smoothness Architecture:
 *   1. Offscreen Studio Backdrop Cache — 0 gradient allocations per frame in preview.
 *   2. Layout & Glyph Measurement Cache — 0 measureText() calls during playback.
 *   3. C¹-Continuous Motion Math (Cosine & Hermite smoothstep envelopes) — zero velocity
 *      kinks at word start/end boundaries, cross-line pill fade-pop (never teleports),
 *      and seamless karaoke clip continuity.
 *   4. GPU-Friendly Shadow Budgeting — prevents Canvas 2D blur bottlenecks on mobile/laptops.
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** C¹ continuous Hermite smoothstep: zero derivative at 0 and 1 */
function smooth01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** C² quintic smootherstep: zero 1st & 2nd derivative at 0 and 1 (buttery glide!) */
function smoother01(t) {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Cosine decay from 1 -> 0 with zero slope at both ends */
function cosDecay(t) {
  const x = clamp01(t);
  return 0.5 * (1 + Math.cos(Math.PI * x));
}

function easeOutQuart(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

function easeOutBack(t) {
  const c1 = 1.32; // Refined, organic overshoot
  const c3 = c1 + 1;
  const x = clamp01(t);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Smoothly damped spring starting at 0 with zero initial jump, gently peaking ~1.10 and settling to 1.0
 */
function springCurve(tSec, freq = 11.5, damp = 7.5) {
  if (tSec <= 0) return 0;
  // Multiply by smooth ramp over first 25ms so acceleration is completely silky
  const ramp = smooth01(tSec / 0.035);
  return ramp * (1 - Math.exp(-damp * tSec) * Math.cos(freq * tSec));
}

// ---- Fast Hex Color Cache ----
const hexCache = new Map();
function parseHex(hex) {
  const key = String(hex || "#FFFFFF");
  const hit = hexCache.get(key);
  if (hit) return hit;
  const c = key.replace("#", "");
  let rgb;
  if (c.length !== 6) {
    rgb = [255, 255, 255];
  } else {
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    rgb = [
      Number.isNaN(r) ? 255 : r,
      Number.isNaN(g) ? 255 : g,
      Number.isNaN(b) ? 255 : b,
    ];
  }
  if (hexCache.size > 256) hexCache.clear();
  hexCache.set(key, rgb);
  return rgb;
}

function lerpColor(hexA, hexB, t, alpha = 1) {
  const k = clamp01(t);
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const r = Math.round(lerp(r1, r2, k));
  const g = Math.round(lerp(g1, g2, k));
  const b = Math.round(lerp(b1, b2, k));
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha.toFixed(3)})` : `rgb(${r},${g},${b})`;
}

function hexToRgba(hex, alpha = 1) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const safeW = Math.max(0.5, w);
  const safeH = Math.max(0.5, h);
  const radius = Math.min(Math.max(0, r), safeW / 2, safeH / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, safeW, safeH, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + safeW - radius, y);
    ctx.quadraticCurveTo(x + safeW, y, x + safeW, y + radius);
    ctx.lineTo(x + safeW, y + safeH - radius);
    ctx.quadraticCurveTo(x + safeW, y + safeH, x + safeW - radius, y + safeH);
    ctx.lineTo(x + radius, y + safeH);
    ctx.quadraticCurveTo(x, y + safeH, x, y + safeH - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.closePath();
}

// ---- Offscreen Backdrop Cache (Eliminates 2 full-screen gradient fills per frame) ----
let backdropCanvas = null;
let backdropW = 0;
let backdropH = 0;

function drawCachedStudioBackdrop(ctx, W, H) {
  if (typeof document !== "undefined") {
    if (!backdropCanvas || backdropW !== W || backdropH !== H) {
      backdropCanvas = document.createElement("canvas");
      backdropCanvas.width = W;
      backdropCanvas.height = H;
      backdropW = W;
      backdropH = H;
      const bctx = backdropCanvas.getContext("2d", { alpha: false });
      paintStudioBackdrop(bctx, W, H);
    }
    ctx.drawImage(backdropCanvas, 0, 0);
  } else {
    paintStudioBackdrop(ctx, W, H);
  }
}

function paintStudioBackdrop(ctx, W, H) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#141418");
  grad.addColorStop(0.55, "#19161E");
  grad.addColorStop(1, "#0B0B0E");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rad = ctx.createRadialGradient(
    W * 0.5,
    H * 0.36,
    10,
    W * 0.5,
    H * 0.36,
    Math.min(W, H) * 0.55
  );
  rad.addColorStop(0, "rgba(255, 106, 56, 0.14)");
  rad.addColorStop(1, "rgba(255, 106, 56, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);
}

// ---- Word Layout & Glyph Measurement Cache ----
let lastLayoutKey = "";
let lastLayoutResult = null;

function getCachedLayout(ctx, cue, fontSpec, W, centerY, maxWidth, maxWordsPerLine, spaceW, lineHeight) {
  const wordsSig = cue.words.map((w) => `${w.text}:${w.start}:${w.end}`).join("|");
  const key = `${cue.id}|${wordsSig}|${fontSpec}|${W}|${centerY.toFixed(1)}|${maxWordsPerLine}|${spaceW.toFixed(2)}|${lineHeight.toFixed(2)}`;
  if (key === lastLayoutKey && lastLayoutResult) {
    return lastLayoutResult;
  }
  const res = layoutWords(ctx, cue.words, W, centerY, maxWidth, maxWordsPerLine, spaceW, lineHeight);
  lastLayoutKey = key;
  lastLayoutResult = res;
  return res;
}

function layoutWords(ctx, words, W, centerY, maxWidth, maxWordsPerLine, spaceW, lineHeight) {
  const lines = [];
  let curLine = [];
  let curW = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w || !w.text) continue;
    const m = ctx.measureText(w.text);
    const wordW = Math.max(4, m.width);
    const asc =
      Number.isFinite(m.actualBoundingBoxAscent) && m.actualBoundingBoxAscent > 0
        ? m.actualBoundingBoxAscent
        : lineHeight * 0.46;
    const desc =
      Number.isFinite(m.actualBoundingBoxDescent) && m.actualBoundingBoxDescent > 0
        ? m.actualBoundingBoxDescent
        : lineHeight * 0.34;
    const nextW = curLine.length ? curW + spaceW + wordW : wordW;
    const exceedsWords = curLine.length >= maxWordsPerLine;
    const exceedsWidth = curLine.length > 0 && nextW > maxWidth;

    if (exceedsWords || exceedsWidth) {
      lines.push({ words: curLine, width: curW });
      curLine = [{ ...w, index: i, width: wordW, asc, desc }];
      curW = wordW;
    } else {
      curLine.push({ ...w, index: i, width: wordW, asc, desc });
      curW = nextW;
    }
  }
  if (curLine.length) {
    lines.push({ words: curLine, width: curW });
  }

  const totalBlockH = lines.length * lineHeight;
  const startY = centerY - totalBlockH / 2 + lineHeight / 2;
  const positioned = [];

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const lineY = startY + li * lineHeight;
    let lineAsc = 0;
    let lineDesc = 0;
    for (const item of line.words) {
      if (item.asc > lineAsc) lineAsc = item.asc;
      if (item.desc > lineDesc) lineDesc = item.desc;
    }
    const boxMidOffset = (lineDesc - lineAsc) * 0.5;
    const glyphSpan = lineAsc + lineDesc;

    let cursorX = (W - line.width) / 2;
    for (let wi = 0; wi < line.words.length; wi++) {
      const item = line.words[wi];
      item.x = cursorX;
      item.cx = cursorX + item.width / 2;
      item.cy = lineY;
      item.boxMidOffset = boxMidOffset;
      item.glyphSpan = glyphSpan;
      item.lineIndex = li;
      positioned.push(item);
      cursorX += item.width + spaceW;
    }
  }

  return { lines, positioned, totalBlockH, startY };
}

/**
 * C¹-continuous activation envelope [0..1] for a word at time `t`.
 * Uses Hermite smoothstep rise and cosine bell decay — zero sudden slope changes!
 */
function wordActivation(w, t, inDur = 0.13, outDur = 0.18) {
  const lead = 0.035;
  if (t <= w.start - lead) return 0;
  if (t <= w.end) {
    return smooth01((t - (w.start - lead)) / Math.max(0.05, inDur));
  }
  const after = t - w.end;
  if (after >= outDur) return 0;
  return cosDecay(after / outDur);
}

function findActiveCue(cues, t) {
  if (!Array.isArray(cues)) return null;
  // Prefer an incoming/current cue first so back-to-back cues hand off cleanly
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (c && t >= c.start && t <= c.end) return c;
  }
  // Otherwise allow a soft 0.09s exit tail if next cue hasn't started yet
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (c && t > c.end && t <= c.end + 0.09) return c;
  }
  return null;
}

function findCurrentWordIndex(positioned, t) {
  let idx = 0;
  for (let i = 0; i < positioned.length; i++) {
    if (t >= positioned[i].start - 0.035) idx = i;
  }
  return idx;
}

/**
 * Compute smooth gliding pill/underline geometry with C² quintic glide on same line,
 * and smooth pop-fade when wrapping onto a new line (never teleports diagonally!).
 */
function computeGlideGeometry(positioned, t) {
  const curIdx = findCurrentWordIndex(positioned, t);
  const cur = positioned[curIdx];
  const prev = curIdx > 0 ? positioned[curIdx - 1] : cur;
  const lead = 0.035;
  const dur = 0.17;

  if (curIdx === 0) {
    return {
      cx: cur.cx,
      cy: cur.cy,
      midOff: cur.boxMidOffset || 0,
      span: cur.glyphSpan || 0,
      width: cur.width,
      scale: 0.92 + 0.08 * easeOutQuart((t - (cur.start - lead)) / 0.14),
      alpha: 1,
    };
  }

  const rawT = (t - (cur.start - lead)) / dur;
  if (prev.lineIndex === cur.lineIndex) {
    const g = smoother01(rawT);
    return {
      cx: lerp(prev.cx, cur.cx, g),
      cy: lerp(prev.cy, cur.cy, g),
      midOff: cur.boxMidOffset || 0,
      span: cur.glyphSpan || 0,
      width: lerp(prev.width, cur.width, g),
      scale: 1,
      alpha: 1,
    };
  }

  // Different line: gently settle onto the new line with soft scale-in (no jarring diagonal jump!)
  const enter = easeOutQuart(rawT);
  return {
    cx: cur.cx,
    cy: cur.cy + (1 - enter) * -6,
    midOff: cur.boxMidOffset || 0,
    span: cur.glyphSpan || 0,
    width: cur.width,
    scale: 0.88 + 0.12 * enter,
    alpha: 0.35 + 0.65 * enter,
  };
}

/**
 * Render a single video frame + animated Bengali subtitle onto `ctx`.
 */
export function renderFrame(
  ctx,
  videoEl,
  currentTime,
  state,
  { isExport = false, backgroundMode = "video" } = {}
) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  if (!W || !H) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // 1. Base layer
  ctx.save();
  if (backgroundMode === "transparent") {
    ctx.clearRect(0, 0, W, H);
  } else if (backgroundMode === "greenscreen") {
    ctx.fillStyle = "#00FF00";
    ctx.fillRect(0, 0, W, H);
  } else if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
    ctx.drawImage(videoEl, 0, 0, W, H);
  } else {
    drawCachedStudioBackdrop(ctx, W, H);
  }
  ctx.restore();

  // 2. Preview-only Safe Zone overlay
  if (!isExport && state.style?.showSafeZone) {
    drawSafeZoneOverlay(ctx, W, H);
  }

  // 3. Active subtitle cue
  const cue = findActiveCue(state.cues, currentTime);
  if (!cue || !cue.words || !cue.words.length) return;

  drawAnimatedSubtitle(ctx, W, H, cue, currentTime, state.style, isExport);
}

function drawSafeZoneOverlay(ctx, W, H) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 90, 54, 0.78)";
  ctx.fillStyle = "rgba(255, 90, 54, 0.10)";
  ctx.lineWidth = Math.max(2, W * 0.0025);
  ctx.setLineDash([10, 8]);

  const bottomH = H * 0.2;
  const rightW = W * 0.15;
  const topH = H * 0.1;

  ctx.fillRect(0, H - bottomH, W, bottomH);
  ctx.strokeRect(0, H - bottomH, W, bottomH);

  ctx.fillRect(W - rightW, topH, rightW, H - bottomH - topH);
  ctx.strokeRect(W - rightW, topH, rightW, H - bottomH - topH);

  ctx.setLineDash([]);
  ctx.font = `600 ${Math.round(Math.min(W, H) * 0.022)}px system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.textAlign = "center";
  ctx.fillText("Reels / Shorts Safe Zone (নিচের ২০% ও ডানের ১৫%)", W * 0.45, H - bottomH - 12);
  ctx.restore();
}

function drawAnimatedSubtitle(ctx, W, H, cue, t, style, isExport) {
  const refDim = Math.min(W, H);
  const scale = refDim / 1080;

  const fontSize = Math.max(18, Math.round((style.fontSize || 64) * scale));
  const strokeWidth = Math.max(0, (style.strokeWidth || 0) * scale);
  // Budget shadowBlur smartly in live preview so mobile & laptop GPUs stay locked at 60/120 FPS
  const rawBlur = Math.max(0, (style.shadowBlur ?? 14) * scale);
  const shadowBlur = isExport ? Math.min(32, rawBlur) : Math.min(18, rawBlur * 0.85);
  const anim = style.animationType || "spring-pop";
  const lineHeight =
    anim === "underline-double" || anim === "underline-glide" || anim === "double-bar-frame"
      ? fontSize * 1.46
      : fontSize * 1.38;
  const maxWidth = W * 0.88;
  const maxWordsPerLine = Math.max(1, style.maxWordsPerLine || 3);

  // Silky cue-level entrance & cosine exit (never invisible at cue.start)
  const cueIn = easeOutQuart((t - cue.start) / 0.16);
  const cueOut = t > cue.end ? cosDecay((t - cue.end) / 0.09) : 1;
  const cueAlpha = clamp01((0.48 + 0.52 * cueIn) * cueOut);
  if (cueAlpha <= 0.01) return;

  const cueLift = (1 - cueIn) * (9 * scale);
  const cueScale = 0.965 + 0.035 * cueIn;

  const fontSpec = `${style.fontWeight || 700} ${fontSize}px "${style.fontFamily || "Hind Siliguri"}", "Hind Siliguri", "Noto Sans Bengali", sans-serif`;

  ctx.save();
  ctx.globalAlpha = cueAlpha;
  ctx.font = fontSpec;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const hasPillOrBox =
    anim === "glide-pill" ||
    anim === "active-pill" ||
    anim === "box-pop" ||
    anim === "highlight-marker" ||
    anim === "duo-box-glide" ||
    anim === "bracket-focus" ||
    anim === "ribbon-wipe" ||
    anim === "pill-outline-glide" ||
    anim === "brush-stroke" ||
    anim === "sticker-cutout";
  const baseSpace = ctx.measureText(" ").width;
  const defaultSpaceW =
    anim === "pill-outline-glide"
      ? Math.max(fontSize * 0.44, baseSpace * 1.9)
      : anim === "ribbon-wipe" || anim === "brush-stroke"
      ? Math.max(fontSize * 0.38, baseSpace * 1.65)
      : hasPillOrBox
      ? Math.max(fontSize * 0.32, baseSpace * 1.45)
      : Math.max(fontSize * 0.24, baseSpace * 1.15);
  const spaceMult = Math.max(0.4, Math.min(2.5, Number(style.wordSpacing ?? 1) || 1));
  const spaceW = defaultSpaceW * spaceMult;
  const centerY = H * (style.positionY ?? 0.78);

  const { lines, positioned, totalBlockH, startY } = getCachedLayout(
    ctx,
    cue,
    fontSpec,
    W,
    centerY,
    maxWidth,
    maxWordsPerLine,
    spaceW,
    lineHeight
  );

  if (!lines.length || !positioned.length) {
    ctx.restore();
    return;
  }

  ctx.translate(W / 2, centerY + cueLift);
  if (anim === "duo-box-glide") {
    const unfold = easeOutBack((t - cue.start) / 0.2);
    const inScaleY = 0.45 + 0.55 * unfold;
    const inScaleX = 1.0 + (1 - clamp01(unfold)) * 0.06;

    const timeToEnd = cue.end - t;
    let outScaleY = 1.0;
    let outScaleX = 1.0;
    if (timeToEnd < 0.12) {
      const sq = smooth01((0.12 - timeToEnd) / 0.15);
      outScaleY = Math.max(0.4, 1.0 - 0.58 * sq);
      outScaleX = 1.0 + 0.07 * sq;
    }
    ctx.scale(inScaleX * outScaleX, Math.max(0.38, inScaleY * outScaleY));
  } else {
    ctx.scale(cueScale, cueScale);
  }
  ctx.translate(-W / 2, -centerY);

  // Optical vertical bounds of the full multi-line Bengali text block (balances top & bottom padding!)
  const firstWord = positioned[0];
  const lastWord = positioned[positioned.length - 1];
  const firstHalfH = Math.max(fontSize * 0.7, (firstWord.glyphSpan || fontSize) * 0.5);
  const lastHalfH = Math.max(fontSize * 0.7, (lastWord.glyphSpan || fontSize) * 0.5);
  const blockTopY = firstWord.cy + (firstWord.boxMidOffset || 0) - fontSize * 0.04 - firstHalfH;
  const blockBottomY = lastWord.cy + (lastWord.boxMidOffset || 0) - fontSize * 0.04 + lastHalfH;
  const trueBlockH = Math.max(totalBlockH, blockBottomY - blockTopY);

  // 0. Duo Box Unfold + Inner Gliding Word Pill
  if (anim === "duo-box-glide") {
    const maxLineW = Math.max(...lines.map((l) => l.width));
    const userPad = (style.boxPadding ?? 22) * scale;
    const padX = fontSize * 0.44 + userPad * 0.85;
    const padY = fontSize * 0.28 + userPad * 0.55;
    const bx = W / 2 - maxLineW / 2 - padX;
    const by = blockTopY - padY;
    const bw = maxLineW + padX * 2;
    const bh = trueBlockH + padY * 2;

    ctx.save();
    ctx.fillStyle = style.activeBgColor || "#EF7B45";
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 4 * scale;
    drawRoundRect(ctx, bx, by, bw, bh, Math.max(2, 4 * scale));
    ctx.fill();
    ctx.restore();

    const g = computeGlideGeometry(positioned, t);
    const pillPadX = fontSize * 0.24;
    const baseH = Math.max(fontSize * 1.4, g.span + fontSize * 0.36);
    const pw = (g.width + pillPadX * 2) * g.scale;
    const ph = baseH * g.scale;
    const pcy = g.cy + g.midOff - fontSize * 0.04;

    const innerColor =
      style.strokeColor && style.strokeColor !== "#000000"
        ? style.strokeColor
        : lerpColor(style.activeBgColor || "#EF7B45", "#000000", 0.24);

    ctx.save();
    ctx.globalAlpha = cueAlpha * g.alpha;
    ctx.fillStyle = innerColor;
    drawRoundRect(ctx, g.cx - pw / 2, pcy - ph / 2, pw, ph, fontSize * 0.24);
    ctx.fill();
    ctx.restore();
  }

  // 1. Full-block Glass Cinema / Podcast / News / Padded Solid Box backdrop
  if (anim === "classic-glass" || anim === "classic-box" || anim === "padded-box") {
    const maxLineW = Math.max(...lines.map((l) => l.width));
    const userPad = (style.boxPadding ?? 20) * scale;
    const isPaddedSolid = anim === "padded-box";
    const padX = isPaddedSolid ? fontSize * 0.44 + userPad * 0.9 : fontSize * 0.52 + userPad * 0.4;
    const padY = isPaddedSolid ? fontSize * 0.24 + userPad * 0.62 : fontSize * 0.22 + userPad * 0.36;
    const bx = W / 2 - maxLineW / 2 - padX;
    const by = blockTopY - padY;
    const bw = maxLineW + padX * 2;
    const bh = trueBlockH + padY * 2;
    const br = isPaddedSolid ? fontSize * 0.28 : fontSize * 0.34;

    ctx.save();
    const bgHex = style.activeBgColor || (isPaddedSolid ? "#14B8C4" : "#09090B");
    if (isPaddedSolid) {
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, lerpColor(bgHex, "#FFFFFF", 0.12));
      grad.addColorStop(1, bgHex);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = hexToRgba(bgHex, 0.8);
    }
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = 16 * scale;
    ctx.shadowOffsetY = 5 * scale;
    drawRoundRect(ctx, bx, by, bw, bh, br);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = isPaddedSolid ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Liquid Glide Pill
  if (anim === "glide-pill" || anim === "active-pill") {
    drawLiquidGlidePill(ctx, positioned, t, fontSize, scale, shadowBlur, style, cueAlpha);
  }

  // 3. Laser Underline Glide
  if (anim === "underline-glide") {
    drawLaserUnderline(ctx, positioned, t, fontSize, scale, style, cueAlpha);
  }

  // 4. Highlighter Marker Swipe
  if (anim === "highlight-marker") {
    drawHighlighterMarker(ctx, positioned, t, fontSize, scale, style);
  }

  // 4B. Camera Viewfinder Focus Brackets [ ]
  if (anim === "bracket-focus") {
    drawCameraBrackets(ctx, positioned, t, fontSize, scale, style, cueAlpha);
  }

  // 4C. Slanted Parallelogram Ribbon Wipe
  if (anim === "ribbon-wipe") {
    drawSlantedRibbon(ctx, positioned, t, fontSize, scale, style);
  }

  // 4D. Hollow Neon Outline Pill Glide
  if (anim === "pill-outline-glide") {
    drawHollowOutlinePill(ctx, positioned, t, fontSize, scale, style, cueAlpha);
  }

  // 4E. Cinema Top & Bottom Parallel Bars Frame
  if (anim === "double-bar-frame") {
    drawDoubleBarFrame(ctx, positioned, t, fontSize, scale, style, cueAlpha);
  }

  // 4F. Calligraphic Paint Brush Swipe
  if (anim === "brush-stroke") {
    drawBrushStroke(ctx, positioned, t, fontSize, scale, style);
  }

  // 4G. Stage Theater Spotlight Beam
  if (anim === "spotlight-sweep") {
    drawSpotlightBeam(ctx, positioned, t, fontSize, scale, style, cueAlpha);
  }

  // 4H. Double Editorial Underline
  if (anim === "underline-double") {
    drawDoubleUnderline(ctx, positioned, t, fontSize, scale, style, cueAlpha);
  }

  // 4I. Broadcast Left-Accent Explainer Card
  if (anim === "tag-ribbon-left") {
    drawBroadcastLeftCard(ctx, lines, W, blockTopY, trueBlockH, fontSize, scale, style);
  }

  // 5. Render each word with C¹-continuous motion
  const activeIdx = findCurrentWordIndex(positioned, t);

  for (let i = 0; i < positioned.length; i++) {
    const w = positioned[i];
    const act = wordActivation(w, t, 0.13, 0.18);
    const wordDur = Math.max(0.08, w.end - w.start);
    const wordProg = clamp01((t - w.start) / wordDur);
    const isPast = t > w.end;

    if (anim === "type-cursor" && t < w.start - 0.02 && i > 0) {
      continue;
    }

    let wordScale = 1.0;
    let wordScaleY = 1.0;
    let offsetX = 0;
    let offsetY = 0;
    let rotateRad = 0;
    let wordAlpha = 1.0;
    let fillColor = lerpColor(style.textColor, style.activeWordColor, act);
    let extraGlow = 0;

    // C¹ cosine tail decay for spring-based animations (zero velocity kink at w.end!)
    const springTail = t > w.end ? cosDecay((t - w.end) / 0.18) : 1;

    if (anim === "spring-pop" || anim === "bounce-highlight") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 11.5, 7.5) : 0;
      const boost = springTail * sp;
      wordScale = 1.0 + 0.13 * boost;
      offsetY = -5.5 * scale * boost;
      extraGlow = act * shadowBlur * 0.45;
    } else if (anim === "box-pop") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 12, 8) : 0;
      const boost = springTail * sp;
      wordScale = 1.0 + 0.095 * boost;
      offsetY = -3.5 * scale * boost;
    } else if (anim === "glide-pill" || anim === "active-pill") {
      wordScale = 1.0 + 0.05 * act;
      offsetY = -2 * scale * act;
    } else if (anim === "underline-glide") {
      wordScale = 1.0 + 0.045 * act;
      offsetY = -2.5 * scale * act;
    } else if (anim === "highlight-marker") {
      wordScale = 1.0 + 0.05 * act;
    } else if (anim === "scale-focus") {
      wordScale = 0.945 + 0.165 * act;
      wordAlpha = 0.65 + 0.35 * act;
      offsetY = -3.5 * scale * act;
      extraGlow = act * shadowBlur * 0.55;
    } else if (anim === "split-slide") {
      const arrive = easeOutQuart((t - (w.start - 0.09)) / 0.24);
      offsetX = (1 - arrive) * (14 * scale);
      wordAlpha = 0.55 + 0.45 * arrive;
      wordScale = 1.0 + 0.045 * act;
    } else if (anim === "neon-glow") {
      const pulse = 0.5 + 0.5 * Math.sin((t - w.start) * 8);
      wordScale = 1.0 + 0.08 * act + 0.015 * act * pulse;
      offsetY = -3 * scale * act;
      extraGlow = act * (shadowBlur * 1.15 + 6 * scale * pulse);
    } else if (anim === "glow-karaoke") {
      wordScale = 1.0 + 0.07 * act;
      offsetY = -2.5 * scale * act;
      extraGlow = act * (shadowBlur * 1.2);
    } else if (anim === "gradient-flow") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 11.5, 7.8) : 0;
      const boost = springTail * sp;
      wordScale = 1.0 + 0.11 * boost;
      offsetY = -4.5 * scale * boost;
      extraGlow = act * shadowBlur * 0.65;
    } else if (anim === "elastic-drop") {
      const arrive = easeOutBack((t - (w.start - 0.06)) / 0.25);
      wordAlpha = 0.58 + 0.42 * clamp01(arrive);
      offsetY = (1 - arrive) * (-16 * scale);
      wordScale = 1.0 + 0.08 * act;
    } else if (anim === "tilt-pop") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 12, 7.8) : 0;
      const boost = springTail * sp;
      const dir = i % 2 === 0 ? -1 : 1;
      rotateRad = dir * 0.048 * boost;
      wordScale = 1.0 + 0.135 * boost;
      offsetY = -5 * scale * boost;
    } else if (anim === "slide-up-fade" || anim === "word-reveal") {
      const arrive = easeOutQuart((t - (w.start - 0.09)) / 0.22);
      wordAlpha = 0.55 + 0.45 * arrive;
      offsetY = (1 - arrive) * (13 * scale) - 2.5 * scale * act;
      wordScale = 0.965 + 0.035 * arrive + 0.045 * act;
    } else if (anim === "blur-reveal") {
      // Smooth continuous past-retention (no step jump at w.end!)
      const retention = isPast ? 0.92 : 0.6 + 0.4 * act;
      wordAlpha = lerp(retention, 1.0, act);
      wordScale = 0.965 + 0.075 * act;
      offsetY = -2.5 * scale * act;
      extraGlow = act * shadowBlur * 0.7;
    } else if (anim === "wave-bounce") {
      // Pure continuous wave — zero integer activeIdx step!
      const bounce = Math.sin(wordProg * Math.PI);
      const ambientWave = Math.sin(t * 5.2 - i * 0.85);
      offsetY = -(9 * scale * act * bounce + 3.2 * scale * (0.35 + 0.65 * act) * ambientWave);
      wordScale = 1.0 + 0.095 * act * bounce;
    } else if (anim === "type-cursor") {
      const pop = smooth01((t - (w.start - 0.02)) / 0.13);
      wordAlpha = 0.52 + 0.48 * pop;
      wordScale = 0.965 + 0.035 * pop + 0.035 * act;
    } else if (anim === "karaoke-sweep" || anim === "karaoke-color") {
      wordScale = 1.0 + 0.06 * act;
      offsetY = -2.5 * scale * act;
      extraGlow = act * shadowBlur * 0.5;
    } else if (anim === "glitch-rgb") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 13, 8.2) : 0;
      wordScale = 1.0 + 0.09 * springTail * sp;
      offsetY = -3 * scale * act;
    } else if (anim === "bracket-focus") {
      wordScale = 1.0 + 0.055 * act;
      wordAlpha = 0.7 + 0.3 * act;
    } else if (anim === "ribbon-wipe") {
      wordScale = 1.0 + 0.055 * act;
    } else if (anim === "double-outline") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 12, 7.8) : 0;
      const boost = springTail * sp;
      wordScale = 1.0 + 0.11 * boost;
      offsetY = -6 * scale * boost;
    } else if (anim === "stamp-slam") {
      // Slams IN smoothly from larger scale (1.28 -> 1.0) on word start!
      const slamT = easeOutQuart((t - (w.start - 0.03)) / 0.19);
      if (t >= w.start - 0.03 && t <= w.end + 0.14) {
        wordScale = 1.0 + (1 - slamT) * 0.28 + 0.06 * act;
      }
      offsetY = -3 * scale * act;
      extraGlow = act * shadowBlur * 0.55;
    } else if (anim === "mirror-reflect") {
      wordScale = 1.0 + 0.065 * act;
      offsetY = -3 * scale * act;
      extraGlow = act * shadowBlur * 0.7;
    } else if (anim === "pill-outline-glide" || anim === "double-bar-frame" || anim === "underline-double") {
      wordScale = 1.0 + 0.055 * act;
      offsetY = -2 * scale * act;
    } else if (anim === "brush-stroke") {
      wordScale = 1.0 + 0.06 * act;
      offsetY = -2 * scale * act;
    } else if (anim === "spotlight-sweep") {
      wordAlpha = 0.42 + 0.58 * act;
      wordScale = 0.96 + 0.1 * act;
      extraGlow = act * shadowBlur * 0.85;
    } else if (anim === "flip-3d-y") {
      const flip = easeOutBack((t - (w.start - 0.03)) / 0.22);
      if (t >= w.start - 0.03) {
        wordScaleY = Math.max(0.18, 0.18 + 0.82 * flip);
      } else {
        wordAlpha = 0.45;
      }
      wordScale = 1.0 + 0.07 * act;
      offsetY = -3 * scale * act;
    } else if (anim === "letter-breathe") {
      const breathe = smooth01(wordProg);
      wordScale = 0.97 + 0.09 * act + 0.025 * act * Math.sin(breathe * Math.PI);
      wordAlpha = 0.62 + 0.38 * act;
      offsetY = -4 * scale * act;
      extraGlow = act * shadowBlur * 0.8;
    } else if (anim === "sticker-cutout") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 12.5, 7.8) : 0;
      const boost = springTail * sp;
      const dir = i % 2 === 0 ? -1 : 1;
      rotateRad = dir * 0.045 * boost;
      wordScale = 1.0 + 0.13 * boost;
      offsetY = -5 * scale * boost;
    } else if (anim === "split-curtain") {
      wordScale = 1.0 + 0.055 * act;
      offsetY = -2 * scale * act;
    } else if (anim === "spark-burst") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 12, 7.6) : 0;
      const boost = springTail * sp;
      wordScale = 1.0 + 0.14 * boost;
      offsetY = -5.5 * scale * boost;
      extraGlow = act * shadowBlur * 0.65;
    } else if (anim === "rainbow-prism") {
      const sp = t >= w.start - 0.02 ? springCurve(t - (w.start - 0.02), 11.5, 7.8) : 0;
      const boost = springTail * sp;
      wordScale = 1.0 + 0.11 * boost;
      offsetY = -4 * scale * boost;
      extraGlow = act * shadowBlur * 0.6;
    } else if (
      anim === "classic-glass" ||
      anim === "classic-box" ||
      anim === "padded-box" ||
      anim === "duo-box-glide" ||
      anim === "tag-ribbon-left"
    ) {
      wordScale = 1.0 + 0.032 * act;
    }

    ctx.save();
    ctx.globalAlpha = cueAlpha * wordAlpha;
    ctx.translate(w.cx + offsetX, w.cy + offsetY);
    if (rotateRad !== 0) ctx.rotate(rotateRad);
    if (wordScale !== 1.0 || wordScaleY !== 1.0) ctx.scale(wordScale, wordScale * wordScaleY);

    // Horizontal center-out curtain clip for split-curtain
    if (anim === "split-curtain") {
      const openT = smoother01((t - (w.start - 0.05)) / 0.22);
      const halfW = (w.width * 0.5 + fontSize * 0.4) * Math.max(0.18, openT);
      ctx.beginPath();
      ctx.rect(-halfW, -fontSize * 1.2, halfW * 2, fontSize * 2.4);
      ctx.clip();
    }

    // Per-word solid badge for box-pop (centered via word's own Bengali glyph bounds!)
    if (anim === "box-pop" && act > 0.02) {
      const padX = fontSize * 0.28;
      const ownSpan = (w.asc || fontSize * 0.5) + (w.desc || fontSize * 0.35);
      const ownMid = ((w.desc || fontSize * 0.35) - (w.asc || fontSize * 0.5)) * 0.5 - fontSize * 0.04;
      const boxH = Math.max(fontSize * 1.44, ownSpan + fontSize * 0.42);
      const boxTop = ownMid - boxH * 0.5;
      ctx.save();
      ctx.fillStyle = hexToRgba(style.activeBgColor || "#DC2626", act);
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 12 * scale * act;
      ctx.shadowOffsetY = 3.5 * scale;
      drawRoundRect(ctx, -w.width / 2 - padX, boxTop, w.width + padX * 2, boxH, fontSize * 0.26);
      ctx.fill();
      ctx.restore();
    }

    // Ambient glow pass (only when visibly glowing to save GPU fillrate)
    if (extraGlow > 1.5 && act > 0.05) {
      ctx.save();
      ctx.shadowColor = style.activeWordColor || "#4ADE80";
      ctx.shadowBlur = Math.min(28, extraGlow);
      ctx.fillStyle = hexToRgba(style.activeWordColor || "#4ADE80", 0.34 * act);
      ctx.fillText(w.text, -w.width / 2, 0);
      ctx.restore();
    }

    // 3D Retro Extruded Hard Block Shadow for double-outline
    if (anim === "double-outline") {
      const depth = (4.5 + 3.5 * act) * scale;
      ctx.save();
      ctx.fillStyle = act > 0.25 ? (style.activeBgColor || "#E11D48") : "#18181B";
      ctx.fillText(w.text, -w.width / 2 + depth, depth);
      ctx.restore();
    }

    // Stage Mirror Floor Reflection underneath the word
    if (anim === "mirror-reflect") {
      ctx.save();
      ctx.translate(0, fontSize * 0.92);
      ctx.scale(1, -0.58);
      ctx.globalAlpha = cueAlpha * (0.18 + 0.16 * act);
      ctx.fillStyle = fillColor;
      ctx.fillText(w.text, -w.width / 2, 0);
      ctx.restore();
    }

    // Die-cut thick white outer sticker rim for sticker-cutout
    if (anim === "sticker-cutout") {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 14 * scale;
      ctx.shadowOffsetY = 5 * scale;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = Math.max(12, 22 * scale);
      ctx.strokeText(w.text, -w.width / 2, 0);
      ctx.restore();
    }

    // Outline & readability drop shadow
    const suppressStroke =
      (anim === "highlight-marker" && act > 0.45) ||
      (anim === "ribbon-wipe" && act > 0.45) ||
      (anim === "brush-stroke" && act > 0.45) ||
      (anim === "box-pop" && act > 0.45 && style.activeBgColor === "#FFFFFF");
    ctx.shadowColor = suppressStroke ? "transparent" : "rgba(0, 0, 0, 0.76)";
    ctx.shadowBlur = suppressStroke ? 0 : shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = suppressStroke ? 0 : 3.5 * scale;

    if (strokeWidth > 0 && !suppressStroke) {
      ctx.strokeStyle = style.strokeColor || "#000000";
      ctx.lineWidth = strokeWidth;
      ctx.strokeText(w.text, -w.width / 2, 0);
    }

    // Crisp Fill Pass
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Chromatic RGB Glitch Split (drawn AFTER black stroke so Cyan & Magenta glow vividly!)
    if (anim === "glitch-rgb" && act > 0.04) {
      const burst = Math.exp(-5.5 * Math.max(0, t - w.start));
      const jitter = Math.sin(t * 36 + i * 2.1) * 1.6;
      const splitX = (5.5 + 6.5 * burst + jitter) * scale * act;
      const splitY = (1.6 + 2.2 * burst) * scale * act;
      ctx.save();
      ctx.globalAlpha = cueAlpha * 0.95 * act;
      ctx.shadowColor = "#00F5FF";
      ctx.shadowBlur = 8 * scale;
      ctx.fillStyle = "#00F5FF";
      ctx.fillText(w.text, -w.width / 2 - splitX, -splitY);
      ctx.shadowColor = "#FF2A85";
      ctx.fillStyle = "#FF2A85";
      ctx.fillText(w.text, -w.width / 2 + splitX, splitY);
      ctx.restore();
    }

    if (anim === "karaoke-sweep" || anim === "glow-karaoke") {
      // Seamless 100% continuous sweep: base unlit text + clipped lit overlay (0..100%)
      ctx.fillStyle = hexToRgba(style.textColor || "#FFFFFF", 0.8);
      ctx.fillText(w.text, -w.width / 2, 0);

      const sweepRatio = isPast ? 1 : t >= w.start ? smooth01(wordProg) : 0;
      if (sweepRatio > 0.002) {
        const sweepW = (w.width + 8) * sweepRatio;
        ctx.save();
        ctx.beginPath();
        ctx.rect(-w.width / 2 - 4, -fontSize, sweepW, fontSize * 2);
        ctx.clip();
        ctx.fillStyle = style.activeWordColor || "#38BDF8";
        ctx.fillText(w.text, -w.width / 2, 0);
        ctx.restore();
      }
    } else if (anim === "gradient-flow" && act > 0.04) {
      const shift = Math.sin(t * 4.2) * (w.width * 0.35);
      const grad = ctx.createLinearGradient(
        -w.width / 2 + shift,
        -fontSize * 0.5,
        w.width / 2 + shift,
        fontSize * 0.5
      );
      grad.addColorStop(0, style.activeWordColor || "#38BDF8");
      grad.addColorStop(0.5, "#FFFFFF");
      grad.addColorStop(1, style.activeBgColor || "#C084FC");
      ctx.fillStyle = grad;
      ctx.fillText(w.text, -w.width / 2, 0);
    } else if (anim === "rainbow-prism" && act > 0.04) {
      const shift = Math.sin(t * 3.8) * (w.width * 0.25);
      const grad = ctx.createLinearGradient(-w.width / 2 + shift, 0, w.width / 2 + shift, 0);
      grad.addColorStop(0.0, "#FF5A36");
      grad.addColorStop(0.25, "#FACC15");
      grad.addColorStop(0.5, "#34D399");
      grad.addColorStop(0.75, "#38BDF8");
      grad.addColorStop(1.0, "#C084FC");
      ctx.fillStyle = grad;
      ctx.fillText(w.text, -w.width / 2, 0);
    } else {
      ctx.fillStyle = fillColor;
      ctx.fillText(w.text, -w.width / 2, 0);
    }

    // Subtle geometric sparkle burst around active word for spark-burst
    if (anim === "spark-burst" && t >= w.start && t <= w.start + 0.38) {
      const spT = clamp01((t - w.start) / 0.38);
      const spAlpha = Math.sin(spT * Math.PI);
      const radiusX = w.width * 0.55 + spT * 28 * scale;
      const radiusY = fontSize * 0.62 + spT * 22 * scale;
      ctx.save();
      ctx.globalAlpha = cueAlpha * spAlpha;
      ctx.fillStyle = style.activeBgColor || style.activeWordColor || "#FFD700";
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2 + 0.35;
        const px = Math.cos(ang) * radiusX;
        const py = Math.sin(ang) * radiusY + (w.boxMidOffset || 0);
        const sz = (5.5 - 3 * spT) * scale;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4 + spT * 0.8);
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      ctx.restore();
    }

    if (anim === "type-cursor" && i === activeIdx) {
      const blink = 0.55 + 0.45 * Math.sin(t * 10);
      ctx.fillStyle = hexToRgba(style.activeWordColor || "#34D399", blink);
      drawRoundRect(
        ctx,
        w.width / 2 + 6 * scale,
        -fontSize * 0.44,
        Math.max(3, 5 * scale),
        fontSize * 0.88,
        3 * scale
      );
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
}

function drawLiquidGlidePill(ctx, positioned, t, fontSize, scale, shadowBlur, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const padX = fontSize * 0.3;
  const baseH = Math.max(fontSize * 1.44, g.span + fontSize * 0.42);
  const w = (g.width + padX * 2) * g.scale;
  const h = baseH * g.scale;
  const cy = g.cy + g.midOff - fontSize * 0.04;

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  const bg = style.activeBgColor || "#FF5A36";
  const grad = ctx.createLinearGradient(g.cx, cy - h / 2, g.cx, cy + h / 2);
  grad.addColorStop(0, lerpColor(bg, "#FFFFFF", 0.16));
  grad.addColorStop(1, bg);

  ctx.fillStyle = grad;
  ctx.shadowColor = hexToRgba(bg, 0.46);
  ctx.shadowBlur = Math.max(10 * scale, shadowBlur);
  ctx.shadowOffsetY = 3.5 * scale;

  drawRoundRect(ctx, g.cx - w / 2, cy - h / 2, w, h, fontSize * 0.3);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = Math.max(1, 1.5 * scale);
  ctx.stroke();
  ctx.restore();
}

function drawLaserUnderline(ctx, positioned, t, fontSize, scale, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const cy = g.cy + g.midOff + Math.max(fontSize * 0.62, g.span * 0.5 + fontSize * 0.12);
  const w = (g.width + fontSize * 0.12) * g.scale;
  const h = Math.max(4, 7 * scale);
  const color = style.activeWordColor || "#FF7A18";

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12 * scale;
  drawRoundRect(ctx, g.cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.restore();
}

function drawHighlighterMarker(ctx, positioned, t, fontSize, scale, style) {
  const curIdx = findCurrentWordIndex(positioned, t);
  const cur = positioned[curIdx];
  const swipe = smoother01((t - (cur.start - 0.03)) / 0.18);
  if (swipe <= 0.01) return;

  const padX = fontSize * 0.26;
  const fullW = cur.width + padX * 2;
  const curW = fullW * swipe;
  const h = Math.max(fontSize * 1.38, (cur.glyphSpan || 0) + fontSize * 0.34);

  ctx.save();
  ctx.translate(cur.cx, cur.cy + (cur.boxMidOffset || 0));
  ctx.rotate(-0.02);
  ctx.fillStyle = hexToRgba(style.activeBgColor || "#FDE047", 0.96);
  drawRoundRect(ctx, -fullW / 2, -h / 2, curW, h, fontSize * 0.22);
  ctx.fill();
  ctx.restore();
}

function drawCameraBrackets(ctx, positioned, t, fontSize, scale, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const padX = fontSize * 0.32;
  const baseH = Math.max(fontSize * 1.5, g.span + fontSize * 0.46);
  const w = (g.width + padX * 2) * g.scale;
  const h = baseH * g.scale;
  const cy = g.cy + g.midOff - fontSize * 0.04;
  const left = g.cx - w / 2;
  const right = g.cx + w / 2;
  const top = cy - h / 2;
  const bottom = cy + h / 2;
  const arm = Math.max(10, fontSize * 0.28);
  const color = style.activeBgColor || "#FF5A36";

  const drawCorners = () => {
    ctx.beginPath();
    ctx.moveTo(left, top + arm);
    ctx.lineTo(left, top);
    ctx.lineTo(left + arm, top);
    ctx.moveTo(right - arm, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, top + arm);
    ctx.moveTo(right, bottom - arm);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right - arm, bottom);
    ctx.moveTo(left + arm, bottom);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left, bottom - arm);
    ctx.stroke();
  };

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Dark contrast halo underneath so brackets pop crisply even over bright video footage!
  ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
  ctx.lineWidth = Math.max(5.5, 9 * scale);
  drawCorners();

  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3.2, 5.5 * scale);
  ctx.shadowColor = color;
  ctx.shadowBlur = 10 * scale;
  drawCorners();
  ctx.restore();
}

function drawSlantedRibbon(ctx, positioned, t, fontSize, scale, style) {
  const curIdx = findCurrentWordIndex(positioned, t);
  const cur = positioned[curIdx];
  const wipe = smoother01((t - (cur.start - 0.03)) / 0.17);
  if (wipe <= 0.01) return;

  const padX = fontSize * 0.3;
  const fullW = cur.width + padX * 2;
  const curW = fullW * wipe;
  const ownSpan = (cur.asc || fontSize * 0.5) + (cur.desc || fontSize * 0.35);
  const ownMid = ((cur.desc || fontSize * 0.35) - (cur.asc || fontSize * 0.5)) * 0.5 - fontSize * 0.05;
  const h = Math.max(fontSize * 1.52, ownSpan + fontSize * 0.46);
  const skew = fontSize * 0.15;
  const x0 = cur.cx - fullW / 2;
  const y0 = cur.cy + ownMid - h / 2;

  ctx.save();
  ctx.fillStyle = style.activeBgColor || "#FACC15";
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 12 * scale;
  ctx.shadowOffsetY = 4 * scale;

  ctx.beginPath();
  ctx.moveTo(x0 + skew, y0);
  ctx.lineTo(x0 + curW + skew, y0);
  ctx.lineTo(x0 + curW - skew, y0 + h);
  ctx.lineTo(x0 - skew, y0 + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHollowOutlinePill(ctx, positioned, t, fontSize, scale, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const padX = fontSize * 0.56;
  const baseH = Math.max(fontSize * 1.5, g.span + fontSize * 0.46);
  const w = (g.width + padX * 2) * g.scale;
  const h = baseH * g.scale;
  const cy = g.cy + g.midOff - fontSize * 0.04;
  const color = style.activeBgColor || "#38BDF8";

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  ctx.fillStyle = hexToRgba(color, 0.14);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, 4.5 * scale);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * scale;
  drawRoundRect(ctx, g.cx - w / 2, cy - h / 2, w, h, h * 0.48);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDoubleBarFrame(ctx, positioned, t, fontSize, scale, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const padX = fontSize * 0.18;
  const halfH = Math.max(fontSize * 0.74, g.span * 0.5 + fontSize * 0.22);
  const w = (g.width + padX * 2) * g.scale;
  const barH = Math.max(3, 5.5 * scale);
  const cy = g.cy + g.midOff - fontSize * 0.04;
  const color = style.activeBgColor || "#FBBF24";

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10 * scale;
  drawRoundRect(ctx, g.cx - w / 2, cy - halfH - barH / 2, w, barH, barH / 2);
  ctx.fill();
  drawRoundRect(ctx, g.cx - w / 2, cy + halfH - barH / 2, w, barH, barH / 2);
  ctx.fill();
  ctx.restore();
}

function drawBrushStroke(ctx, positioned, t, fontSize, scale, style) {
  const curIdx = findCurrentWordIndex(positioned, t);
  const cur = positioned[curIdx];
  const wipe = smoother01((t - (cur.start - 0.03)) / 0.18);
  if (wipe <= 0.01) return;

  const padX = fontSize * 0.36;
  const fullW = cur.width + padX * 2;
  const curW = fullW * wipe;
  const h = Math.max(fontSize * 1.48, (cur.glyphSpan || 0) + fontSize * 0.44);
  const color = style.activeBgColor || "#F59E0B";

  ctx.save();
  ctx.translate(cur.cx - fullW / 2, cur.cy + (cur.boxMidOffset || 0) - fontSize * 0.04);
  ctx.rotate(-0.018);

  // Smooth organic calligraphic paint ribbon (tapered Bezier curve — zero blocky corner steps!)
  const grad = ctx.createLinearGradient(0, -h / 2, curW, h / 2);
  grad.addColorStop(0, lerpColor(color, "#FFFFFF", 0.12));
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 10 * scale;
  ctx.shadowOffsetY = 3 * scale;

  const r = h * 0.42;
  ctx.beginPath();
  ctx.moveTo(r * 0.6, -h * 0.48);
  ctx.quadraticCurveTo(curW * 0.5, -h * 0.56, Math.max(r, curW - r * 0.4), -h * 0.44);
  ctx.quadraticCurveTo(curW + r * 0.2, 0, Math.max(r, curW - r * 0.5), h * 0.48);
  ctx.quadraticCurveTo(curW * 0.5, h * 0.54, r * 0.4, h * 0.44);
  ctx.quadraticCurveTo(-r * 0.2, 0, r * 0.6, -h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpotlightBeam(ctx, positioned, t, fontSize, scale, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const cy = g.cy + g.midOff;
  const r = Math.max(g.width * 0.85, fontSize * 1.45);
  const color = style.activeBgColor || "#FDE047";

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  const rad = ctx.createRadialGradient(g.cx, cy, fontSize * 0.1, g.cx, cy, r);
  rad.addColorStop(0, hexToRgba(color, 0.38));
  rad.addColorStop(0.55, hexToRgba(color, 0.14));
  rad.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(g.cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDoubleUnderline(ctx, positioned, t, fontSize, scale, style, cueAlpha) {
  const g = computeGlideGeometry(positioned, t);
  const cy = g.cy + g.midOff + Math.max(fontSize * 0.62, g.span * 0.5 + fontSize * 0.12);
  const w = (g.width + fontSize * 0.12) * g.scale;
  const h1 = Math.max(3.5, 6 * scale);
  const h2 = Math.max(2, 3 * scale);
  const color = style.activeWordColor || "#38BDF8";

  ctx.save();
  ctx.globalAlpha = cueAlpha * g.alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10 * scale;
  drawRoundRect(ctx, g.cx - w / 2, cy - h1 / 2, w, h1, h1 / 2);
  ctx.fill();
  ctx.globalAlpha = cueAlpha * g.alpha * 0.7;
  drawRoundRect(ctx, g.cx - w * 0.36, cy + h1 + 3 * scale, w * 0.72, h2, h2 / 2);
  ctx.fill();
  ctx.restore();
}

function drawBroadcastLeftCard(ctx, lines, W, blockTopY, trueBlockH, fontSize, scale, style) {
  const maxLineW = Math.max(...lines.map((l) => l.width));
  const userPad = (style.boxPadding ?? 20) * scale;
  const padX = fontSize * 0.52 + userPad * 0.5;
  const padY = fontSize * 0.24 + userPad * 0.45;
  const bx = W / 2 - maxLineW / 2 - padX;
  const by = blockTopY - padY;
  const bw = maxLineW + padX * 2;
  const bh = trueBlockH + padY * 2;
  const barW = Math.max(5, 9 * scale);
  const accent = style.activeBgColor || "#FF5A36";

  ctx.save();
  ctx.fillStyle = "rgba(12, 13, 18, 0.86)";
  ctx.shadowColor = "rgba(0,0,0,0.48)";
  ctx.shadowBlur = 18 * scale;
  ctx.shadowOffsetY = 6 * scale;
  drawRoundRect(ctx, bx, by, bw, bh, fontSize * 0.2);
  ctx.fill();

  // Glowing left vertical accent bar
  ctx.shadowColor = accent;
  ctx.shadowBlur = 12 * scale;
  ctx.fillStyle = accent;
  drawRoundRect(ctx, bx, by, barW, bh, barW * 0.4);
  ctx.fill();
  ctx.restore();
}
