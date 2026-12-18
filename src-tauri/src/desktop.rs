use std::{borrow::Cow, path::Path};

use windows::{
    core::HSTRING,
    Storage::StorageFile,
    System::UserProfile::LockScreen,
    Win32::{
        System::Registry::{
            RegCloseKey, RegOpenKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER, KEY_SET_VALUE,
            REG_SZ,
        },
        UI::WindowsAndMessaging::{
            SystemParametersInfoW, SPI_SETDESKWALLPAPER, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE,
        },
    },
};

pub(crate) fn copy_path(path: &str) -> Result<(), String> {
    let mut clip = arboard::Clipboard::new().map_err(|_| "copy")?;
    clip.set_text(path).map_err(|_| "copy".to_string())
}

pub(crate) fn copy_image(path: &str) -> Result<(), String> {
    let image = image::open(Path::new(path)).map_err(|_| "copy")?;
    let rgba = image.to_rgba8();
    let (width, height) = rgba.dimensions();
    let mut clip = arboard::Clipboard::new().map_err(|_| "copy")?;
    clip.set_image(arboard::ImageData {
        width: width as usize,
        height: height as usize,
        bytes: Cow::Owned(rgba.into_raw()),
    })
    .map_err(|_| "copy".to_string())
}

pub(crate) fn set_wallpaper(path: &str) -> Result<(), String> {
    if !Path::new(path).is_file() {
        return Err("not_found".into());
    }
    fill_wallpaper()?;
    let mut wide: Vec<u16> = path.encode_utf16().collect();
    wide.push(0);
    unsafe {
        SystemParametersInfoW(
            SPI_SETDESKWALLPAPER,
            0,
            Some(wide.as_ptr() as *mut _),
            SPIF_UPDATEINIFILE | SPIF_SENDCHANGE,
        )
        .map_err(|_| "wallpaper".to_string())
    }
}

pub(crate) fn set_lock_screen(path: &str) -> Result<(), String> {
    if !Path::new(path).is_file() {
        return Err("not_found".into());
    }
    let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(path))
        .map_err(|_| "lock")?
        .join()
        .map_err(|_| "lock")?;
    LockScreen::SetImageFileAsync(&file)
        .map_err(|_| "lock")?
        .join()
        .map_err(|_| "lock".to_string())
}

fn fill_wallpaper() -> Result<(), String> {
    let mut key = HKEY::default();
    let status = unsafe {
        RegOpenKeyExW(
            HKEY_CURRENT_USER,
            &HSTRING::from(r"Control Panel\Desktop"),
            Some(0),
            KEY_SET_VALUE,
            &mut key,
        )
    };
    if status.0 != 0 {
        return Err("wallpaper".into());
    }
    let result = (|| {
        write_sz(key, "WallpaperStyle", "10")?;
        write_sz(key, "TileWallpaper", "0")
    })();
    unsafe {
        let _ = RegCloseKey(key);
    }
    result
}

fn write_sz(key: HKEY, name: &str, text: &str) -> Result<(), String> {
    let mut wide: Vec<u16> = text.encode_utf16().collect();
    wide.push(0);
    let bytes: Vec<u8> = wide.iter().flat_map(|unit| unit.to_le_bytes()).collect();
    let status = unsafe { RegSetValueExW(key, &HSTRING::from(name), None, REG_SZ, Some(&bytes)) };
    if status.0 == 0 {
        Ok(())
    } else {
        Err("wallpaper".into())
    }
}
