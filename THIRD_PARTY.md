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

The full licence texts are in `public/font/OFL-Inter.txt` and `public/font/OFL-CormorantGaramond.txt`.

## JavaScript libraries (bundled)

| Library | Version | Licence | Use |
|---|---|---|---|
| [mediabunny](https://github.com/Vanilagy/mediabunny) | 1.66.8 | MPL-2.0 | reading and writing MP4 during export (WebCodecs) |
| [Svelte](https://github.com/sveltejs/svelte) | 5 | MIT | user interface |
| [@tauri-apps/api](https://github.com/tauri-apps/tauri) | 2 | Apache-2.0 OR MIT | calls into the Rust side |
| [@tauri-apps/plugin-dialog](https://github.com/tauri-apps/plugins-workspace) | 2 | MIT OR Apache-2.0 | open and save dialogs |

mediabunny is used unmodified. Its source is available at the link above, as MPL-2.0 requires.

## Rust crates

Tauri 2, `tauri-plugin-shell`, `tauri-plugin-dialog`, `serde` and `serde_json`, all under MIT or Apache-2.0. The full dependency list is in `src-tauri/Cargo.lock`.

## Runtime

Microsoft Edge WebView2 Runtime is downloaded by the installer if Windows does not already have it. It is covered by Microsoft's own licence terms.
