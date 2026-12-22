# Changelog

## 0.1.0 — not released yet

First version.

### Editing
- Projects in 9:16 or 16:9 at 24, 25 or 30 fps, saved as `.arrt`.
- Import video, photos and audio by button or drag and drop. Phone video gets a 540p preview copy in the background.
- Timeline with Text, Effect, Overlay, Video 1, Video 2, Music and Narration rows. Drag, trim, split, delete, snap, close gaps, zoom, hide and mute rows.
- Add up to 6 extra video, audio and effect rows each, like tracks in other editors. Extra effect rows only change the rows below them and can be moved up or down. Removing a row can be undone.
- Effect and text blocks that overlap in time are stacked so each one stays visible and clickable.
- Clip settings: speed 0.25×–4×, volume, mute, fades, fit mode, blend mode, opacity, freeze frame, crop (up to 45 % per side).
- Copy and paste (Ctrl+C / Ctrl+V), duplicate (D), delete and close the gap (Shift+H), and timeline markers (N) that clips snap to.
- Music ducking: the Music row gets quieter while the Narration row plays, with smooth 0.3 s ramps. Same in preview and export.
- Export option to even out loudness to −14 LUFS (on by default).
- Save the frame at the playhead as a full-size PNG (F), for thumbnails.
- Replace a clip's file (R, or Ctrl + drag a file onto the clip). Position, length and settings stay.
- Keyboard shortcuts with Indonesian letters that fit a 60 % keyboard (no arrows, F-keys, Home or End needed): P split, H delete, A/U trim to playhead, B mute, T crop, G replace, R close gaps, `,` `.` step, `[` `]` start/end, Ctrl+K type an effect. Press ? for the list.
- Undo and redo for every change.
- Shotlist button: open an Excel `.xlsx` shot list (the sheet with an Effect column is picked) or paste a table from Word, Excel or Google Docs (CSV/TSV/TXT also work). Common Premiere Pro terms are translated (Lumetri preset, Noise, Transform Scale, Ken Burns, Gaussian Blur, Saturation, Dip to Black/White, Cross Dissolve, frame/second lengths), `TEKS:` and `KARTU BAB:` lines in the Visual column become text cards with the named font, size and colour, and the rest is matched with the Ctrl+K search. Results are shown green/yellow/red/grey for review, the same colour or texture effect across back-to-back shots becomes one block, and everything is placed as one undo step. A "transitions only" option adds the transitions after the footage is in.
- Placeholder pictures for shot lists without footage: when Video 1 is empty, each shot gets a colourful test picture (sky, skin, foliage, red and blue, a black-to-white grey scale) with the shot number, catalogue ID, time and Visual text, at the shot's exact length. Joins exist, so transitions are placed too, and effects can be judged in the preview. Swap each one for real footage with G; position, effects and transitions stay. Skipped transitions are now an info line, not a red error.
- More shot-list wording understood: `Lumetri: preset '…'` (with a colon), `Saturation turun ke 70`, `Lumetri Vignette lebih kuat`, `guncangan: …`/`camera shake`, `zoom ke …`, `Fade from black`, and `audio asli ON` (skipped, set in the clip panel). A `zoom ke …` note in a row that already has Ken Burns or Scale is skipped so the picture is not zoomed twice.
- Text position: drag a text in the preview (one undo step per drag), type X/Y in %, or use the six align buttons (left, centre, right, top, middle, bottom, 6 % from the edge). Reset puts it back where the style places it. A dashed box shows the selected text. Preview and export match.
- Typewriter sound: "⌨ + Bunyi mesin ketik" on a typewriter text makes one key click per letter, timed to the letters as they appear, and puts it on a Sound row as a WAV clip. Generated in the app, no sample files.
- Dramatic effects: cinema bars (slide in and out), impact frame (inverted ink, white or red flash with shake and punch zoom), speed lines around a point you pick, halftone dots, comic (ink outlines and flat colours), and duotone red, blue and gold.
- "+ Warna solid" in the Media panel: black, white, cream (#F3E3C3) or any colour becomes a reusable photo clip at the project size, for black screens and colour backgrounds on any video row.
- Text font per text block: Inter, Cormorant Garamond or your own `.ttf`/`.otf`/`.woff`/`.woff2` file (button or drag and drop), plus Bold and Italic. Font files are copied to the app data folder; a missing font on another PC falls back with a message.
- Clicking a clip or block on the timeline selects it and moves the playhead to that point. Dragging still moves it.
- Transitions go to the nearest join between two touching clips, however far the playhead is. With nothing selected, the video row with the closest join is used. If there is no join, the message says why (no clip, only one clip, or a gap).
- Media panel: items are grouped into Video, Pictures, Sound and Shot placeholders (folded by default); click a group title to fold it. Delete an item with ✕; if clips use it, the app asks first and removes those clips too (undo brings everything back).
- Fill a shot by dropping footage on its placeholder, from the Media panel or from another video row. Footage longer than the shot is cut to the shot (from 0 s, or the part you already trimmed); shorter footage fills the start and the rest stays a placeholder for a second clip. The dragged clip moves instead of landing somewhere else. Alt + drag a clip slides the footage inside it without moving it.
- Clip size and position (like Scale/Position in Premiere): zoom a clip 10–400 % and move it, per clip. Drag the picture in the preview (one undo step per drag), Ctrl + mouse wheel or touchpad pinch to zoom around the cursor, or type Zoom and X/Y in the clip panel. A dashed box shows the picture's edges. Preview and export match; resized clips export with 2× supersampling.
- Copy effects: 📋 Salin efek (Ctrl+Shift+C) copies a clip's settings (including size and position) and the effect blocks above it; 📌 Tempel efek (Ctrl+Shift+V) applies them to the selected clips, with the blocks fitted to each clip. An identical effect that already covers the clip is not added twice.
- Adjustable workspace: drag a panel's title onto another panel to swap them, drag the dividers to resize, hide the Media or Settings panel, and reset from the Layout menu. The layout is saved automatically.

### Phone (Android)
- Android APK (arm64, Android 8+), built by CI. Same editor as on the laptop; projects move between laptop and phone through a synced folder (Syncthing).
- "📱 HP" on the laptop gathers a project into one folder: original files in `bahan/`, preview copies, waveforms and backups in `.arrthistic/`. Choose move or copy.
- On the phone: in-app folder browser for opening and saving (Phone memory, Camera, Download, Movies), add videos and photos from the gallery (copied to `dari-hp/`; the laptop re-reads them with ffprobe), touch layout with preview on top, timeline below and Media/Settings as bottom sheets, pinch to zoom the timeline, long-press a clip for a menu, 44 px touch targets.
- Roomier phone editor: slim top bar (close, name, undo/redo, save), play button and time on the preview, only Video 1 and rows with content shown, and one bottom tool row that changes with the selection (Media, Text, Effects, Transitions, Audio, More; or Split, Delete, Duplicate, Speed, Volume, Size, Effects, Adjust, Done) with small slider panels. Tap ＋ on a media item to place it at the playhead.
- Pinch zooms only the timeline or the selected clip in the preview, never the whole app.
- Landscape layout for phones held sideways (preview left, timeline right, tabs as a side rail, side sheets), icon-only top bar, no keyboard-shortcut hints on touch, full-screen effect gallery. The app ignores the system font size and keeps clear of the status bar, navigation bar, camera cut-out and keyboard.
- Export, thumbnails, voice clean-up, freeze frame and AI stay on the laptop and say so.
- Media that has not synced yet shows "⏳ menunggu sinkron"; the phone plays the 540p copy when the original is not there.
- "Open on another device" lock with read-only mode, take-over after 10 minutes, a choice of version when Syncthing reports a conflict, and up to 20 automatic backups.
- Project files keep relative paths on both Windows and Android.

### Thumbnails
- New "Buat thumbnail" card on the start screen opens a separate thumbnail maker (1280 × 720). It does not touch the video project.
- Six templates in one hand-made family (Esai, Sinema, Terang, Dibalik, Satu kata, Kutipan): torn paper collage, film grain, serif and condensed titles. Fonts and colours are fixed per template so the look stays recognisable.
- You write the title yourself. Move the text block by dragging it, align it left, centre or right, and make it 60–160 % of its size. Long titles shrink to fit instead of running off the picture.
- Add your own picture, or "Cari frame terbaik": pick a video and get the 6 best frames (sharp, not too dark or bright, a clear subject in the middle, at least 3 s apart). The chosen frame is taken again at full size.
- "✂ Potong tokoh" cuts the person out of the background with AI that runs on the laptop, no account and no upload. Choose Anime / kartun or Film / foto asli. The model (about 175 MB) is downloaded once and kept in the app data folder; the download shows progress and can be cancelled, and an interrupted download leaves nothing behind.
- Brush to fix the cut-out: Hapus or Kembalikan, 10–120 px. Removed parts are shown faintly while brushing.
- Move, zoom and flip the photo. Undo and redo (Ctrl+Z / Ctrl+Y) for every change, including each brush stroke.
- Saved automatically. "Thumbnail terakhir" on the start screen shows a small picture of each one; delete asks first.
- "Simpan gambar" writes a PNG, or a JPG at 92 % when the PNG is over YouTube's 2 MB limit (or when you name the file .jpg).

### Start screen and logo
- New logo: the letters A and R joined into an arrow that ends in a play button, in an orange-to-purple gradient. Used for the app icon, installer, window and README.
- Redesigned start screen with large cards for New project, Open project and Check laptop.
- "Recent projects" list (up to 6) to reopen a project in one click. Removing an entry never deletes the file.
- New project form uses picture cards for 9:16 and 16:9.

### Effects
- Sound tab in the gallery: 63 sound effects from Kenney (CC0) in seven groups (whooshes, clicks and pops, dings, booms, funny and glitch, everyday objects, jingles). Listen with ▶, click to place one at the playhead. It goes to the first free extra Sound row, or a new one, never to Narration or Music, so music ducking is not triggered. Placing a new row and its sound is one undo step.
- Clean up audio per clip (Off, Light, Strong): reduces steady hiss, hum and background noise. A cleaned copy is made in the background so the preview sounds the same as the export.
- 227 built-in effects: 23 motion, 87 colour, 25 texture and film, 13 focus and blur, 62 transitions, 17 text styles.
- 35 of the transitions come from gl-transitions (MIT), a shader collection also used by editly and ffmpeg-gl-transition, with every transition checked by its CI. Examples: 3D cube, page flip, water drop, glitch, swirl, film burn, TV static. Each one was also checked here to start on clip A and end on clip B in both 9:16 and 16:9. Authors are listed in THIRD_PARTY.md.
- Colour correction now matches Lumetri's Basic Correction: Highlights, Shadows, Whites, Blacks and Vibrance were added next to Temperature, Tint, Exposure, Contrast and Saturation. Exposure goes to ±4 stops and Contrast down to −100. Search `lumetri` to find it. Projects that already use it look the same, because the new sliders start at 0.
- 51 film looks from t3mujinpack (MIT), the whole film-emulation pack for darktable: 12 black-and-white (Tri-X, HP5, Acros…), 24 colour negative (Portra, Ektar, Gold, Superia…) and 15 slide films (Velvia, Provia, Kodachrome…). Search by film name, for example `portra` or `velvia`. Each has a Strength slider.
- Effects sit on their own row and apply to everything below them.
- "Type an effect" search (Ctrl+K) with typo tolerance and synonyms.
- Gallery with animated previews, tabs, search and favourites.
- Install `.efek` and `.cube` files; save tweaked effects as your own.

### Safety
- Autosave 2 seconds after each change, plus a recovery copy after a crash.
- Missing media is marked and can be relinked.

### Export
- Choose the output size when exporting: 720p, 1080p (default) or 4K. 4K is offered only when the laptop can encode it.
- MP4 (H.264 + AAC) at 1080p, rendered with the same engine as the preview.
- Quality setting: High (default, 20 Mbps at 1080p, up to 80 Mbps at 4K) or Standard (12 Mbps).
- Colours are mixed in 16-bit float between effects and dithered when rounded to 8-bit, so smooth gradients do not band. Effects still see values clamped to 0–1, as before.
- Frames are converted to YUV with the BT.709 formula by the app itself and the file is labelled BT.709 (TV range). Before, the label said sRGB, which some players read wrongly.
- Downscaled video and photos are averaged over the whole source area (no shimmering on fine detail); upscaled ones use bicubic.
- Audio is exported as AAC 256 kbps (was 192 kbps).
- Projects that use a motion effect (zoom, pan, rotate) are rendered at 2× and scaled down when exporting up to 1080p, so zooming in keeps the detail of the original file.
- Blur, motion blur, zoom blur, focus, tilt-shift and the blur transition now take samples every pixel (or rotate them per pixel), so large radii no longer show doubled edges.
- Fixed: saving a frame as PNG (F) gave a black image in the previous build.
- HDR video from phones (PQ or HLG) is tone-mapped to SDR BT.709 when imported. If the FFmpeg build has no zscale filter, it falls back to the old conversion.
