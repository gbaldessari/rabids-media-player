# R.A.B.I.D.S Photos

![R.A.B.I.D.S Photos icon](src-tauri/icons/128x128.png)

Image and video viewer for Windows. It runs on this computer. It asks for no account and has no server of its own.

## What it does

It opens a file, or the first file in a folder. In that folder the arrows move to the previous and the next file. The order is by name, and the numbers inside a name are compared as numbers.

Images: png, jpg, jpeg, jpe, jfif, gif, webp, bmp, svg, avif, ico.
Video: mp4, m4v, webm, mov.

- The wheel zooms in and out. The picture can fit the window or show at actual size. Dragging moves it when it is zoomed in.
- Rotate left or right changes what you see. It does not rewrite the file.
- Crop and resize replace the file. You can also save a copy. Resize writes png, jpg, webp, bmp, gif, or ico. The longest side is 16000 px.
- Copy puts the image on the clipboard, or copies the path.
- The image can be set as the desktop background or the lock screen.
- Delete removes the file from the disk, after you confirm.
- A video can play, pause, and mute.

The installer associates the image extensions with the app. A video opens from the app, or by dropping it on the window.

## Keys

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

## Settings

Theme: system, light, or dark. System follows Windows.

Language: system, Spanish, English, French, Portuguese, German, Italian, Dutch, Arabic, Chinese (simplified), Japanese, Korean, Russian, Hindi, Turkish, or Polish. A Windows language the app does not have falls back to English. In Arabic the interface runs right to left.

Pointer: a trail while it moves, and its own size or the Windows size. If **Show animations in Windows** is off, the trail does not appear.

## Data

| What | Where |
| --- | --- |
| Theme, language, trail, and pointer size | This app's WebView2 storage. |
| Window position and size | `%LOCALAPPDATA%\com.rabids.photos\window.json`. |

The image is read from the folder you opened. The app does not copy it anywhere else. Uninstalling the program leaves that data folder in place. Delete the folder to remove it.

## Build from source

You need [Bun](https://bun.sh), Rust with the MSVC toolchain (the linker comes from the Visual Studio Build Tools, workload "Desktop development with C++"), and WebView2. Windows 11 already includes WebView2.

In this folder:

```powershell
bun install
bun run tauri dev
```

```powershell
bun test
cd src-tauri
cargo test
```

`bun run tauri build` writes the MSI and the NSIS installer to `src-tauri/target/release/bundle/`. The installer is not signed. Windows SmartScreen can show "Windows protected your PC". Choose **More info**, then **Run anyway**.

Windows 10 or 11, 64-bit.

## License

Free software under the [GNU GPL v3](LICENSE), version 3 only. You can use, study, modify, and share it. Anyone who distributes a modified version must publish the source code under the same license.

Copyright © 2026 Giacomo Baldessari.
