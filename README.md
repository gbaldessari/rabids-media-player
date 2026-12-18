# R.A.B.I.D.S Photos

![R.A.B.I.D.S Photos logo](src-tauri/icons/128x128.png)

Local image and video viewer for Windows. No account and no server of its own.

![GPL v3 license](https://img.shields.io/badge/license-GPL_v3-7C5CFF)
![Windows](https://img.shields.io/badge/platform-Windows-2F6FEB)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB)
![React](https://img.shields.io/badge/React-19-61DAFB)

## Features

| Action | What it does |
| --- | --- |
| View | Opens an image or a video and steps through the other files in the same folder. |
| Zoom | Fits the window, shows actual size, or zooms toward the pointer, up to 32×. |
| Rotate | Turns the picture left or right on screen. The file stays as it was. |
| Crop and resize | Writes a new size or a cut rectangle. The original file is replaced, or a copy is saved beside it. |
| Copy | Puts the picture on the clipboard, or copies the file path. |
| Set as | Sets the file as the desktop background or the lock screen. |
| Delete | Removes the file from the disk after a confirmation. |
| Video | Plays, pauses, seeks, and changes the volume. |

Images: png, jpg, jpeg, jpe, jfif, gif, webp, bmp, svg, avif, ico.
Video: mp4, m4v, webm, mov.

The installer associates the image extensions with the app. A video opens from **Open**, or by dropping the file on the window.

## Install

There is no release yet. Build the app from source: see [Build from source](#build-from-source).

Windows 10 or 11, 64-bit. The window uses WebView2, which Windows 11 already includes. On Windows 10 the installer downloads it if it is missing.

## Using the viewer

1. **Open** (Ctrl+O), or drop a file on the window. Opening one file also lists the other images and videos in that folder. The order is by name, and the numbers inside a name are compared as numbers.
2. The arrows move to the previous and the next file. The count in the bar shows the position in the folder.
3. The wheel zooms toward the pointer. Dragging moves the picture when it is larger than the window. **Fit** (0) fits the window. The percent button (1) is actual size.
4. **Rotate left** and **Rotate right** change the view. They do not rewrite the file.
5. **More options** holds **Resize**, **Crop**, **Delete**, and **Settings**.

**Resize** takes a width and a height, up to 16000 px on a side. **Keep proportions** stays on unless it is turned off. The format can be png, jpg, webp, bmp, gif, or ico. **Crop** takes a rectangle, free or locked to 1:1, 4:3, 3:4, 3:2, 16:9, or 9:16. Both replace the file. **Save as a copy** keeps the original and writes `name (2).ext` next to it when that name is free. An animated GIF is saved as a single frame. svg and avif can be viewed; crop, resize, and **Copy** read png, jpg, gif, webp, bmp, and ico.

Right-click the picture for **Copy**, **Delete**, **Copy path**, and **Set as** (**Lock screen** or **Background**).

On a video the bar shows play, the time, a seek slider, and the volume. Space pauses or resumes.

| Key | Action |
| --- | --- |
| Ctrl+O | Open. |
| Left arrow, Page Up, Shift+Space | Previous file. |
| Right arrow, Page Down, Space | Next file. On a video, Space pauses or resumes. |
| Home, End | First and last file in the folder. |
| +, − | Zoom in and out. |
| 0 | Fit the window. |
| 1 | Actual size. |
| Delete | Ask before deleting the file. |
| F11 | Full screen. |
| Escape | Closes the open dialog, or leaves full screen. |

### Settings

- **Theme**: system, light, or dark. System follows Windows.
- **Language**: system, Spanish, English, French, Portuguese, German, Italian, Dutch, Arabic, Chinese (simplified), Japanese, Korean, Russian, Hindi, Turkish, or Polish. System follows Windows, and a Windows language the app does not have falls back to English. In Arabic the interface runs right to left.
- **Pointer**: turns the pointer trail on or off, and sets the pointer size or follows Windows.

`F11` makes the window full screen.

## Pointer and right-click menu

The app draws its own pointer, in yellow with a red and cyan offset. It changes with the action: arrow, hand on buttons, and an open hand and a fist while the picture is moved.

Moving the pointer leaves a short trail in shifting colors. It can be turned off in Settings. The size runs from 16 px to 160 px, or it follows the Windows pointer size.

The right-click menu is the viewer's own: **Copy**, **Delete**, **Copy path**, and **Set as**.

## Data and privacy

| What | Where |
| --- | --- |
| Theme, language, trail, and pointer size | App storage of WebView2, in `%LOCALAPPDATA%\com.rabids.photos`. |
| Window position and size | `window.json` in that same folder. |
| Images and videos | The folder that was opened. The app does not copy them into its own storage. |

Nothing is uploaded. Uninstalling from Windows Settings > Apps removes the program. The folder `%LOCALAPPDATA%\com.rabids.photos` can stay; delete it to remove the saved settings.

## Build from source

### Tools

- [Bun](https://bun.sh), with the PowerShell installer published on bun.sh.
- Rust, from [rustup](https://rustup.rs), with the MSVC toolchain. The linker comes from the Visual Studio Build Tools, workload "Desktop development with C++".
- WebView2. Windows 11 already includes it.

In the repository:

```powershell
bun install
```

### Run and test

```powershell
bun run tauri dev
```

```powershell
bun test
cd src-tauri
cargo test
```

`bun run tauri build` produces the MSI and the NSIS installer in `src-tauri/target/release/bundle/`. The installer is not signed, so Windows SmartScreen can show "Windows protected your PC". Choose **More info**, then **Run anyway**.

Icons come from `src-tauri/icons/icon.png`.

### How it is built

The window is WebView2. The React and TypeScript interface asks for work through Tauri commands. Rust lists the folder, crops and resizes, copies to the clipboard, and sets the Windows background and lock screen.

`main` calls `run`. `start_app` in `src-tauri/src/lib.rs` opens the window and shows it if the interface never does.

| Folder | What is there |
| --- | --- |
| `src/pages/viewer/` | The viewer, crop, resize, and settings. |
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
| [Share Tech Mono](https://github.com/google/fonts/tree/main/ofl/sharetechmono) | Interface font. Carrois Type Design, SIL OFL. |
| [Rajdhani](https://github.com/itfoundry/rajdhani) | Interface font. Indian Type Foundry, SIL OFL. |

## License

Free software under the [GNU GPL v3](LICENSE), version 3 only. You can use, study, modify, and share it. Anyone who distributes a modified version must publish the source code under the same license.

Copyright © 2026 Giacomo Baldessari.
