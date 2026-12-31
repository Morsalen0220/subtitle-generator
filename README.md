# Subtitle.cv — Free AI Subtitle Generator & Animated Caption Studio

100% client-side (zero-backend) AI subtitle generator and animated caption editor built with **TinyASR WebAssembly**, **HTML5 Canvas 2D**, and **WebCodecs (`mp4-muxer`)**.

- **Website:** https://subtitle.cv/
- **Privacy First:** Audio extraction, AI transcription, animation rendering, and MP4/WebM/SRT export all run locally in the browser — files never leave the user's device.
- **On-Demand AI Models:** Zero WASM/model bytes downloaded on initial page load; English (`en-ru-uk.tzf.gz`) or Bengali (`bn.tzf.gz`) models download once on demand and cache in the browser Cache API.
- **100 Animated Presets (38 Motion Engines):** Hormozi Spring Pop, Coral Duo Box, Hollow Neon Pill, Die-Cut Sticker, RGB Glitch Split, Karaoke Liquid Sweep, Camera Focus, Trailer Frame, and more.
- **Flexible Exports:** Full HD 30/60 FPS `.MP4` (Standard / High / Ultra), Transparent `.WebM` (VP9 Alpha), Green Screen `.MP4` (Premiere Pro Ultra Key), Universal `.WebM`, and UTF-8 `.SRT` / `.VTT` / `.JSON`.
- **Import Support:** MP4, WebM, MOV, MP3, WAV, plus `.SRT`, `.VTT`, `.ASS`, `.SSA`, and `.JSON` subtitle files.

## Local Development

Run the included COOP/COEP-enabled static dev server:

```bash
python serve.py 8765
```

Then open `http://127.0.0.1:8765/`.

## Deployment

Every file in the repository is under 18 MiB (models are transparently chunked and reassembled in-browser), enabling zero-config unlimited-bandwidth static deployment on **Cloudflare Pages** (`_headers`), **Vercel** (`vercel.json`), **Netlify** (`_headers`), or **GitHub Pages** (`sw.js`).
