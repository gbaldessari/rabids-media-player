# R.A.B.I.D.S Media Player

![R.A.B.I.D.S Media Player logo](src-tauri/icons/128x128.png)

Local image, video and audio player for Windows. No account and no server of its own.

![GPL v3 license](https://img.shields.io/badge/license-GPL_v3-7C5CFF)
![Windows](https://img.shields.io/badge/platform-Windows-2F6FEB)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB)
![React](https://img.shields.io/badge/React-19-61DAFB)

## Features

| Action | What it does |
| --- | --- |
| View | Opens an image, a video, or an audio file and steps through the other media in the same folder. |
| Zoom | Fits the window, shows actual size, or zooms toward the pointer, up to 32×. Images only. |
| Rotate | Turns the picture left or right on screen. The file stays as it was. |
| Crop and resize | Writes a new size or a cut rectangle. The original file is replaced, or a copy is saved beside it. |
| Trim | Keeps a time range of a video or an audio file. Needs ffmpeg on PATH. |
| Save frame | Writes the current video frame as a PNG next to the video. Needs ffmpeg. |
| Copy | Puts the picture on the clipboard, or copies the file path. |
| Set as | Sets an image as the desktop background or the lock screen. Hidden for video and audio. |
| Delete | Removes the file from the disk after a confirmation. |
| Playback | Plays, pauses, seeks, and changes the volume of a video or an audio file. |

Images: png, jpg, jpeg, jpe, jfif, gif, webp, bmp, svg, avif, ico.
Video: mp4, m4v, webm, mov.
Audio: mp3, wav, m4a, aac, flac, ogg, opus.

The installer associates the image extensions with the app. A video or an audio file opens from **Open**, or by dropping the file on the window.

## Install

There is no release yet. Build the app from source: see [Build from source](#build-from-source).

Windows 10 or 11, 64-bit. The window uses WebView2, which Windows 11 already includes. On Windows 10 the installer downloads it if it is missing.

## Using the viewer

1. **Open** (Ctrl+O), or drop a file on the window. With no file open, the window shows the logo and "Arrastra un archivo". Opening one file also lists the other images, videos, and audio files in that folder. The order is by name, and the numbers inside a name are compared as numbers.
2. The arrows move to the previous and the next file. The count in the bar shows the position in the folder.
3. On an image, the wheel zooms toward the pointer. Dragging moves the picture when it is larger than the window. **Fit** (0) fits the window. The percent button (1) is actual size. **Rotate left** and **Rotate right** change the view and do not rewrite the file.
4. On a video or an audio file the bar shows play, the time, a seek slider, and the volume. An audio file shows a note icon and the file name. Space pauses or resumes.

**More options** holds **Resize** and **Crop** for images, **Trim video** or **Trim audio** and **Save frame** for video, **Trim audio** for audio, plus **Delete** and **Settings**.

**Resize** takes a width and a height, up to 16000 px on a side. **Keep proportions** stays on unless it is turned off. The format can be png, jpg, webp, bmp, gif, or ico. **Crop** takes a rectangle, free or locked to 1:1, 4:3, 3:4, 3:2, 16:9, or 9:16. Both replace the file. **Save as a copy** keeps the original and writes `name (1).ext` next to it when that name is free. An animated GIF is saved as a single frame. svg and avif can be viewed; crop, resize, and **Copy** read png, jpg, gif, webp, bmp, and ico.

**Trim** opens a timeline. A video shows a preview and a strip of 12 frames. An audio file shows the timeline without frames. Drag the start and end handles, click the track to move the playhead, or type a time as `m:ss.s`. **Mark start** (I) and **Mark end** (O) use the playhead. Space plays the selected range and stops at the end. The shortest kept piece is 0.1 s. The format list is mp4, webm, and mov for a video, plus mp3, m4a, wav, flac, and ogg. An audio file can be saved as one of those audio formats. The same format copies the streams, so the start lands on the previous keyframe. Another format encodes again: the cut matches the handles and takes longer. **Save as a copy** keeps the original. With the copy off and a different extension, the new file replaces the old one. **Save frame** pauses the video and writes `name (1).png` beside it, then the picture joins the folder list.

Right-click the picture for **Copy**, **Delete**, and **Copy path**. On an image the menu also has **Set as** (**Lock screen** or **Background**).

| Key | Action |
| --- | --- |
| Ctrl+O | Open. |
| Left arrow, Page Up, Shift+Space | Previous file. |
| Right arrow, Page Down, Space | Next file. On a video or an audio file, Space pauses or resumes. |
| Home, End | First and last file in the folder. |
| +, − | Zoom in and out. |
| 0 | Fit the window. |
| 1 | Actual size. |
| Delete | Ask before deleting the file. |
| F11 | Full screen. |
| Escape | Closes the open dialog, or leaves full screen. |

While the trim dialog is open, Space plays the selection, I and O mark the start and the end, and the arrow keys on a focused handle move that edge by 0.1 s (1 s with Shift). The viewer shortcuts stay off until the dialog closes.

### Settings

- **Theme**: system, light, or dark. System follows Windows.
- **Language**: system, Spanish, English, French, Portuguese, German, Italian, Dutch, Arabic, Chinese (simplified), Japanese, Korean, Russian, Hindi, Turkish, or Polish. System follows Windows, and a Windows language the app does not have falls back to English. In Arabic the interface runs right to left.
- **Pointer**: turns the pointer trail on or off, and sets the pointer size or follows Windows.

`F11` makes the window full screen.

## Pointer and right-click menu

The app draws its own pointer, in yellow with a red and cyan offset. It changes with the action: arrow, hand on buttons, an open hand and a fist while the picture is moved, and a horizontal double arrow on the trim handles.

Moving the pointer leaves a short trail in shifting colors. It can be turned off in Settings. The size runs from 16 px to 160 px, or it follows the Windows pointer size.

The right-click menu is the viewer's own: **Copy**, **Delete**, **Copy path**, and **Set as** on an image.

## Data and privacy

| What | Where |
| --- | --- |
| Theme, language, trail, and pointer size | App storage of WebView2, in `%LOCALAPPDATA%\com.rabids.photos`. |
| Window position and size | `window.json` in that same folder. |
| Images, videos, and audio | The folder that was opened. The app does not copy them into its own storage. Trim and **Save frame** write the new file in that folder. |

Nothing is uploaded. Uninstalling from Windows Settings > Apps removes the program. The folder `%LOCALAPPDATA%\com.rabids.photos` can stay; delete it to remove the saved settings.

## Build from source

### Tools

- [Bun](https://bun.sh), with the PowerShell installer published on bun.sh.
- Rust, from [rustup](https://rustup.rs), with the MSVC toolchain. The linker comes from the Visual Studio Build Tools, workload "Desktop development with C++".
- WebView2. Windows 11 already includes it.
- [ffmpeg](https://ffmpeg.org) on PATH, for trim and **Save frame**. Viewing a file does not need it.

In the repository:

```powershell
bun install
```

### Run and test

```powershell
bun run tauri dev
```

```powershell
bun src/services/photos/view.test.ts
cd src-tauri
cargo test
```

`bun run tauri build` produces the MSI and the NSIS installer in `src-tauri/target/release/bundle/`. The installer is not signed, so Windows SmartScreen can show "Windows protected your PC". Choose **More info**, then **Run anyway**.

Icons come from `src-tauri/icons/icon.png`.

### How it is built

The window is WebView2. The React and TypeScript interface asks for work through Tauri commands. Rust lists the folder, crops and resizes, copies to the clipboard, and sets the Windows background and lock screen. Trim and **Save frame** run ffmpeg and do not ship a copy of it.

`main` calls `run`. `start_app` in `src-tauri/src/lib.rs` opens the window and shows it if the interface never does.

| Folder | What is there |
| --- | --- |
| `src/pages/viewer/` | The viewer, crop, resize, trim, and settings. |
| `src/services/photos/` | Zoom, crop math, and the calls into Rust. |
| `src/commons/` | Shell styles, language, theme, and the pointer. |
| `src-tauri/src/` | Folder listing, image writes, clipboard, wallpaper, and the window. Each one is its own module. |

## References

External projects this app calls or links.

| Project | Where |
| --- | --- |
| [WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) | The browser engine inside the window. |
| [Tauri](https://github.com/tauri-apps/tauri) | Window, commands, dialogs, and the installer. |
| [React](https://github.com/facebook/react) | Interface. |
| [Vite](https://github.com/vitejs/vite) | Dev server and the frontend build. |
| [Bun](https://github.com/oven-sh/bun) | Package install and the scripts. |
| [Lucide](https://github.com/lucide-icons/lucide) | Icons. |
| [image](https://github.com/image-rs/image) | Decode, crop, and resize. |
| [arboard](https://github.com/1Password/arboard) | Clipboard. |
| [windows-rs](https://github.com/microsoft/windows-rs) | Wallpaper, lock screen, and the pointer size. |
| [FFmpeg](https://ffmpeg.org) | Trim and the saved frame. Installed separately and called from PATH. |
| [Share Tech Mono](https://github.com/google/fonts/tree/main/ofl/sharetechmono) | Interface font. Carrois Type Design, SIL OFL. |
| [Rajdhani](https://github.com/itfoundry/rajdhani) | Interface font. Indian Type Foundry, SIL OFL. |

## License

Free software under the [GNU GPL v3](LICENSE), version 3 only. You can use, study, modify, and share it. Anyone who distributes a modified version must publish the source code under the same license.

Copyright © 2026 Giacomo Baldessari.
