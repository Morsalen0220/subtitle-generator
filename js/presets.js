/**
 * presets.js
 * 54 curated, premium Bengali subtitle presets across 18 smooth motion engines
 * organized by category for Reels, Shorts, YouTube, Podcasts, Vlogs, and Cinema.
 */

export const BENGALI_FONTS = [
  { name: "Montserrat", label: "Montserrat (Bold Reels — EN)" },
  { name: "Poppins", label: "Poppins (Modern Clean — EN)" },
  { name: "Plus Jakarta Sans", label: "Plus Jakarta Sans (Pro Studio — EN)" },
  { name: "Hind Siliguri", label: "Hind Siliguri (Modern Bold — BN/EN)" },
  { name: "Noto Sans Bengali", label: "Noto Sans Bengali (Clean Pro — BN/EN)" },
  { name: "Baloo Da 2", label: "Baloo Da 2 (Rounded Pop — BN/EN)" },
  { name: "Anek Bangla", label: "Anek Bangla (Display Bold — BN/EN)" },
  { name: "Tiro Bangla", label: "Tiro Bangla (Classic Serif — BN/EN)" },
  { name: "Galada", label: "Galada (Calligraphy — BN)" },
  { name: "Mina", label: "Mina (Minimal Geometric — BN/EN)" },
];

export const PRESET_CATEGORIES = [
  { id: "all", label: "All (100)" },
  { id: "viral", label: "Reels / Viral" },
  { id: "karaoke", label: "Karaoke / Glow" },
  { id: "minimal", label: "Minimal / Pro" },
  { id: "creative", label: "Creative" },
  { id: "cinema", label: "Cinema / Podcast" },
];

export const ANIMATION_TYPES = [
  { id: "duo-box-glide", label: "Duo Box Unfold + Pill (ডাবল বক্স পিল)" },
  { id: "pill-outline-glide", label: "Hollow Neon Outline Pill (হলো নিয়ন রিং)" },
  { id: "sticker-cutout", label: "Die-Cut White Sticker (স্টিকার কাটআউট)" },
  { id: "spark-burst", label: "Sparkle Particle Burst (স্পার্ক পার্টিকেল)" },
  { id: "double-bar-frame", label: "Cinema Top & Bottom Bars (ট্রেইলার বার)" },
  { id: "brush-stroke", label: "Calligraphic Brush Swipe (পেইন্ট ব্রাশ)" },
  { id: "spotlight-sweep", label: "Stage Spotlight Beam (স্পটলাইট বিম)" },
  { id: "flip-3d-y", label: "3D Vertical Flip-In (থ্রিডি ফ্লিপ)" },
  { id: "split-curtain", label: "Center Curtain Reveal (কার্টেন ওয়াইপ)" },
  { id: "tag-ribbon-left", label: "Broadcast Left-Bar Card (এক্সপ্লেইনার কার্ড)" },
  { id: "underline-double", label: "Double Editorial Underline (ডাবল আন্ডারলাইন)" },
  { id: "rainbow-prism", label: "Liquid Prism Spectrum (রংধনু প্রিজম)" },
  { id: "letter-breathe", label: "Luxury Breathe Focus (লাক্সারি ফোকাস)" },
  { id: "glitch-rgb", label: "RGB Glitch Split (ক্রোম্যাটিক গ্লিচ)" },
  { id: "bracket-focus", label: "Camera Focus Brackets (ভিউফাইন্ডার ফোকাস)" },
  { id: "ribbon-wipe", label: "Slanted Ribbon Wipe (তির্যক রিবন ওয়াইপ)" },
  { id: "double-outline", label: "3D Retro Block Shadow (থ্রিডি ব্লক শ্যাডো)" },
  { id: "stamp-slam", label: "Kinetic Stamp Slam (ইমপ্যাক্ট স্ল্যাম)" },
  { id: "mirror-reflect", label: "Stage Mirror Reflection (মিরর রিফ্লেকশন)" },
  { id: "spring-pop", label: "Hormozi Spring Pop (স্প্রিং বাউন্স)" },
  { id: "padded-box", label: "Padded Solid Box (টপ-বটম প্যাডিং বক্স)" },
  { id: "glide-pill", label: "Liquid Glide Pill (স্মুথ মুভিং পিল)" },
  { id: "box-pop", label: "Badge Box Pop (সলিড বক্স পপ)" },
  { id: "karaoke-sweep", label: "Karaoke Liquid Fill (লিরিক্স সুইপ)" },
  { id: "glow-karaoke", label: "Luminous Halo Sweep (গ্লো কারাওকে)" },
  { id: "neon-glow", label: "Neon Glow Pulse (নিয়ন গ্লো)" },
  { id: "underline-glide", label: "Laser Underline Glide (স্মুথ আন্ডারলাইন)" },
  { id: "gradient-flow", label: "Animated Gradient Text (গ্রেডিয়েন্ট ফ্লো)" },
  { id: "highlight-marker", label: "Highlighter Marker Swipe (হাইলাইটার)" },
  { id: "scale-focus", label: "Cinematic Scale Focus (ফোকাস জুম)" },
  { id: "split-slide", label: "Agency Smooth Slide (স্মুথ স্লাইড)" },
  { id: "elastic-drop", label: "Elastic Drop-In (ইলাস্টিক ড্রপ)" },
  { id: "slide-up-fade", label: "Editorial Slide-Up (স্লাইড-আপ)" },
  { id: "blur-reveal", label: "Soft Focus Reveal (সফট ফোকাস)" },
  { id: "wave-bounce", label: "Fluid Reels Wave (ওয়েভ মোশন)" },
  { id: "tilt-pop", label: "Dynamic Tilt Pop (টিল্ট পপ)" },
  { id: "type-cursor", label: "Typewriter Reveal (টাইপরাইটার)" },
  { id: "classic-glass", label: "Glassmorphism Cinema Box (গ্লাস বক্স)" },
];

function p(id, name, category, badge, previewText, style) {
  return {
    id,
    name,
    category,
    badge,
    previewText,
    style: {
      preset: id,
      fontFamily: "Hind Siliguri",
      fontSize: 64,
      fontWeight: 700,
      textColor: "#FFFFFF",
      activeWordColor: "#FFD700",
      activeBgColor: "#FF5A36",
      strokeColor: "#000000",
      strokeWidth: 9,
      shadowBlur: 16,
      boxPadding: 20,
      positionY: 0.76,
      maxWordsPerLine: 3,
      animationType: "spring-pop",
      ...style,
    },
  };
}

export const PRESETS = [
  // ==================== VIRAL / REELS ====================
  p("coral-duo-box", "Coral Duo Box", "viral", "New", "নম্বর সব", {
    fontFamily: "Hind Siliguri", fontSize: 62, textColor: "#FFFFFF", activeWordColor: "#FFFFFF", activeBgColor: "#EF7B45", strokeColor: "#E4451E", strokeWidth: 0, shadowBlur: 6, boxPadding: 22, animationType: "duo-box-glide",
  }),
  p("rgb-glitch-pop", "RGB Glitch Split", "karaoke", "Glitch", "গ্লিচ", {
    fontFamily: "Anek Bangla", fontSize: 68, textColor: "#F8FAFC", activeWordColor: "#FFFFFF", activeBgColor: "#00F5FF", strokeColor: "#09090B", strokeWidth: 8, shadowBlur: 12, animationType: "glitch-rgb",
  }),
  p("camera-focus-pro", "Camera Focus [ ]", "minimal", "Focus", "[ফোকাস]", {
    fontFamily: "Mina", fontSize: 58, textColor: "#E2E8F0", activeWordColor: "#FFFFFF", activeBgColor: "#FF5A36", strokeColor: "#09090B", strokeWidth: 5, shadowBlur: 12, maxWordsPerLine: 4, animationType: "bracket-focus",
  }),
  p("cinema-ribbon-wipe", "Slanted Ribbon", "viral", "Ribbon", "রিবন", {
    fontFamily: "Hind Siliguri", fontSize: 62, textColor: "#FFFFFF", activeWordColor: "#09090B", activeBgColor: "#FACC15", strokeColor: "#000000", strokeWidth: 7, shadowBlur: 10, animationType: "ribbon-wipe",
  }),
  p("retro-3d-block", "3D Retro Block", "creative", "3D", "থ্রিডি", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 70, textColor: "#FFFFFF", activeWordColor: "#FEF08A", activeBgColor: "#E11D48", strokeColor: "#09090B", strokeWidth: 9, shadowBlur: 0, animationType: "double-outline",
  }),
  p("kinetic-stamp-slam", "Kinetic Slam", "viral", "Impact", "ধাক্কা!", {
    fontFamily: "Anek Bangla", fontWeight: 800, fontSize: 72, textColor: "#E4E4E7", activeWordColor: "#FF5A36", activeBgColor: "#FF5A36", strokeColor: "#09090B", strokeWidth: 11, shadowBlur: 16, animationType: "stamp-slam",
  }),
  p("stage-mirror-glow", "Stage Mirror", "cinema", "Luxury", "আয়না", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 60, textColor: "#E2E8F0", activeWordColor: "#38BDF8", activeBgColor: "#0EA5E9", strokeColor: "#020617", strokeWidth: 4, shadowBlur: 16, positionY: 0.76, maxWordsPerLine: 4, animationType: "mirror-reflect",
  }),

  // ==================== 33 NEW UNIQUE PRESETS (12 NEW ENGINES + SIGNATURE STYLES) ====================
  p("hollow-neon-pill", "Hollow Neon Pill", "karaoke", "Ring", "রিং", {
    fontFamily: "Hind Siliguri", fontSize: 60, textColor: "#E2E8F0", activeWordColor: "#FFFFFF", activeBgColor: "#38BDF8", strokeColor: "#020617", strokeWidth: 4, shadowBlur: 14, animationType: "pill-outline-glide",
  }),
  p("sticker-diecut-pop", "Die-Cut Sticker", "creative", "Sticker", "স্টিকার", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 66, textColor: "#18181B", activeWordColor: "#FF5A36", activeBgColor: "#FFFFFF", strokeColor: "#FFFFFF", strokeWidth: 0, shadowBlur: 0, animationType: "sticker-cutout",
  }),
  p("spark-gold-pop", "Golden Spark", "viral", "Spark", "জাদু", {
    fontFamily: "Hind Siliguri", fontSize: 68, textColor: "#FFFFFF", activeWordColor: "#FFD700", activeBgColor: "#FDE047", strokeColor: "#09090B", strokeWidth: 10, shadowBlur: 16, animationType: "spark-burst",
  }),
  p("cinema-top-bottom", "Trailer Frame", "cinema", "Trailer", "ট্রেইলার", {
    fontFamily: "Anek Bangla", fontSize: 60, textColor: "#E4E4E7", activeWordColor: "#FFFFFF", activeBgColor: "#FBBF24", strokeColor: "#09090B", strokeWidth: 5, shadowBlur: 14, maxWordsPerLine: 4, animationType: "double-bar-frame",
  }),
  p("paint-brush-gold", "Ink Brush Swipe", "creative", "Brush", "তুলি", {
    fontFamily: "Galada", fontWeight: 600, fontSize: 64, textColor: "#FFFBEB", activeWordColor: "#09090B", activeBgColor: "#F59E0B", strokeColor: "#09090B", strokeWidth: 6, shadowBlur: 10, animationType: "brush-stroke",
  }),
  p("spotlight-beam-pro", "Stage Spotlight", "cinema", "Stage", "মঞ্চ", {
    fontFamily: "Noto Sans Bengali", fontSize: 60, textColor: "#CBD5E1", activeWordColor: "#FEF08A", activeBgColor: "#FDE047", strokeColor: "#09090B", strokeWidth: 5, shadowBlur: 16, maxWordsPerLine: 4, animationType: "spotlight-sweep",
  }),
  p("flip-kinetic-3d", "3D Kinetic Flip", "viral", "3D Flip", "ফ্লিপ", {
    fontFamily: "Anek Bangla", fontWeight: 800, fontSize: 68, textColor: "#FFFFFF", activeWordColor: "#34D399", activeBgColor: "#10B981", strokeColor: "#020617", strokeWidth: 10, shadowBlur: 14, animationType: "flip-3d-y",
  }),
  p("curtain-reveal-pro", "Center Wipe Pro", "minimal", "Wipe", "ওয়াইপ", {
    fontFamily: "Noto Sans Bengali", fontSize: 60, textColor: "#E2E8F0", activeWordColor: "#38BDF8", activeBgColor: "#0284C7", strokeColor: "#020617", strokeWidth: 6, shadowBlur: 12, maxWordsPerLine: 4, animationType: "split-curtain",
  }),
  p("broadcast-left-bar", "Explainer Card", "cinema", "Explain", "তথ্য", {
    fontFamily: "Hind Siliguri", fontSize: 54, textColor: "#F4F4F5", activeWordColor: "#FF8A3D", activeBgColor: "#FF5A36", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 8, positionY: 0.83, maxWordsPerLine: 5, animationType: "tag-ribbon-left",
  }),
  p("double-line-accent", "Double Underline", "minimal", "2-Line", "হাইলাইট", {
    fontFamily: "Mina", fontSize: 58, textColor: "#F8FAFC", activeWordColor: "#38BDF8", activeBgColor: "#38BDF8", strokeColor: "#09090B", strokeWidth: 5, shadowBlur: 10, maxWordsPerLine: 4, animationType: "underline-double",
  }),
  p("prism-spectrum", "Liquid Prism", "karaoke", "Prism", "রংধনু", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 68, textColor: "#FFFFFF", activeWordColor: "#FACC15", activeBgColor: "#C084FC", strokeColor: "#09090B", strokeWidth: 10, shadowBlur: 16, animationType: "rainbow-prism",
  }),
  p("a24-luxury-breathe", "Luxury Title", "minimal", "Luxury", "ক্লাস", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 58, textColor: "#E7E5E4", activeWordColor: "#FFFFFF", activeBgColor: "#F5F5F4", strokeColor: "#0C0A09", strokeWidth: 3, shadowBlur: 20, maxWordsPerLine: 4, animationType: "letter-breathe",
  }),
  p("sticker-crimson", "Red Sticker Pop", "creative", "Sticker", "পপ!", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 66, textColor: "#0F172A", activeWordColor: "#E11D48", activeBgColor: "#FFFFFF", strokeColor: "#FFFFFF", strokeWidth: 0, shadowBlur: 0, animationType: "sticker-cutout",
  }),
  p("sticker-emerald", "Emerald Sticker", "creative", "Sticker", "ফ্রেশ", {
    fontFamily: "Hind Siliguri", fontWeight: 700, fontSize: 64, textColor: "#064E3B", activeWordColor: "#059669", activeBgColor: "#FFFFFF", strokeColor: "#FFFFFF", strokeWidth: 0, shadowBlur: 0, animationType: "sticker-cutout",
  }),
  p("spark-cyan-magic", "Magic Sparkle", "karaoke", "Magic", "ম্যাজিক", {
    fontFamily: "Baloo Da 2", fontSize: 66, textColor: "#F0F9FF", activeWordColor: "#38BDF8", activeBgColor: "#67E8F9", strokeColor: "#082F49", strokeWidth: 9, shadowBlur: 16, animationType: "spark-burst",
  }),
  p("spark-rose-fest", "Festive Spark", "creative", "Festive", "উৎসব", {
    fontFamily: "Galada", fontWeight: 600, fontSize: 68, textColor: "#FFF1F2", activeWordColor: "#FB7185", activeBgColor: "#FDE047", strokeColor: "#4C0519", strokeWidth: 6, shadowBlur: 16, animationType: "spark-burst",
  }),
  p("hollow-gold-ring", "Gold Ring Pill", "viral", "Ring", "গোল্ড", {
    fontFamily: "Anek Bangla", fontSize: 62, textColor: "#FFFBEB", activeWordColor: "#FDE047", activeBgColor: "#FBBF24", strokeColor: "#1C1917", strokeWidth: 5, shadowBlur: 14, animationType: "pill-outline-glide",
  }),
  p("hollow-cyan-tech", "HUD Outline", "minimal", "HUD", "সিস্টেম", {
    fontFamily: "Mina", fontSize: 56, textColor: "#E2E8F0", activeWordColor: "#2DD4BF", activeBgColor: "#14B8A6", strokeColor: "#042F2E", strokeWidth: 4, shadowBlur: 12, maxWordsPerLine: 4, animationType: "pill-outline-glide",
  }),
  p("brush-crimson-art", "Crimson Brush", "creative", "Brush", "আলপনা", {
    fontFamily: "Galada", fontWeight: 600, fontSize: 66, textColor: "#FFF7ED", activeWordColor: "#FFFFFF", activeBgColor: "#DC2626", strokeColor: "#450A0A", strokeWidth: 5, shadowBlur: 10, animationType: "brush-stroke",
  }),
  p("brush-teal-travel", "Travel Brush", "creative", "Travel", "ভ্রমণ", {
    fontFamily: "Hind Siliguri", fontSize: 62, textColor: "#F0FDFA", activeWordColor: "#FFFFFF", activeBgColor: "#0D9488", strokeColor: "#042F2E", strokeWidth: 6, shadowBlur: 10, animationType: "brush-stroke",
  }),
  p("spotlight-warm-film", "Noir Spotlight", "cinema", "Noir", "রহস্য", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 58, textColor: "#A8A29E", activeWordColor: "#FFFFFF", activeBgColor: "#F59E0B", strokeColor: "#0C0A09", strokeWidth: 4, shadowBlur: 18, maxWordsPerLine: 4, animationType: "spotlight-sweep",
  }),
  p("flip-coral-reels", "Coral 3D Flip", "viral", "Flip", "ঝটপট", {
    fontFamily: "Hind Siliguri", fontSize: 66, textColor: "#FFFFFF", activeWordColor: "#FF5A36", activeBgColor: "#FF5A36", strokeColor: "#09090B", strokeWidth: 10, shadowBlur: 14, animationType: "flip-3d-y",
  }),
  p("flip-gold-shorts", "Gold 3D Flip", "viral", "Flip", "হিট!", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 68, textColor: "#FEF9C3", activeWordColor: "#FACC15", activeBgColor: "#CA8A04", strokeColor: "#09090B", strokeWidth: 10, shadowBlur: 14, animationType: "flip-3d-y",
  }),
  p("curtain-gold-hook", "Gold Curtain", "viral", "Hook", "দেখুন", {
    fontFamily: "Anek Bangla", fontSize: 64, textColor: "#FFFFFF", activeWordColor: "#FBBF24", activeBgColor: "#B45309", strokeColor: "#09090B", strokeWidth: 9, shadowBlur: 14, animationType: "split-curtain",
  }),
  p("broadcast-news-live", "Live Report", "cinema", "Live", "লাইভ", {
    fontFamily: "Anek Bangla", fontSize: 54, textColor: "#FFFFFF", activeWordColor: "#FEF08A", activeBgColor: "#EF4444", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 8, positionY: 0.84, maxWordsPerLine: 5, animationType: "tag-ribbon-left",
  }),
  p("broadcast-tech-blue", "Tech Explainer", "minimal", "Tech", "ব্যাখ্যা", {
    fontFamily: "Noto Sans Bengali", fontSize: 54, textColor: "#F1F5F9", activeWordColor: "#38BDF8", activeBgColor: "#0EA5E9", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 8, positionY: 0.83, maxWordsPerLine: 5, animationType: "tag-ribbon-left",
  }),
  p("double-line-rose", "Rose Double Line", "minimal", "Style", "রোজ", {
    fontFamily: "Hind Siliguri", fontSize: 58, textColor: "#FFF1F2", activeWordColor: "#FB7185", activeBgColor: "#E11D48", strokeColor: "#1F1221", strokeWidth: 5, shadowBlur: 10, maxWordsPerLine: 4, animationType: "underline-double",
  }),
  p("prism-pastel", "Pastel Prism", "karaoke", "Dream", "স্বপ্নিল", {
    fontFamily: "Hind Siliguri", fontSize: 64, textColor: "#F8FAFC", activeWordColor: "#A78BFA", activeBgColor: "#F472B6", strokeColor: "#1E1B4B", strokeWidth: 8, shadowBlur: 16, animationType: "rainbow-prism",
  }),
  p("trailer-red-bars", "Netflix Trailer", "cinema", "Cinema", "সিনেমা", {
    fontFamily: "Anek Bangla", fontSize: 62, textColor: "#F4F4F5", activeWordColor: "#FFFFFF", activeBgColor: "#E50914", strokeColor: "#09090B", strokeWidth: 6, shadowBlur: 16, maxWordsPerLine: 4, animationType: "double-bar-frame",
  }),
  p("glitch-vhs-cyber", "VHS Cyber Glitch", "karaoke", "VHS", "ভিএইচএস", {
    fontFamily: "Mina", fontSize: 64, textColor: "#E2E8F0", activeWordColor: "#FFFFFF", activeBgColor: "#00F5FF", strokeColor: "#020617", strokeWidth: 8, shadowBlur: 12, animationType: "glitch-rgb",
  }),
  p("bracket-rec-green", "REC Viewfinder", "minimal", "REC", "[রেকর্ড]", {
    fontFamily: "Mina", fontSize: 58, textColor: "#ECFDF5", activeWordColor: "#4ADE80", activeBgColor: "#22C55E", strokeColor: "#022C22", strokeWidth: 5, shadowBlur: 12, maxWordsPerLine: 4, animationType: "bracket-focus",
  }),
  p("ribbon-coral-sport", "Sports Ribbon", "viral", "Sport", "গোল!", {
    fontFamily: "Anek Bangla", fontWeight: 800, fontSize: 64, textColor: "#FFFFFF", activeWordColor: "#FFFFFF", activeBgColor: "#FF5A36", strokeColor: "#09090B", strokeWidth: 7, shadowBlur: 10, animationType: "ribbon-wipe",
  }),
  p("3d-cyber-cyan", "3D Cyber Block", "creative", "3D", "সাইবার", {
    fontFamily: "Anek Bangla", fontWeight: 800, fontSize: 70, textColor: "#FFFFFF", activeWordColor: "#67E8F9", activeBgColor: "#0284C7", strokeColor: "#020617", strokeWidth: 9, shadowBlur: 0, animationType: "double-outline",
  }),
  p("ocean-duo-box", "Ocean Duo Box", "viral", "Duo", "বাংলা ভাষা", {
    fontFamily: "Hind Siliguri", fontSize: 62, textColor: "#FFFFFF", activeWordColor: "#FFFFFF", activeBgColor: "#3B82F6", strokeColor: "#1D4ED8", strokeWidth: 0, shadowBlur: 6, boxPadding: 22, animationType: "duo-box-glide",
  }),
  p("emerald-duo-box", "Emerald Duo Box", "viral", "Duo", "সুন্দর লেখা", {
    fontFamily: "Noto Sans Bengali", fontSize: 60, textColor: "#FFFFFF", activeWordColor: "#FFFFFF", activeBgColor: "#10B981", strokeColor: "#047857", strokeWidth: 0, shadowBlur: 6, boxPadding: 22, animationType: "duo-box-glide",
  }),
  p("teal-yellow-box", "Teal Yellow Box", "viral", "Padded", "পেয়েছি।", {
    fontFamily: "Hind Siliguri", fontSize: 60, textColor: "#FDE047", activeWordColor: "#FFFBEB", activeBgColor: "#14B8C4", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 10, boxPadding: 26, animationType: "padded-box",
  }),
  p("royal-yellow-box", "Royal Padded Box", "viral", "Padded", "দারুণ", {
    fontFamily: "Noto Sans Bengali", fontSize: 58, textColor: "#FDE047", activeWordColor: "#FFFFFF", activeBgColor: "#1D4ED8", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 10, boxPadding: 26, animationType: "padded-box",
  }),
  p("red-white-box", "Crimson Padded", "viral", "Padded", "ব্রেকিং", {
    fontFamily: "Hind Siliguri", fontSize: 58, textColor: "#FFFFFF", activeWordColor: "#FEF08A", activeBgColor: "#DC2626", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 10, boxPadding: 26, animationType: "padded-box",
  }),
  p("obsidian-gold-box", "Dark Gold Box", "cinema", "Padded", "সিনেমা", {
    fontFamily: "Noto Sans Bengali", fontSize: 56, textColor: "#FACC15", activeWordColor: "#FFFFFF", activeBgColor: "#111216", strokeColor: "#000000", strokeWidth: 0, shadowBlur: 12, boxPadding: 26, positionY: 0.84, maxWordsPerLine: 5, animationType: "padded-box",
  }),
  p("hormozi-gold", "Hormozi Gold", "viral", "Viral", "বাংলা", {
    fontSize: 68, activeWordColor: "#FFD700", strokeWidth: 11, shadowBlur: 18, animationType: "spring-pop",
  }),
  p("hormozi-lime", "Hormozi Lime", "viral", "Shorts", "ভাইরাল", {
    fontFamily: "Anek Bangla", fontSize: 68, activeWordColor: "#A3E635", activeBgColor: "#15803D", strokeWidth: 11, animationType: "spring-pop",
  }),
  p("mrbeast-impact", "Beast Impact", "viral", "Bold", "বিস্ময়", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 72, textColor: "#FFFFFF", activeWordColor: "#FACC15", strokeColor: "#09090B", strokeWidth: 13, shadowBlur: 20, animationType: "box-pop", activeBgColor: "#DC2626",
  }),
  p("liquid-vermilion", "Studio Coral Pill", "viral", "Studio", "স্টুডিও", {
    fontSize: 62, activeWordColor: "#FFFFFF", activeBgColor: "#FF5A36", strokeWidth: 6, animationType: "glide-pill",
  }),
  p("liquid-crimson", "Liquid Pill Red", "viral", "Submagic", "সুপার", {
    fontSize: 62, activeWordColor: "#FFFFFF", activeBgColor: "#E11D48", strokeWidth: 6, animationType: "glide-pill",
  }),
  p("liquid-indigo", "Royal Pill Blue", "viral", "Reels", "স্মার্ট", {
    fontFamily: "Noto Sans Bengali", fontSize: 60, activeWordColor: "#FFFFFF", activeBgColor: "#2563EB", strokeColor: "#0F172A", strokeWidth: 6, animationType: "glide-pill",
  }),
  p("tiktok-white-pill", "White Badge Pop", "viral", "TikTok", "ট্রেন্ড", {
    fontSize: 60, textColor: "#FFFFFF", activeWordColor: "#09090B", activeBgColor: "#FFFFFF", strokeWidth: 6, animationType: "box-pop",
  }),
  p("tiktok-black-pill", "Obsidian Badge", "viral", "Clean", "ফোকাস", {
    fontSize: 60, textColor: "#F8FAFC", activeWordColor: "#FDE047", activeBgColor: "#09090B", strokeWidth: 0, shadowBlur: 18, animationType: "box-pop",
  }),
  p("tilt-punch", "Dynamic Tilt Pop", "viral", "CapCut", "জোস!", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 68, activeWordColor: "#FB923C", activeBgColor: "#EA580C", strokeWidth: 11, animationType: "tilt-pop",
  }),
  p("elastic-mint", "Elastic Drop", "viral", "Bounce", "ড্রপ", {
    fontSize: 64, activeWordColor: "#2DD4BF", activeBgColor: "#0D9488", strokeColor: "#042F2E", strokeWidth: 10, animationType: "elastic-drop",
  }),
  p("capcut-yellow", "CapCut Classic", "viral", "CapCut", "ক্ল্যাসিক", {
    fontFamily: "Anek Bangla", fontSize: 66, textColor: "#FEF08A", activeWordColor: "#FFFFFF", activeBgColor: "#CA8A04", strokeWidth: 10, animationType: "scale-focus",
  }),
  p("bold-white-pop", "Bold White Pop", "viral", "Crisp", "সলিড", {
    fontFamily: "Hind Siliguri", fontSize: 70, textColor: "#CBD5E1", activeWordColor: "#FFFFFF", strokeWidth: 11, shadowBlur: 20, animationType: "scale-focus",
  }),
  p("reels-duo", "Reels Duo Pop", "viral", "Hot", "ডুয়ো", {
    fontFamily: "Baloo Da 2", fontSize: 66, textColor: "#FFFFFF", activeWordColor: "#38BDF8", activeBgColor: "#F43F5E", strokeWidth: 10, animationType: "tilt-pop",
  }),
  p("comic-pop", "Comic Punch", "viral", "Fun", "ধামাকা", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 70, textColor: "#FEF08A", activeWordColor: "#FF5A36", strokeColor: "#18181B", strokeWidth: 12, animationType: "elastic-drop",
  }),

  // ==================== KARAOKE / GLOW (12) ====================
  p("karaoke-sky", "Karaoke Sky", "karaoke", "Lyrics", "লিরিক্স", {
    fontFamily: "Baloo Da 2", fontSize: 66, textColor: "#E2E8F0", activeWordColor: "#38BDF8", activeBgColor: "#0284C7", strokeColor: "#020617", strokeWidth: 9, animationType: "karaoke-sweep",
  }),
  p("karaoke-sunset", "Sunset Sweep", "karaoke", "Warm", "সন্ধ্যা", {
    fontSize: 64, textColor: "#FFF1F2", activeWordColor: "#FB7185", activeBgColor: "#BE123C", strokeColor: "#1F1221", strokeWidth: 9, animationType: "karaoke-sweep",
  }),
  p("karaoke-gold", "Golden Karaoke", "karaoke", "Song", "সুর", {
    fontFamily: "Hind Siliguri", fontSize: 64, textColor: "#F8FAFC", activeWordColor: "#FBBF24", activeBgColor: "#D97706", strokeWidth: 9, animationType: "karaoke-sweep",
  }),
  p("luminous-halo", "Luminous Halo", "karaoke", "Aura", "আলো", {
    fontFamily: "Noto Sans Bengali", fontSize: 64, textColor: "#E2E8F0", activeWordColor: "#67E8F9", activeBgColor: "#0891B2", strokeWidth: 6, shadowBlur: 24, animationType: "glow-karaoke",
  }),
  p("solar-flare", "Solar Flare", "karaoke", "Glow", "রোদ", {
    fontSize: 66, textColor: "#FFFBEB", activeWordColor: "#FF7A18", activeBgColor: "#FACC15", strokeColor: "#1C1917", strokeWidth: 8, shadowBlur: 24, animationType: "glow-karaoke",
  }),
  p("cyber-neon-green", "Cyber Neon", "karaoke", "Glow", "নিয়ন", {
    fontSize: 64, textColor: "#F8FAFC", activeWordColor: "#4ADE80", activeBgColor: "#16A34A", strokeColor: "#020617", strokeWidth: 7, shadowBlur: 24, animationType: "neon-glow",
  }),
  p("neon-magenta", "Magenta Pulse", "karaoke", "Night", "পালস", {
    fontFamily: "Anek Bangla", fontSize: 64, textColor: "#FAF5FF", activeWordColor: "#E879F9", activeBgColor: "#A21CAF", strokeColor: "#1E1B4B", strokeWidth: 7, shadowBlur: 24, animationType: "neon-glow",
  }),
  p("neon-tokyo", "Neon Tokyo", "karaoke", "Cyber", "টোকিও", {
    fontFamily: "Mina", fontSize: 62, textColor: "#F0FDFA", activeWordColor: "#22D3EE", activeBgColor: "#EC4899", strokeColor: "#09090B", strokeWidth: 7, shadowBlur: 26, animationType: "neon-glow",
  }),
  p("gaming-cyber", "Gaming RGB", "karaoke", "Game", "গেমিং", {
    fontFamily: "Anek Bangla", fontSize: 66, textColor: "#FFFFFF", activeWordColor: "#00F5D4", activeBgColor: "#9B5DE5", strokeColor: "#09090B", strokeWidth: 9, shadowBlur: 22, animationType: "gradient-flow",
  }),
  p("aurora-gradient", "Aurora Flow", "karaoke", "Gradient", "অরোরা", {
    fontSize: 66, activeWordColor: "#38BDF8", activeBgColor: "#C084FC", strokeColor: "#09090B", strokeWidth: 9, shadowBlur: 18, animationType: "gradient-flow",
  }),
  p("fire-gradient", "Fire Blaze", "karaoke", "Hot", "ফায়ার", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 68, activeWordColor: "#FACC15", activeBgColor: "#EF4444", strokeColor: "#09090B", strokeWidth: 10, shadowBlur: 18, animationType: "gradient-flow",
  }),
  p("ice-crystal", "Ice Crystal", "karaoke", "Cool", "শীতল", {
    fontFamily: "Noto Sans Bengali", fontSize: 62, textColor: "#F0F9FF", activeWordColor: "#7DD3FC", activeBgColor: "#E0F2FE", strokeColor: "#0C4A6E", strokeWidth: 7, shadowBlur: 22, animationType: "gradient-flow",
  }),

  // ==================== MINIMAL / PRO (10) ====================
  p("iman-clean", "Agency Minimal", "minimal", "Agency", "মিনিমাল", {
    fontFamily: "Noto Sans Bengali", fontSize: 56, textColor: "#E4E4E7", activeWordColor: "#FFFFFF", strokeWidth: 4, shadowBlur: 16, maxWordsPerLine: 4, animationType: "split-slide",
  }),
  p("amber-studio", "Amber Studio", "minimal", "Studio", "অ্যাম্বার", {
    fontFamily: "Hind Siliguri", fontSize: 58, textColor: "#F4F4F5", activeWordColor: "#FF7A18", activeBgColor: "#FF5A36", strokeWidth: 5, maxWordsPerLine: 4, animationType: "underline-glide",
  }),
  p("laser-underline", "Laser Underline", "minimal", "Clean", "ক্লিন", {
    fontFamily: "Noto Sans Bengali", fontSize: 58, activeWordColor: "#38BDF8", activeBgColor: "#38BDF8", strokeWidth: 6, maxWordsPerLine: 4, animationType: "underline-glide",
  }),
  p("gold-underline", "Gold Line Pro", "minimal", "Tech", "প্রো", {
    fontFamily: "Mina", fontSize: 58, textColor: "#F8FAFC", activeWordColor: "#FBBF24", activeBgColor: "#FBBF24", strokeColor: "#09090B", strokeWidth: 6, maxWordsPerLine: 4, animationType: "underline-glide",
  }),
  p("editorial-slide", "Editorial Slide", "minimal", "YouTube", "গল্প", {
    fontFamily: "Noto Sans Bengali", fontSize: 56, activeWordColor: "#C4B5FD", activeBgColor: "#0F172A", strokeWidth: 6, maxWordsPerLine: 4, animationType: "slide-up-fade",
  }),
  p("tech-review", "Tech Review", "minimal", "Tech", "রিভিউ", {
    fontFamily: "Mina", fontSize: 56, textColor: "#E2E8F0", activeWordColor: "#10B981", activeBgColor: "#064E3B", strokeWidth: 5, maxWordsPerLine: 4, animationType: "split-slide",
  }),
  p("apple-clean", "Ultra Clear", "minimal", "Minimal", "সহজ", {
    fontFamily: "Noto Sans Bengali", fontWeight: 600, fontSize: 54, textColor: "#E2E8F0", activeWordColor: "#FFFFFF", strokeWidth: 4, shadowBlur: 16, maxWordsPerLine: 4, animationType: "blur-reveal",
  }),
  p("typewriter-pro", "Typewriter Studio", "minimal", "Code", "টাইপ|", {
    fontFamily: "Mina", fontSize: 54, textColor: "#F8FAFC", activeWordColor: "#34D399", activeBgColor: "#064E3B", strokeColor: "#020617", strokeWidth: 6, maxWordsPerLine: 4, animationType: "type-cursor",
  }),
  p("charcoal-mint", "Charcoal Mint", "minimal", "Modern", "মিন্ট", {
    fontFamily: "Hind Siliguri", fontSize: 58, textColor: "#F4F4F5", activeWordColor: "#34D399", activeBgColor: "#18181B", strokeWidth: 5, maxWordsPerLine: 4, animationType: "scale-focus",
  }),
  p("studio-mono", "Studio Mono", "minimal", "Mono", "মোনো", {
    fontFamily: "Mina", fontSize: 54, textColor: "#D4D4D8", activeWordColor: "#FFFFFF", activeBgColor: "#27272A", strokeWidth: 0, shadowBlur: 12, maxWordsPerLine: 4, animationType: "box-pop",
  }),

  // ==================== CREATIVE (10) ====================
  p("dhaka-street", "Street Bold", "creative", "Street", "ঢাকা", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 66, textColor: "#FFFFFF", activeWordColor: "#FACC15", activeBgColor: "#DC2626", strokeColor: "#09090B", strokeWidth: 10, animationType: "box-pop",
  }),
  p("pohela-red", "Festive Crimson", "creative", "Festive", "বৈশাখ", {
    fontFamily: "Galada", fontWeight: 600, fontSize: 68, textColor: "#FFF7ED", activeWordColor: "#EF4444", activeBgColor: "#991B1B", strokeColor: "#FFFFFF", strokeWidth: 4, shadowBlur: 14, animationType: "spring-pop",
  }),
  p("padma-blue", "River Blue", "creative", "River", "পদ্মা", {
    fontFamily: "Hind Siliguri", fontSize: 64, textColor: "#F0F9FF", activeWordColor: "#0EA5E9", activeBgColor: "#0369A1", strokeColor: "#082F49", strokeWidth: 9, animationType: "wave-bounce",
  }),
  p("sundarban-emerald", "Emerald Forest", "creative", "Nature", "সবুজ", {
    fontFamily: "Noto Sans Bengali", fontSize: 62, textColor: "#ECFDF5", activeWordColor: "#FFFFFF", activeBgColor: "#059669", strokeColor: "#022C22", strokeWidth: 7, animationType: "glide-pill",
  }),
  p("yellow-marker", "Marker Highlight", "creative", "Study", "নোট", {
    fontSize: 60, textColor: "#FFFFFF", activeWordColor: "#0F172A", activeBgColor: "#FDE047", strokeWidth: 6, animationType: "highlight-marker",
  }),
  p("pink-marker", "Vlog Highlighter", "creative", "Vlog", "ভ্লগ", {
    fontFamily: "Baloo Da 2", fontSize: 62, textColor: "#FFFFFF", activeWordColor: "#FFFFFF", activeBgColor: "#EC4899", strokeColor: "#500724", strokeWidth: 6, animationType: "highlight-marker",
  }),
  p("reels-wave-fun", "Reels Wave", "creative", "Fun", "ঢেউ", {
    fontFamily: "Baloo Da 2", fontWeight: 800, fontSize: 66, textColor: "#FFFFFF", activeWordColor: "#FEF08A", activeBgColor: "#F43F5E", strokeColor: "#1E1B4B", strokeWidth: 10, animationType: "wave-bounce",
  }),
  p("galada-poetry", "Calligraphy Art", "creative", "Art", "কবিতা", {
    fontFamily: "Galada", fontWeight: 600, fontSize: 66, textColor: "#FFF7ED", activeWordColor: "#FDBA74", activeBgColor: "#7C2D12", strokeColor: "#18181B", strokeWidth: 5, shadowBlur: 18, animationType: "blur-reveal",
  }),
  p("food-vlog", "Food Vlog Pop", "creative", "Food", "স্বাদ", {
    fontFamily: "Baloo Da 2", fontSize: 64, textColor: "#FFFBEB", activeWordColor: "#FFFFFF", activeBgColor: "#F97316", strokeColor: "#431407", strokeWidth: 7, animationType: "glide-pill",
  }),
  p("velvet-rose", "Velvet Rose", "creative", "Soft", "গোলাপ", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 60, textColor: "#FFF1F2", activeWordColor: "#FDA4AF", activeBgColor: "#881337", strokeColor: "#1F1221", strokeWidth: 5, shadowBlur: 16, animationType: "slide-up-fade",
  }),

  // ==================== CINEMA / PODCAST (8) ====================
  p("podcast-pro", "Podcast Studio", "cinema", "Podcast", "পডকাস্ট", {
    fontFamily: "Hind Siliguri", fontSize: 56, textColor: "#F4F4F5", activeWordColor: "#FF7A18", activeBgColor: "#111216", strokeWidth: 0, shadowBlur: 12, positionY: 0.82, maxWordsPerLine: 4, animationType: "classic-glass",
  }),
  p("cinematic-gold", "Cinematic Gold", "cinema", "Film", "সিনেমা", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 56, textColor: "#FFFBEB", activeWordColor: "#FBBF24", activeBgColor: "#1C1917", strokeWidth: 5, shadowBlur: 18, positionY: 0.82, maxWordsPerLine: 5, animationType: "blur-reveal",
  }),
  p("glass-cinema", "Glass Cinema", "cinema", "YouTube", "গ্লাস", {
    fontFamily: "Noto Sans Bengali", fontWeight: 600, fontSize: 48, textColor: "#FFFFFF", activeWordColor: "#FDE047", activeBgColor: "#09090B", strokeWidth: 0, shadowBlur: 8, positionY: 0.86, maxWordsPerLine: 6, animationType: "classic-glass",
  }),
  p("documentary-serif", "Documentary", "cinema", "Doc", "ইতিহাস", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 52, textColor: "#F5F5F4", activeWordColor: "#E7E5E4", activeBgColor: "#0C0A09", strokeWidth: 3, shadowBlur: 16, positionY: 0.84, maxWordsPerLine: 5, animationType: "scale-focus",
  }),
  p("motivation-gold", "Motivation Gold", "cinema", "Inspire", "সফলতা", {
    fontFamily: "Anek Bangla", fontSize: 64, textColor: "#F4F4F5", activeWordColor: "#F59E0B", activeBgColor: "#78350F", strokeColor: "#09090B", strokeWidth: 9, shadowBlur: 20, positionY: 0.78, maxWordsPerLine: 3, animationType: "scale-focus",
  }),
  p("warm-coffee", "Warm Coffee", "cinema", "Cozy", "আড্ডা", {
    fontFamily: "Tiro Bangla", fontWeight: 600, fontSize: 56, textColor: "#FEF3C7", activeWordColor: "#FDBA74", activeBgColor: "#292524", strokeWidth: 0, shadowBlur: 12, positionY: 0.83, maxWordsPerLine: 5, animationType: "classic-glass",
  }),
  p("news-ticker", "Breaking News", "cinema", "News", "সংবাদ", {
    fontFamily: "Anek Bangla", fontSize: 52, textColor: "#FFFFFF", activeWordColor: "#FEF08A", activeBgColor: "#B91C1C", strokeWidth: 0, shadowBlur: 10, positionY: 0.85, maxWordsPerLine: 5, animationType: "classic-glass",
  }),
  p("lavender-drift", "Lavender Drift", "cinema", "Dream", "স্বপ্ন", {
    fontFamily: "Noto Sans Bengali", fontWeight: 600, fontSize: 56, textColor: "#F5F3FF", activeWordColor: "#DDD6FE", activeBgColor: "#2E1065", strokeWidth: 4, shadowBlur: 18, positionY: 0.80, maxWordsPerLine: 4, animationType: "split-slide",
  }),
];

export function getPresetById(id) {
  return PRESETS.find((p) => p.id === id) || PRESETS[0];
}

/**
 * Clean English preview word for every preset when UI is in default English ("en") mode.
 * When user switches to "bn", preset.previewText (Bengali) is displayed instead!
 */
const EN_PREVIEW_MAP = {
  "coral-duo-box": "DUO BOX",
  "ocean-duo-box": "OCEAN BOX",
  "emerald-duo-box": "MINT BOX",
  "teal-yellow-box": "PADDED",
  "royal-yellow-box": "ROYAL",
  "red-white-box": "BREAKING",
  "obsidian-gold-box": "CINEMA",
  "rgb-glitch-pop": "GLITCH",
  "camera-focus-pro": "[FOCUS]",
  "cinema-ribbon-wipe": "RIBBON",
  "retro-3d-block": "3D POP",
  "kinetic-stamp-slam": "SLAM!",
  "stage-mirror-glow": "MIRROR",
  "hollow-neon-pill": "RING",
  "sticker-diecut-pop": "STICKER",
  "spark-gold-pop": "SPARK",
  "cinema-top-bottom": "TRAILER",
  "paint-brush-gold": "BRUSH",
  "spotlight-beam-pro": "STAGE",
  "flip-kinetic-3d": "3D FLIP",
  "curtain-reveal-pro": "WIPE",
  "broadcast-left-bar": "EXPLAIN",
  "double-line-accent": "DOUBLE",
  "prism-spectrum": "PRISM",
  "a24-luxury-breathe": "LUXURY",
  "sticker-crimson": "POP!",
  "sticker-emerald": "FRESH",
  "spark-cyan-magic": "MAGIC",
  "spark-rose-fest": "FEST",
  "hollow-gold-ring": "GOLD",
  "hollow-cyan-tech": "SYSTEM",
  "brush-crimson-art": "PAINT",
  "brush-teal-travel": "TRAVEL",
  "spotlight-warm-film": "NOIR",
  "flip-coral-reels": "SNAP",
  "flip-gold-shorts": "HIT!",
  "curtain-gold-hook": "WATCH",
  "broadcast-news-live": "LIVE",
  "broadcast-tech-blue": "TECH",
  "double-line-rose": "ROSE",
  "prism-pastel": "DREAM",
  "trailer-red-bars": "MOVIE",
  "glitch-vhs-cyber": "VHS",
  "bracket-rec-green": "[REC]",
  "ribbon-coral-sport": "GOAL!",
  "3d-cyber-cyan": "CYBER",
  "hormozi-gold": "VIRAL",
  "hormozi-lime": "SHORTS",
  "mrbeast-impact": "IMPACT",
  "liquid-vermilion": "STUDIO",
  "liquid-crimson": "SUPER",
  "liquid-indigo": "SMART",
  "tiktok-white-pill": "TREND",
  "tiktok-black-pill": "FOCUS",
  "tilt-punch": "PUNCH!",
  "elastic-mint": "DROP",
  "capcut-yellow": "CLASSIC",
  "bold-white-pop": "BOLD",
  "reels-duo": "DUO",
  "comic-pop": "BOOM!",
  "karaoke-sky": "LYRICS",
  "karaoke-sunset": "SUNSET",
  "karaoke-gold": "MELODY",
  "luminous-halo": "HALO",
  "solar-flare": "SOLAR",
  "cyber-neon-green": "NEON",
  "neon-magenta": "PULSE",
  "neon-tokyo": "TOKYO",
  "gaming-cyber": "GAMING",
  "aurora-gradient": "AURORA",
  "fire-gradient": "FIRE",
  "ice-crystal": "CRYSTAL",
  "iman-clean": "MINIMAL",
  "amber-studio": "AMBER",
  "laser-underline": "CLEAN",
  "gold-underline": "PRO",
  "editorial-slide": "STORY",
  "tech-review": "REVIEW",
  "apple-clean": "CLEAR",
  "typewriter-pro": "TYPE|",
  "charcoal-mint": "MINT",
  "studio-mono": "MONO",
  "dhaka-street": "STREET",
  "pohela-red": "FESTIVE",
  "padma-blue": "RIVER",
  "sundarban-emerald": "NATURE",
  "yellow-marker": "NOTE",
  "pink-marker": "VLOG",
  "reels-wave-fun": "WAVE",
  "galada-poetry": "POETRY",
  "food-vlog": "TASTE",
  "velvet-rose": "VELVET",
  "podcast-pro": "PODCAST",
  "cinematic-gold": "FILM",
  "glass-cinema": "GLASS",
  "documentary-serif": "HISTORY",
  "motivation-gold": "SUCCESS",
  "warm-coffee": "COZY",
  "news-ticker": "NEWS",
  "lavender-drift": "DRIFT",
};

const BN_NAME_MAP = {
  "spark-rose-fest": "উৎসব স্পার্ক",
  "brush-crimson-art": "আলপনা ব্রাশ",
  "broadcast-news-live": "লাইভ রিপোর্ট",
  "dhaka-street": "ঢাকা স্ট্রিট",
  "pohela-red": "পহেলা লাল",
  "padma-blue": "পদ্মা ব্লু",
  "sundarban-emerald": "সুন্দরবন গ্রিন",
  "galada-poetry": "কবিতা / Poetry",
};

export function getPresetName(preset, lang = "en") {
  if (lang === "bn" && BN_NAME_MAP[preset.id]) return BN_NAME_MAP[preset.id];
  return preset.name;
}

export function getPresetPreviewText(preset, lang = "en") {
  if (lang === "bn") return preset.previewText || "বাংলা";
  return EN_PREVIEW_MAP[preset.id] || preset.badge?.toUpperCase() || "TEXT";
}

export function getAnimationLabel(anim, lang = "en") {
  if (lang === "bn") return anim.label;
  return anim.label.replace(/\s*\([^)]*[\u0980-\u09FF][^)]*\)\s*/g, "").trim();
}

/**
 * Curated Hero Showcase Order for "সব (61)":
 * Every single one of the Top 19 presets uses a 100% DIFFERENT motion engine,
 * different visual silhouette, and distinct color/font palette — zero duplicates at the top!
 */
const HERO_UNIQUE_IDS = [
  "coral-duo-box",      // 1. duo-box-glide
  "hollow-neon-pill",   // 2. pill-outline-glide (NEW)
  "sticker-diecut-pop", // 3. sticker-cutout (NEW)
  "spark-gold-pop",     // 4. spark-burst (NEW)
  "rgb-glitch-pop",     // 5. glitch-rgb
  "camera-focus-pro",   // 6. bracket-focus
  "cinema-top-bottom",  // 7. double-bar-frame (NEW)
  "paint-brush-gold",   // 8. brush-stroke (NEW)
  "cinema-ribbon-wipe", // 9. ribbon-wipe
  "spotlight-beam-pro", // 10. spotlight-sweep (NEW)
  "flip-kinetic-3d",    // 11. flip-3d-y (NEW)
  "retro-3d-block",     // 12. double-outline
  "prism-spectrum",     // 13. rainbow-prism (NEW)
  "broadcast-left-bar", // 14. tag-ribbon-left (NEW)
  "double-line-accent", // 15. underline-double (NEW)
  "curtain-reveal-pro", // 16. split-curtain (NEW)
  "a24-luxury-breathe", // 17. letter-breathe (NEW)
  "kinetic-stamp-slam", // 18. stamp-slam
  "stage-mirror-glow",  // 19. mirror-reflect
  "hormozi-gold",       // 20. spring-pop
  "karaoke-sky",        // 21. karaoke-sweep
  "teal-yellow-box",    // 22. padded-box
  "cyber-neon-green",   // 23. neon-glow
  "yellow-marker",      // 24. highlight-marker
  "aurora-gradient",    // 25. gradient-flow
  "laser-underline",    // 26. underline-glide
  "liquid-crimson",     // 27. glide-pill
  "tilt-punch",         // 28. tilt-pop
  "typewriter-pro",     // 29. type-cursor
  "mrbeast-impact",     // 30. box-pop
  "reels-wave-fun",     // 31. wave-bounce
  "capcut-yellow",      // 32. scale-focus
  "luminous-halo",      // 33. glow-karaoke
  "elastic-mint",       // 34. elastic-drop
  "iman-clean",         // 35. split-slide
  "editorial-slide",    // 36. slide-up-fade
  "galada-poetry",      // 37. blur-reveal
  "glass-cinema",       // 38. classic-glass
];

/**
 * Interleave presets so identical animation engines never clump together!
 */
function interleaveByEngine(list) {
  const buckets = new Map();
  for (const item of list) {
    const key = item.style.animationType;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const out = [];
  let added = true;
  while (added) {
    added = false;
    for (const queue of buckets.values()) {
      if (queue.length > 0) {
        out.push(queue.shift());
        added = true;
      }
    }
  }
  return out;
}

export function getPresetsByCategory(categoryId = "all") {
  if (categoryId !== "all") {
    return interleaveByEngine(PRESETS.filter((item) => item.category === categoryId));
  }
  const byId = new Map(PRESETS.map((item) => [item.id, item]));
  const used = new Set();
  const heroes = [];
  for (const id of HERO_UNIQUE_IDS) {
    const hit = byId.get(id);
    if (hit) {
      heroes.push(hit);
      used.add(id);
    }
  }
  const rest = interleaveByEngine(PRESETS.filter((item) => !used.has(item.id)));
  return [...heroes, ...rest];
}
