mod desktop;
mod photos;
mod platform;

use std::{
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
    thread,
    time::Duration,
};

use serde::{Deserialize, Serialize};
use tauri::{Manager, RunEvent, WebviewWindow, WindowEvent};
use tauri_plugin_dialog::DialogExt;

static STARTUP: Mutex<Option<String>> = Mutex::new(None);

#[tauri::command]
fn startup_image() -> Option<String> {
    STARTUP.lock().unwrap().clone()
}

#[tauri::command]
async fn open_image(app: tauri::AppHandle, paths: Vec<String>) -> Result<photos::Album, String> {
    // A sync command runs on the window thread. Listing a folder there freezes the window.
    let (dir, album) = tauri::async_runtime::spawn_blocking(move || photos::open_paths(&paths))
        .await
        .map_err(|_| "open".to_string())??;
    // The webview reads this folder, not its subfolders, so the <img> can load the file.
    app.asset_protocol_scope()
        .allow_directory(&dir, false)
        .map_err(|_| "open".to_string())?;
    Ok(album)
}

#[tauri::command]
async fn copy_image(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || desktop::copy_image(&path))
        .await
        .unwrap_or(Err("copy".into()))
}

#[tauri::command]
async fn copy_path(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || desktop::copy_path(&path))
        .await
        .unwrap_or(Err("copy".into()))
}

#[tauri::command]
async fn set_wallpaper(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || desktop::set_wallpaper(&path))
        .await
        .unwrap_or(Err("wallpaper".into()))
}

#[tauri::command]
async fn set_lock_screen(path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || desktop::set_lock_screen(&path))
        .await
        .unwrap_or(Err("lock".into()))
}

#[tauri::command]
async fn resize_image(path: String, width: u32, height: u32, format: String, copy: bool) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || photos::resize_image(&path, width, height, &format, copy))
        .await
        .unwrap_or(Err("resize".into()))
}

#[tauri::command]
async fn crop_image(path: String, x: u32, y: u32, width: u32, height: u32, copy: bool) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || photos::crop_image(&path, x, y, width, height, copy))
        .await
        .unwrap_or(Err("crop".into()))
}

#[tauri::command]
async fn trim_media(path: String, start: f64, end: f64, format: String, copy: bool) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || photos::trim_media(&path, start, end, &format, copy))
        .await
        .unwrap_or(Err("trim".into()))
}

#[tauri::command]
async fn save_frame(path: String, time: f64) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || photos::save_frame(&path, time))
        .await
        .unwrap_or(Err("frame".into()))
}

#[tauri::command]
async fn delete_image(path: String) -> Result<(), String> {
    match tauri::async_runtime::spawn_blocking(move || photos::delete_image(&path)).await {
        Ok(result) => result,
        Err(_) => Err("delete".into()),
    }
}

fn media_filter() -> Vec<&'static str> {
    photos::IMAGE_EXT
        .iter()
        .chain(photos::VIDEO_EXT)
        .chain(photos::AUDIO_EXT)
        .copied()
        .collect()
}

#[tauri::command]
async fn pick_image(window: WebviewWindow) -> Result<Option<String>, String> {
    // The file dialog needs the window thread to enter a folder. A sync command holds that thread and the dialog locks.
    let Some(path) = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Abrir archivo")
        .add_filter("Imagen, video o audio", &media_filter())
        .add_filter("Imagen", photos::IMAGE_EXT)
        .add_filter("Video", photos::VIDEO_EXT)
        .add_filter("Audio", photos::AUDIO_EXT)
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    Ok(Some(
        path.into_path()
            .map_err(|_| "open".to_string())?
            .to_string_lossy()
            .into_owned(),
    ))
}

const MIN_W: u32 = 520;
const MIN_H: u32 = 360;

#[derive(Serialize, Deserialize)]
struct WindowPlace {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

fn place_ok(place: &WindowPlace) -> bool {
    place.width >= MIN_W && place.height >= MIN_H && place.width <= 10_000 && place.height <= 10_000
}

/// True when the saved rectangle meets a monitor work area, so a missing screen does not park the window off to the side.
fn overlaps(x: i32, y: i32, w: u32, h: u32, mx: i32, my: i32, mw: u32, mh: u32) -> bool {
    let (x2, y2) = (x.saturating_add(w as i32), y.saturating_add(h as i32));
    let (mx2, my2) = (mx.saturating_add(mw as i32), my.saturating_add(mh as i32));
    x < mx2 && x2 > mx && y < my2 && y2 > my
}

/// Puts back the whole window rectangle as saved. `set_size` sizes the client area, and the borderless shadow frame shifts that by a few pixels.
fn set_outer_rect(window: &WebviewWindow, place: &WindowPlace, move_too: bool) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOZORDER};
    let Ok(handle) = window.hwnd() else {
        return;
    };
    let mut flags = SWP_NOZORDER | SWP_NOACTIVATE;
    if !move_too {
        flags |= SWP_NOMOVE;
    }
    let _ = unsafe {
        SetWindowPos(
            HWND(handle.0 as _),
            None,
            place.x,
            place.y,
            place.width as i32,
            place.height as i32,
            flags,
        )
    };
}

fn window_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|dir| dir.join("window.json"))
}

fn read_window(app: &tauri::AppHandle) -> Option<WindowPlace> {
    let text = std::fs::read_to_string(window_file(app)?).ok()?;
    let place: WindowPlace = serde_json::from_str(&text).ok()?;
    place_ok(&place).then_some(place)
}

fn write_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let tmp = path.with_extension("tmp");
    let mut file = std::fs::File::create(&tmp)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    std::fs::rename(&tmp, path)?;
    Ok(())
}

fn save_window(app: &tauri::AppHandle, window: &WebviewWindow) {
    if window.is_fullscreen().unwrap_or(false) {
        return;
    }
    let Ok(maximized) = window.is_maximized() else {
        return;
    };
    let mut place = read_window(app).unwrap_or(WindowPlace {
        x: 0,
        y: 0,
        width: 1100,
        height: 720,
        maximized: false,
    });
    place.maximized = maximized;
    if !maximized {
        let (Ok(pos), Ok(size)) = (window.outer_position(), window.outer_size()) else {
            return;
        };
        if size.width < MIN_W || size.height < MIN_H {
            return;
        }
        place.x = pos.x;
        place.y = pos.y;
        place.width = size.width;
        place.height = size.height;
    }
    let Some(path) = window_file(app) else {
        return;
    };
    let Ok(text) = serde_json::to_string(&place) else {
        return;
    };
    let _ = write_atomic(&path, text.as_bytes());
}

fn restore_window(app: &tauri::AppHandle, window: &WebviewWindow) {
    let Some(place) = read_window(app) else {
        if let Ok(Some(monitor)) = window.current_monitor() {
            let (area, size) = (monitor.work_area().size, window.outer_size().unwrap_or_default());
            if size.width > area.width || size.height > area.height {
                let _ = window.maximize();
            }
        }
        return;
    };
    let monitors = window.available_monitors().unwrap_or_default();
    let visible = monitors.iter().any(|monitor| {
        let area = monitor.work_area();
        overlaps(
            place.x,
            place.y,
            place.width,
            place.height,
            area.position.x,
            area.position.y,
            area.size.width,
            area.size.height,
        )
    });
    set_outer_rect(window, &place, visible);
    if place.maximized {
        let _ = window.maximize();
    }
}

/// Opens the window and shows it if the UI never does.
fn start_app(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let window = app
        .get_webview_window("main")
        .ok_or("main window missing")?;
    window.set_icon(tauri::image::Image::from_bytes(include_bytes!(
        "../icons/128x128.png"
    ))?)?;
    restore_window(app.handle(), &window);
    // The UI shows the window after painting. This covers a UI that never loads.
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(3));
        let _ = window.show();
    });
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if platform::leave_unserved_dev() {
        return;
    }
    if let Some(path) = photos::file_arg(&std::env::args().collect::<Vec<_>>()) {
        *STARTUP.lock().unwrap() = Some(path);
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(start_app)
        .invoke_handler(tauri::generate_handler![
            startup_image,
            open_image,
            delete_image,
            resize_image,
            crop_image,
            trim_media,
            save_frame,
            copy_image,
            copy_path,
            set_wallpaper,
            set_lock_screen,
            pick_image,
            platform::cursor_size
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::WindowEvent {
                label,
                event: WindowEvent::CloseRequested { .. },
                ..
            } = event
            {
                if let Some(window) = app.get_webview_window(label.as_str()) {
                    save_window(app, &window);
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::overlaps;

    #[test]
    fn window_meets_a_monitor() {
        assert!(overlaps(10, 10, 200, 200, 0, 0, 800, 600));
        assert!(!overlaps(2000, 10, 200, 200, 0, 0, 800, 600));
        assert!(overlaps(-50, 10, 200, 200, 0, 0, 800, 600));
    }
}
