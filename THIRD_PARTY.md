# Third-party components

ARRthistic is MIT-licensed. The installer also ships or bundles the components below.

## FFmpeg and FFprobe

- **What:** command-line tools used to probe media, make preview proxies, mix audio and mux the final MP4.
- **Build:** [FFmpeg-Builds/FFmpeg-Builds](https://github.com/FFmpeg-Builds/FFmpeg-Builds) (formerly BtbN/FFmpeg-Builds), `ffmpeg-n8.1-*-win64-lgpl-8.1`. This is the **LGPL** variant: it contains no GPL-only parts such as libx264.
- **Licence:** GNU Lesser General Public License v2.1 or later. See <https://ffmpeg.org/legal.html>.
- **Source:** FFmpeg source is at <https://github.com/FFmpeg/FFmpeg> (tag `n8.1`). The build scripts that produce these binaries are at <https://github.com/FFmpeg-Builds/FFmpeg-Builds>.
- **How it is used:** FFmpeg runs as a separate program (Tauri sidecar) and is not linked into ARRthistic. You can replace `ffmpeg.exe` and `ffprobe.exe` in the install folder with your own build.
- `scripts/ambil-ffmpeg.mjs` downloads the exact build used.

## Fonts

| Font | Licence | Source |
|---|---|---|
| Inter | SIL Open Font License 1.1 | <https://github.com/rsms/inter> |
| Cormorant Garamond (600) | SIL Open Font License 1.1 | <https://github.com/CatharsisFonts/Cormorant> |
| Anton (thumbnails) | SIL Open Font License 1.1 | <https://github.com/googlefonts/AntonFont> |
| Oswald 400/700 (thumbnails) | SIL Open Font License 1.1 | <https://github.com/googlefonts/OswaldFont> |
| Libre Caslon Condensed 400/400 italic/700 (thumbnails) | SIL Open Font License 1.1 | <https://github.com/impallari/Libre-Caslon-Condensed> |

The full licence texts are in `public/font/OFL-*.txt`. The thumbnail fonts are the Latin subsets from the @fontsource packages.

## AI models (thumbnail cut-out)

| Model | Shipped | Licence | Source |
|---|---|---|---|
| u2netp (frame scoring) | yes, `public/model/u2netp.onnx` | Apache-2.0 | [U-2-Net](https://github.com/xuebinqin/U-2-Net), ONNX export from [rembg](https://github.com/danielgatis/rembg) (MIT) |
| isnet-general-use ("Film / foto asli") | downloaded once on first use | Apache-2.0 | [DIS](https://github.com/xuebinqin/DIS), ONNX export from rembg |
| isnet-anime ("Anime / kartun") | downloaded once on first use | Apache-2.0 | [anime-segmentation](https://github.com/SkyTNT/anime-segmentation), ONNX export from rembg |

Credits and the full Apache 2.0 text are in `public/model/LISENSI.txt`, which ships with the app. Downloads come from the rembg GitHub release `v0.0.0`.

## JavaScript libraries (bundled)

| Library | Version | Licence | Use |
|---|---|---|---|
| [mediabunny](https://github.com/Vanilagy/mediabunny) | 1.66.8 | MPL-2.0 | reading and writing MP4 during export (WebCodecs) |
| [Svelte](https://github.com/sveltejs/svelte) | 5 | MIT | user interface |
| [@tauri-apps/api](https://github.com/tauri-apps/tauri) | 2 | Apache-2.0 OR MIT | calls into the Rust side |
| [fflate](https://github.com/101arrowz/fflate) | 0.8.4 | MIT | unzipping `.xlsx` shot lists |
| [@tauri-apps/plugin-dialog](https://github.com/tauri-apps/plugins-workspace) | 2 | MIT OR Apache-2.0 | open and save dialogs |
| [onnxruntime-web](https://github.com/microsoft/onnxruntime) | 1.23.2 | MIT | running the thumbnail AI models (WebGPU / WASM) |

mediabunny is used unmodified. Its source is available at the link above, as MPL-2.0 requires.

## gl-transitions

- **What:** 35 transition shaders in `efek/transisi/gl-*.efek`, taken from [gl-transitions](https://github.com/gl-transitions/gl-transitions). The same collection is used by editly, ffmpeg-gl-transition and other tools, and every transition in it is compiled and checked by that project's CI.
- **Licence:** MIT, Copyright (c) 2017-present gl-transitions contributors. The full text and the author of each transition are in `public/lisensi/gl-transitions-MIT.txt`, which ships with the app.
- **Changes:** each shader is wrapped in a small GLSL ES 3.00 header (`getFromColor`, `getToColor`, `progress`, `ratio`), and its parameters are fixed to their default values. The transition logic itself is unchanged. Each file names its author in a comment.
- **Not taken:** transitions under other licences (InvertedPageCurl, StereoViewer: BSD), ones that need extra textures (LumaWipe, DisplacementMap), ZoomInCircles (does not end on the second clip in 9:16) and CircleOpen (same as the built-in iris).

- BookFlip by hong (`gl-book-flip`, "Balik halaman buku")
- Bounce by Adrian Purser (`gl-bounce`, "Pantul")
- ButterflyWaveScrawler by mandubian (`gl-butterfly-wave-scrawler`, "Gelombang kupu-kupu")
- ColorPhase by gre (`gl-color-phase`, "Fase warna")
- CrazyParametricFun by mandubian (`gl-crazy-parametric-fun`, "Spiral parametrik")
- CrossWarp by Eke Péter (`gl-cross-warp`, "Lengkung silang")
- CrossZoom by rectalogic (`gl-cross-zoom`, "Zoom silang")
- Cube by gre (`gl-cube`, "Kubus 3D")
- DirectionalWarp by pschroen (`gl-directional-warp`, "Sapu melengkung")
- DoomMelt by Zeh Fernando (`gl-doom-melt`, "Meleleh")
- Doorway by gre (`gl-doorway`, "Pintu terbuka")
- DreamyZoom by Zeh Fernando (`gl-dreamy-zoom`, "Zoom mimpi")
- Dreamy by mikolalysenko (`gl-dreamy`, "Mimpi bergelombang")
- FadeGrayscale by gre (`gl-fade-grayscale`, "Pudar lewat hitam-putih")
- FilmBurn by Anastasia Dunbar (`gl-film-burn`, "Transisi film terbakar")
- GlitchMemories by Gunnar Roth (`gl-glitch-memories`, "Kenangan glitch")
- GridFlip by TimDonselaar (`gl-grid-flip`, "Balik kisi")
- HeartWipe by gre (`gl-heart-wipe`, "Sapu hati")
- Hexagonalize by Fernando Kuteken (`gl-hexagonalize`, "Heksagon")
- Kaleidoscope by nwoeanhinnogaehr (`gl-kaleidoscope`, "Kaleidoskop")
- Morph by paniq (`gl-morph`, "Morf")
- Mosaic by Xaychru (`gl-mosaic`, "Mozaik")
- PerlinDissolve by Rich Harris (`gl-perlin-dissolve`, "Larut noise")
- PolkaDotsCurtain by bobylito (`gl-polka-dots-curtain`, "Tirai polkadot")
- RotateScaleFade by Fernando Kuteken (`gl-rotate-scale-fade`, "Putar mengecil")
- SimpleZoom by 0gust1 (`gl-simple-zoom`, "Zoom masuk")
- Squeeze by gre (`gl-squeeze`, "Peras")
- Swap by gre (`gl-swap`, "Tukar kartu")
- Swirl by Sergey Kosarevsky (`gl-swirl`, "Pusaran")
- TvStatic by Brandon Anzaldi (`gl-tv-static`, "Transisi semut TV")
- UndulatingBurnOut by pthrasher (`gl-undulating-burn-out`, "Terbakar bergelombang")
- WaterDrop by Paweł Płóciennik (`gl-water-drop`, "Tetes air")
- Wind by gre (`gl-wind`, "Tertiup angin")
- WindowBlinds by Fabien Benetou (`gl-window-blinds`, "Kerai jendela")
- WindowSlices by gre (`gl-window-slices`, "Irisan jendela")

## t3mujinpack film looks

- **What:** all 51 film-emulation colour looks in `efek/warna/film-*.efek` (for example Portra 400, Velvia 50, Tri-X 400), taken from [t3mujinpack](https://github.com/t3mujinpack/t3mujinpack), a film-emulation pack for darktable.
- **Licence:** MIT, Copyright (c) 2017 João Almeida. The full text and the list of looks are in `public/lisensi/t3mujinpack-MIT.txt`, which ships with the app.
- **Changes:** the pack's HaldCLUT images were converted to 17×17×17 `.cube` LUTs. The grid was fitted to the whole HaldCLUT, so the average difference on real photos is about 1–2 of 255 levels.
- Film names are trademarks of their owners. The looks are emulations by the t3mujinpack authors.

## Kenney sound effects

- **What:** 63 sound effects in `public/suara/` (list and original pack of each in `src/suara/daftar-suara.json`), from Kenney's Interface Sounds, RPG Audio, Casino Audio, Sci-Fi Sounds and Music Jingles packs.
- **Licence:** CC0 1.0 (public domain dedication), as stated in each pack's License.txt. Credit is not required; it is given in the gallery and in `public/lisensi/kenney-CC0.txt`.
- **Changes:** start silence removed, peak set to −1 dBFS, re-encoded as Ogg Vorbis 48 kHz, Indonesian names.
- Two Kenney packs found in the same mirror (Digital SFX, UI SFX) were left out because their readme does not name CC0.

## Rust crates

Tauri 2, `tauri-plugin-shell`, `tauri-plugin-dialog`, `serde` and `serde_json`, all under MIT or Apache-2.0. The full dependency list is in `src-tauri/Cargo.lock`.

## Runtime

Microsoft Edge WebView2 Runtime is downloaded by the installer if Windows does not already have it. It is covered by Microsoft's own licence terms.
