<img src="docs/logo.svg" alt="ARRthistic logo" width="96" />

# ARRthistic

Made by **Yudis Jalu Wicaksono** ([@YuuArr](https://github.com/YuuArr)).

A lightweight video editor for Windows, built for beginners who make short story videos (Shorts, Reels, TikTok and long 16:9 videos). The interface is in Indonesian.

![ARRthistic editor with two clips, a colour effect and a text block on the timeline](docs/gambar/editor.png)

<!-- Demo GIF: recorded by the maintainer with stock footage, added before the v0.1.0 release. -->

## The problem

I edit narrated story videos on a mid-range laptop (Core i5-11300H, Iris Xe, 8 GB RAM). Professional editors felt heavy on it, and applying the same "look" to many clips took too many clicks. Free mobile editors were easy, but they lock effects inside their own apps.

## What ARRthistic does

- **Effects live on their own layer.** An effect is a block on the *Efek* row above your clips. Stretch it, and everything under it gets the effect. You never need to copy effects from clip to clip. Need more layers? Add extra video, audio or effect rows (up to 6 of each); an extra effect row only changes the rows below it.
- **Type to find an effect.** Press `Ctrl+K` and type in Indonesian or English (`zoom pelan`, `warm`, `glitch`). Search allows typos and synonyms. Press Enter to apply.
- **227 built-in effects** in six groups, each with an animated preview in the gallery:

  | Group | Count | Examples |
  |---|---|---|
  | Motion | 23 | slow zoom, Ken Burns, punch-in, shake, handheld, anime-style impact frame |
  | Colour | 87 | warm moody, teal-orange, sepia, bleach bypass, duotone, colour correction, plus 51 film looks from [t3mujinpack](https://github.com/t3mujinpack/t3mujinpack) (MIT): Portra, Velvia, Tri-X |
  | Texture & film | 25 | film grain, VHS, glitch, light leaks, rain, snow, bokeh, speed lines, halftone, comic |
  | Focus & blur | 13 | blur, tilt-shift, vignette, zoom blur, sharpen, cinema bars |
  | Transitions | 62 | dissolve, push, wipe, iris, paper tear, clock wipe, plus 35 from [gl-transitions](https://github.com/gl-transitions/gl-transitions) (MIT): 3D cube, page flip, water drop, swirl, film burn |
  | Text | 17 | dramatic centre text, typewriter (with optional key-click sound), chapter card, lower third. Drag any text in the preview or use the align buttons |

- **63 sound effects** (whooshes, pops, dings, booms, glitches, jingles) from Kenney, CC0. Press ▶ in the gallery's Sound tab to listen, click to drop it at the playhead on its own Sound row.
- **From shot list to timeline.** Open your Excel shot list (or paste the table) and the effects, transitions and text cards are placed at the right times in one step. It understands common Premiere Pro wording such as `Lumetri preset 'Warm'`, `Transform Scale 100→104%` and `Dip to Black 12 frame`. No AI or internet needed. No footage yet? Each shot gets a labelled test picture so you can judge the effects first, then drop the real clip onto it (or press `G`). Copy a clip's effects to the next clip with `Ctrl+Shift+C` / `Ctrl+Shift+V`.
- **Black screens and solid colours.** *+ Warna solid* in the Media panel makes a black, white, cream or any-colour clip you can reuse on any video row.
- **Any font for text.** Each text block can use Inter, Cormorant Garamond or your own `.ttf`/`.otf`/`.woff2` file, with Bold and Italic buttons.
- **Effects are small files, not code.** A `.efek` file is JSON with a GLSL shader, a recipe that stacks other effects, a text style, or a colour LUT. Install one by dropping it on the window. `.cube` LUTs from other tools also work. See [docs/format-efek.md](docs/format-efek.md).
- **Save your own look.** Tweak an effect, then click *Simpan sebagai efek saya* to keep it.
- **The everyday tools are one key away.** Shortcut letters come from Indonesian words and fit a 60 % keyboard: split (`P`, *potong*), trim to the playhead (`A`/`U`, *awal*/*ujung*), mute (`B`, *bisu*), crop (`T`, *tepi*), replace a clip's file (`G`, *ganti*). Press `?` in the app for the full list.
- **Made for narrated videos.** Music ducks automatically under narration, export can even out loudness to −14 LUFS, and `F` saves the current frame as a full-size PNG thumbnail.
- **Thumbnails in the same app.** *Buat thumbnail* on the start screen opens a separate 1280 × 720 maker with six templates in one recognisable style. You write the title; drag, align and resize it. Add a picture or let it pick the 6 best frames from a video, then cut the person out of the background with AI that runs on the laptop (ONNX models in the browser engine, WebGPU when available). A brush fixes the edges.
- **Safe by default.** The app saves 2 seconds after every change and keeps a recovery copy. If a media file moves, it is marked red and you can relink it.
- **Preview matches export.** Both use the same WebGL2 renderer. Export renders every frame at full size, encodes H.264 with WebCodecs (on the GPU when available), and mixes the audio with FFmpeg.

## How it works

```mermaid
flowchart LR
  subgraph WebView2["WebView2 (Svelte 5 + TypeScript)"]
    UI[Editor UI] --> Model[Project model<br/>pure, undoable commands]
    Model --> Plan[Frame plan<br/>pure]
    Plan --> GL[WebGL2 compositor<br/>shaders, LUTs, text]
    GL --> Preview[Preview 540p<br/>from proxy video]
    GL --> Encode[Export 1080p<br/>WebCodecs H.264 via mediabunny]
  end
  subgraph Rust["Tauri 2 (Rust)"]
    Files[Atomic save, recovery,<br/>effect folder, cache]
    Sidecar[FFmpeg / FFprobe sidecar]
  end
  UI <--> Files
  UI --> Sidecar
  Sidecar -->|probe, proxy, audio mix, mux| UI
  Encode -->|streamed MP4 chunks| Files
```

More detail in [docs/arsitektur.md](docs/arsitektur.md).

## Technical decisions

| Decision | Why |
|---|---|
| **Tauri 2 instead of Electron** | It uses the WebView2 already in Windows, so the installer is small and idle RAM stays low on an 8 GB laptop. |
| **One WebGL2 renderer for preview and export** | What you see is what you export. Every effect is tested once, in one place. |
| **Effects as data (`.efek` JSON + GLSL), never JavaScript** | Shared effects cannot run code on your machine. Files are validated strictly, limited to 256 KB, and shaders are compiled before install. |
| **Proxy video for preview** | Phone footage (HEVC, 4K) is converted in the background to a small 540p H.264 copy, so the timeline stays smooth. Export always reads the original file. |
| **FFmpeg as a sidecar** | It probes files, makes proxies and handles audio. The LGPL build keeps the licence simple. Video encoding runs in WebCodecs, using the GPU encoder when the laptop has one. |
| **On-device AI with onnxruntime-web** | Cutting out a person runs in the app's own WebView (WebGPU, or WASM on the CPU), so pictures never leave the laptop and no account or API key is needed. The large model is downloaded once by Rust, which checks its size before keeping it; the small frame-scoring model ships with the app. |
| **Same code on Android, sync by folder** | The phone app is the same Svelte editor built with Tauri Android. Projects travel as a plain folder through Syncthing (no account, no cloud). The phone edits against the 540p copies and leaves export, which needs FFmpeg, to the laptop. A lock file, automatic backups and a conflict picker keep two devices from silently overwriting each other. |
| **Deterministic randomness** | Grain, glitch and dust use the frame number and a seed, so preview and export match exactly. |

## Install

1. Download `ARRthistic_x.y.z_x64-setup.exe` from [Releases](https://github.com/YuuArr/ARRthistic/releases).
2. Windows SmartScreen will warn you because the installer is not signed. Click **More info**, then **Run anyway**.
3. The installer adds WebView2 if your Windows does not have it.

A Windows guide in Indonesian is in [docs/panduan.md](docs/panduan.md).

**Android (companion):** download `ARRthistic_x.y.z_android.apk` from [Releases](https://github.com/YuuArr/ARRthistic/releases) and sideload it. Projects move between laptop and phone through a Syncthing folder; export stays on the laptop. See chapter 12 of the guide.

## Build from source

Requires Node 22, Rust stable and, on Windows, the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
npm ci
```

```bash
npm run ffmpeg
```

```bash
npx tauri dev
```

Android APK (needs the Android SDK, NDK 27 and `rustup target add aarch64-linux-android`):

```bash
npx tauri android build --apk --target aarch64
```

`npm run ffmpeg` downloads the LGPL FFmpeg 8.1 build from FFmpeg-Builds (formerly BtbN) on Windows, or links the system `ffmpeg` on Linux.

## Tests

```bash
npm run lint && npm run check && npm test && npm run test:gl
```

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```

- **Unit (Vitest):** timeline commands and undo, frame planning, effect validation, search, save and recovery, export flow with fake tools.
- **Render (Playwright + SwiftShader):** every built-in effect is rendered and checked. Golden tests check, for example, that zoom keeps the centre fixed, that no motion effect shows black edges, that grain keeps average brightness, and that every transition starts exactly on the left clip and ends exactly on the right one.
- **UI (Playwright):** the app runs in the browser against a fake backend, covering import, drag and drop, trimming, the gallery, recovery and export.
- CI runs all of this on every push and builds the Windows installer.

A manual test checklist for a real laptop is in [docs/uji-manual.md](docs/uji-manual.md).

## Limitations

- Windows 10/11, plus an Android companion app (no export on the phone). Output is MP4 (H.264 + AAC) at 1080p, 24/25/30 fps, in 9:16 or 16:9.
- Animated effect values (start → end) come from the effect itself. There is no keyframe editor.
- Audio tools are limited to volume, fades, mute, clean-up and ducking. There is no EQ or reverb.
- Cutting a person out of a thumbnail needs a one-time download of about 175 MB per model. Without WebGPU it runs on the CPU and takes longer (roughly 10–30 s per picture).
- The installer is not code-signed.

## Licence

MIT. Third-party components (FFmpeg, fonts, mediabunny) are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
