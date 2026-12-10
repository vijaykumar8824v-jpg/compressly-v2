# Compressly 2.0

Free, browser-side video and audio tools built with React, Vite and FFmpeg.wasm.

## Included
- Video compression: 1080p, 720p, 480p, original resolution
- Best-effort target file size (iterative CRF adjustment)
- Video format conversion: MP4 and WebM (codec support depends on the FFmpeg core build)
- Audio conversion: MP3, WAV, AAC
- Video/audio trimming by start time and duration
- Video to GIF (up to 15 seconds)
- Social resizing presets: YouTube 1080p, Shorts, Instagram Reels, TikTok, square, 720p landscape
- Custom dimensions
- Batch processing and ZIP download
- Local metadata-only history
- Dark mode
- Mobile responsive layout

## Requirements
- Node.js 18 or newer
- Modern Chrome, Edge, Firefox or Safari
- Internet access on first launch to fetch FFmpeg WebAssembly core files from jsDelivr

## Run on PC
1. Extract the project.
2. Open a terminal in the `compressly-v2` folder.
3. Run `npm install`
4. Run `npm run dev`
5. Open the local URL printed by Vite (usually http://localhost:5173).

## Run on Android (no laptop)
1. Create a GitHub account and a new repository.
2. Upload the *contents* of this project folder (not the ZIP archive).
3. Open the repository on GitHub mobile web.
4. Tap **Code → Codespaces → Create codespace on main**.
5. In the Codespaces terminal run:
   ```bash
   npm install
   npm run dev -- --host 0.0.0.0
   ```
6. In the Ports tab, make port 5173 public or open it in the browser using the forwarded-port link.

## Free hosting with Cloudflare Pages
1. Push the project to GitHub.
2. In Cloudflare Pages create a project and connect the repository.
3. Framework preset: Vite.
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Deploy.

## Important limitations
- All processing is local in the browser; selected files are not uploaded to a Compressly backend.
- The first FFmpeg engine load downloads WebAssembly assets from jsDelivr.
- Large files can exceed mobile RAM or browser limits. Process short/small clips on phones.
- Batch processing is sequential to reduce memory pressure.
- Target file size is best-effort, not guaranteed; the encoder cannot promise an exact size.
- Browser-side codecs depend on the FFmpeg core build. Some source formats or output codecs may fail.
- GIFs can be much larger than source clips. The tool limits GIF conversion to 15 seconds.
- Compression history stores metadata only, not the media or output files. Refreshing the page clears in-memory download results.
- This is a client-side utility, not a hosted transcoding service.
