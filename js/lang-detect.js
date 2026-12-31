/**
 * lang-detect.js
 * Fast, zero-dependency spoken language classifier (English vs Bengali)
 * that inspects TinyASR English probe output + extracts an active voice slice.
 */

const EN_GRAMMAR_WORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "being", "am",
  "have", "has", "had", "do", "does", "did", "will", "would", "shall", "should",
  "can", "could", "may", "might", "must", "to", "of", "in", "for", "on", "with",
  "at", "by", "from", "about", "into", "through", "during", "before", "after",
  "above", "below", "between", "out", "off", "over", "under", "again", "then",
  "once", "here", "there", "when", "where", "why", "how", "all", "any", "both",
  "each", "few", "more", "most", "other", "some", "such", "no", "nor", "not",
  "only", "own", "same", "so", "than", "too", "very", "just", "because", "as",
  "until", "while", "and", "but", "if", "or", "what", "which", "who", "whom",
  "this", "that", "these", "those", "i", "me", "my", "we", "our", "you", "your",
  "he", "him", "his", "she", "her", "it", "its", "they", "them", "their",
  "don't", "doesn't", "didn't", "can't", "won't", "shouldn't", "wouldn't",
  "couldn't", "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't",
  "i'm", "you're", "we're", "they're", "it's", "that's", "there's", "here's",
  "what's", "who's", "let's", "i've", "you've", "we've", "i'll", "you'll",
  "we'll", "he's", "she's", "didn", "doesn", "don", "won", "isn", "aren",
]);

const EN_CORE_WORDS = new Set([
  "welcome", "back", "today", "going", "show", "make", "create", "use", "using",
  "best", "new", "right", "now", "look", "see", "know", "think", "want", "need",
  "good", "great", "time", "way", "people", "work", "first", "also", "well",
  "even", "give", "take", "come", "go", "get", "say", "said", "tell", "talk",
  "talking", "start", "watch", "learn", "step", "simple", "easy", "fast", "guys",
  "hello", "hey", "hi", "everyone", "everybody", "thanks", "thank", "please",
  "check", "try", "really", "actually", "basically", "let", "love", "life",
  "world", "day", "days", "year", "years", "every", "much", "many", "find",
  "still", "never", "always", "something", "anything", "everything", "nothing",
  "someone", "better", "big", "small", "long", "little", "wrong", "true",
  "false", "real", "change", "changing", "help", "keep", "put", "turn", "call",
  "ask", "feel", "become", "leave", "mean", "seem", "move", "play", "run",
  "live", "believe", "hold", "bring", "happen", "write", "sit", "stand", "lose",
  "pay", "meet", "include", "continue", "set", "stop", "speak", "read", "allow",
  "add", "spend", "grow", "open", "walk", "win", "offer", "remember", "buy",
  "wait", "send", "expect", "build", "stay", "fall", "cut", "reach", "remain",
  "pass", "sell", "decide", "explain", "hope", "break", "agree", "support",
  "hit", "eat", "cover", "catch", "draw", "choose", "enjoy", "listen", "hear",
  "understand", "forget", "problem", "question", "answer", "reason", "idea",
  "story", "part", "place", "case", "week", "number", "night", "point", "home",
  "water", "room", "area", "money", "fact", "month", "lot", "study", "book",
  "job", "word", "words", "business", "side", "kind", "head", "house", "friend",
  "power", "hour", "game", "line", "end", "car", "city", "name", "team",
  "minute", "body", "around", "already", "maybe", "probably", "definitely",
  "literally", "honestly", "seriously", "super", "awesome", "amazing",
  "incredible", "important", "different", "possible", "available", "popular",
  "beautiful", "happy", "ready", "sure", "fine", "okay", "yes", "yeah", "sorry",
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "hundred", "thousand", "million", "percent", "next", "last", "second", "third",
  "top", "bottom", "left", "center", "inside", "outside", "without", "within",
  "scrolling", "seconds", "minutes", "working", "making", "getting", "looking",
  "trying", "coming", "doing", "saying", "going", "taking", "giving", "using",
]);

// English tech/social loanwords often spoken inside Bengali sentences
const LOANWORDS = new Set([
  "video", "videos", "technology", "tech", "smart", "ai", "medical", "update",
  "updated", "mobile", "phone", "app", "apps", "online", "internet", "youtube",
  "facebook", "instagram", "tiktok", "reels", "shorts", "subtitle", "subtitles",
  "caption", "captions", "edit", "editor", "export", "computer", "laptop",
  "software", "camera", "google", "browser", "website", "digital", "system",
  "model", "data", "link", "click", "subscribe", "channel", "comment", "share",
  "like", "follow", "premium", "pro", "hd", "mp4", "srt", "pdf", "email",
  "account", "login", "password", "code", "file", "files", "download", "upload",
  "server", "cloud", "free", "iphone", "android", "review", "vlog", "podcast",
]);

// Common phonetic Banglish spellings emitted by the English ASR model on Bengali speech
const BANGLISH_MARKERS = new Set([
  "ami", "amra", "apni", "apnar", "apnara", "tumi", "tomar", "tomra", "ajker",
  "ajke", "korbo", "korben", "korte", "korse", "hocche", "hossena", "hobe",
  "hobbe", "dekhbo", "dekhun", "dekhen", "dekhben", "ekhon", "ekhane", "keno",
  "kivabe", "kibhabe", "bangla", "bangladesh", "kotha", "valo", "bhalo",
  "sundor", "notun", "shob", "sob", "aro", "kisu", "kichu", "jeno", "tahole",
  "kintu", "ebong", "abong", "theke", "jonno", "diye", "dia", "niye", "hoye",
  "hoi", "ase", "ache", "nai", "nei", "ekta", "duita", "bhavi", "shothe",
  "bhobishot", "kotuta", "kotota", "iktu", "ektu", "iqtu", "iqtudikhun",
  "bondhura", "assalamu", "alaikum", "namaskar", "kemon", "achen", "shuru",
  "kora", "jak", "jabe", "parben", "bolbo", "bujhte", "cholen", "dekkhun",
]);

const BN_SCRIPT_RE = /[\u0980-\u09FF]/;

/**
 * Extract up to `maxSec` seconds of active speech PCM (skipping leading silence/music)
 * for an ultra-fast (~0.4s) language probe.
 */
export function extractSpeechProbeSlice(pcm, maxSec = 14) {
  const sr = 16000;
  const maxSamples = sr * maxSec;
  if (pcm.length <= maxSamples) return pcm.slice();

  // Scan 0.25s windows to find where speech actually starts
  const win = 4000;
  let startOff = 0;
  for (let off = 0; off + win <= pcm.length; off += win) {
    let sumSq = 0;
    for (let i = off; i < off + win; i += 4) {
      const s = pcm[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / (win / 4));
    if (rms > 0.015) {
      startOff = Math.max(0, off - sr * 0.3);
      break;
    }
  }
  const endOff = Math.min(pcm.length, startOff + maxSamples);
  return pcm.slice(startOff, endOff);
}

/**
 * Given the words emitted by TinyASR's English model on a speech probe,
 * classify whether the audio is genuine English ("en") or Bengali ("bn").
 */
export function detectSpokenLanguageFromEnProbe(words, fallbackLang = "en") {
  if (!Array.isArray(words) || words.length === 0) {
    return { lang: fallbackLang, confidence: 0, enRatio: 0, grammarHits: 0, banglishHits: 0 };
  }

  let grammarHits = 0;
  let coreHits = 0;
  let banglishHits = 0;
  let effectiveTotal = 0;

  for (const w of words) {
    const raw = String(w?.text ?? w ?? "").trim();
    if (!raw) continue;
    if (BN_SCRIPT_RE.test(raw)) {
      return { lang: "bn", confidence: 1, enRatio: 0, grammarHits: 0, banglishHits: 1 };
    }
    const clean = raw.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, "");
    if (!clean) continue;

    if (BANGLISH_MARKERS.has(clean)) {
      banglishHits++;
      effectiveTotal++;
      continue;
    }
    if (LOANWORDS.has(clean)) {
      // Do not inflate English score from tech/social words commonly mixed into Bengali
      continue;
    }

    effectiveTotal++;
    if (EN_GRAMMAR_WORDS.has(clean)) {
      grammarHits++;
    } else if (EN_CORE_WORDS.has(clean)) {
      coreHits++;
    }
  }

  if (effectiveTotal === 0) {
    // Only loanwords (e.g. "AI technology video") -> keep fallback
    return { lang: fallbackLang, confidence: 0.5, enRatio: 0.5, grammarHits, banglishHits };
  }

  const enHits = grammarHits + coreHits;
  const enRatio = enHits / effectiveTotal;

  let detected = "bn";
  if (banglishHits >= 2 && grammarHits < 2) {
    detected = "bn";
  } else if (grammarHits >= 2 && enRatio >= 0.30) {
    detected = "en";
  } else if (effectiveTotal <= 4 && enRatio >= 0.50 && banglishHits === 0) {
    detected = "en";
  } else if (enRatio >= 0.45 && banglishHits === 0) {
    detected = "en";
  } else {
    detected = "bn";
  }

  const confidence = detected === "en" ? Math.min(1, enRatio) : Math.min(1, 1 - enRatio);
  return { lang: detected, confidence, enRatio, grammarHits, banglishHits };
}
