use std::{
    cmp::Ordering,
    fs,
    path::{Path, PathBuf},
};

pub(crate) const IMAGE_EXT: &[&str] = &[
    "png", "jpg", "jpeg", "jpe", "jfif", "gif", "webp", "bmp", "svg", "avif", "ico",
];

pub(crate) const VIDEO_EXT: &[&str] = &["mp4", "m4v", "webm", "mov"];

pub(crate) const AUDIO_EXT: &[&str] = &["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus"];

/// Containers a trimmed video can be written to. Audio files only get the AUDIO_OUT ones.
const VIDEO_OUT: &[&str] = &["mp4", "webm", "mov"];
const AUDIO_OUT: &[&str] = &["mp3", "m4a", "wav", "flac", "ogg"];

#[derive(Clone, Debug, serde::Serialize)]
pub struct Photo {
    pub path: String,
    pub name: String,
    pub bytes: u64,
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct Album {
    pub index: usize,
    pub photos: Vec<Photo>,
}

fn has_ext(path: &Path, list: &[&str]) -> bool {
    let Some(ext) = path.extension().and_then(|item| item.to_str()) else {
        return false;
    };
    let ext = ext.to_ascii_lowercase();
    list.contains(&ext.as_str())
}

pub(crate) fn is_image(path: &Path) -> bool {
    has_ext(path, IMAGE_EXT)
}

pub(crate) fn is_video(path: &Path) -> bool {
    has_ext(path, VIDEO_EXT)
}

pub(crate) fn is_audio(path: &Path) -> bool {
    has_ext(path, AUDIO_EXT)
}

fn is_media(path: &Path) -> bool {
    is_image(path) || is_video(path) || is_audio(path)
}

/// Strips the `\\?\` prefix that `canonicalize` adds and Explorer rejects.
pub(crate) fn bare(path: &Path) -> String {
    let canon = if path.exists() {
        path.canonicalize().unwrap_or_else(|_| path.to_path_buf())
    } else {
        path.to_path_buf()
    };
    let text = canon.to_string_lossy().replace('/', "\\");
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{rest}")
    } else {
        text.trim_start_matches(r"\\?\").to_string()
    }
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| bare(path))
}

// RMT: compara trozos de texto y de dígitos, no el orden lingüístico de Windows (CompareStringEx con SORT_DIGITSASNUMBERS).
fn cmp_name(a: &str, b: &str) -> Ordering {
    let mut a = a.chars().peekable();
    let mut b = b.chars().peekable();
    loop {
        match (a.peek().copied(), b.peek().copied()) {
            (None, None) => return Ordering::Equal,
            (None, Some(_)) => return Ordering::Less,
            (Some(_), None) => return Ordering::Greater,
            (Some(left), Some(right)) if left.is_ascii_digit() && right.is_ascii_digit() => {
                let left = take_while(&mut a, |item| item.is_ascii_digit());
                let right = take_while(&mut b, |item| item.is_ascii_digit());
                match cmp_digits(&left, &right) {
                    Ordering::Equal => {}
                    other => return other,
                }
            }
            _ => {
                let left = take_while(&mut a, |item| !item.is_ascii_digit());
                let right = take_while(&mut b, |item| !item.is_ascii_digit());
                match left.to_lowercase().cmp(&right.to_lowercase()) {
                    Ordering::Equal => {}
                    other => return other,
                }
            }
        }
    }
}

fn take_while(
    chars: &mut std::iter::Peekable<std::str::Chars>,
    pred: impl Fn(char) -> bool,
) -> String {
    let mut out = String::new();
    while chars.peek().is_some_and(|item| pred(*item)) {
        out.push(chars.next().unwrap());
    }
    out
}

fn cmp_digits(a: &str, b: &str) -> Ordering {
    let a = a.trim_start_matches('0');
    let b = b.trim_start_matches('0');
    let a = if a.is_empty() { "0" } else { a };
    let b = if b.is_empty() { "0" } else { b };
    a.len().cmp(&b.len()).then_with(|| a.cmp(b))
}

fn sort_photos(photos: &mut [Photo]) {
    photos.sort_by(|a, b| cmp_name(&a.name, &b.name).then_with(|| a.name.cmp(&b.name)));
}

fn list_images(dir: &Path) -> Result<Vec<Photo>, String> {
    // One canonicalize for the folder. Doing it per file stalls the open on a large directory.
    let root = bare(dir);
    let mut photos = Vec::new();
    for entry in fs::read_dir(dir).map_err(|_| "read".to_string())? {
        let entry = entry.map_err(|_| "read".to_string())?;
        let path = entry.path();
        if !path.is_file() || !is_media(&path) {
            continue;
        }
        let name = file_name(&path);
        let bytes = entry.metadata().map(|meta| meta.len()).unwrap_or(0);
        let full = if root.ends_with('\\') {
            format!("{root}{name}")
        } else {
            format!("{root}\\{name}")
        };
        photos.push(Photo {
            path: full,
            name,
            bytes,
        });
    }
    sort_photos(&mut photos);
    Ok(photos)
}

fn choose(paths: &[String]) -> Result<&str, String> {
    let cleaned: Vec<&str> = paths
        .iter()
        .map(|path| path.trim().trim_matches('"'))
        .filter(|path| !path.is_empty())
        .collect();
    if cleaned.is_empty() {
        return Err("not_found".into());
    }
    if let Some(path) = cleaned
        .iter()
        .copied()
        .find(|path| is_media(Path::new(path)))
    {
        return Ok(path);
    }
    if let Some(path) = cleaned
        .iter()
        .copied()
        .find(|path| Path::new(path).is_dir())
    {
        return Ok(path);
    }
    Err("bad_type".into())
}

pub(crate) fn delete_image(path: &str) -> Result<(), String> {
    let file = PathBuf::from(path);
    if !file.is_file() || !is_media(&file) {
        return Err(if file.exists() { "bad_type" } else { "not_found" }.into());
    }
    fs::remove_file(file).map_err(|_| "delete".to_string())
}

fn output_format(kind: &str) -> Result<(image::ImageFormat, &'static str), String> {
    match kind {
        "png" => Ok((image::ImageFormat::Png, "png")),
        "jpg" => Ok((image::ImageFormat::Jpeg, "jpg")),
        "webp" => Ok((image::ImageFormat::WebP, "webp")),
        "bmp" => Ok((image::ImageFormat::Bmp, "bmp")),
        "gif" => Ok((image::ImageFormat::Gif, "gif")),
        "ico" => Ok((image::ImageFormat::Ico, "ico")),
        _ => Err("resize".into()),
    }
}

fn same_path(a: &Path, b: &Path) -> bool {
    a == b || a.to_string_lossy().eq_ignore_ascii_case(&b.to_string_lossy())
}

/// Writes the new pixel size and format. A different extension replaces the old file.
/// Returns the path that was written.
pub(crate) fn resize_image(path: &str, width: u32, height: u32, format: &str, copy: bool) -> Result<String, String> {
    if width == 0 || height == 0 || width > 16_000 || height > 16_000 {
        return Err("resize".into());
    }
    let (format, ext) = output_format(format)?;
    let file = PathBuf::from(path);
    if !file.is_file() || !is_image(&file) {
        return Err(if file.exists() { "bad_type" } else { "not_found" }.into());
    }
    let dest = if copy {
        copy_path(&file, ext)?
    } else {
        let dest = file.with_extension(ext);
        if dest.exists() && !same_path(&dest, &file) {
            return Err("exists".into());
        }
        dest
    };
    // RMT: un GIF animado se guarda como un solo cuadro. Para conservarlo hay que reescalar cada frame.
    let image = image::open(&file).map_err(|_| "resize")?;
    let out = image.resize_exact(width, height, image::imageops::FilterType::Lanczos3);
    save_over(&file, &dest, &out, format, "resize", !copy)?;
    Ok(bare(&dest))
}

/// Replaces the file with the rectangle in source pixels. x and y are the top-left corner.
pub(crate) fn crop_image(path: &str, x: u32, y: u32, width: u32, height: u32, copy: bool) -> Result<String, String> {
    if width == 0 || height == 0 || width > 16_000 || height > 16_000 {
        return Err("crop".into());
    }
    let file = PathBuf::from(path);
    if !file.is_file() || !is_image(&file) {
        return Err(if file.exists() { "bad_type" } else { "not_found" }.into());
    }
    let ext = file
        .extension()
        .and_then(|item| item.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let kind = match ext.as_str() {
        "jpeg" | "jpe" | "jfif" => "jpg",
        other => other,
    };
    let (format, _) = output_format(kind).map_err(|_| "crop".to_string())?;
    let image = image::open(&file).map_err(|_| "crop")?;
    if x >= image.width() || y >= image.height() || width > image.width() - x || height > image.height() - y {
        return Err("crop".into());
    }
    // RMT: un GIF animado se guarda como un solo cuadro. Para conservarlo hay que recortar cada frame.
    let out = image.crop_imm(x, y, width, height);
    let ext = file
        .extension()
        .and_then(|item| item.to_str())
        .unwrap_or(kind);
    let dest = if copy { copy_path(&file, ext)? } else { file.clone() };
    save_over(&file, &dest, &out, format, "crop", !copy)?;
    Ok(bare(&dest))
}

fn ext_of(path: &Path) -> String {
    path.extension()
        .and_then(|item| item.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
}

/// Output extension and whether ffmpeg has to encode. An empty format keeps the source container.
fn trim_target(source_ext: &str, video: bool, format: &str) -> Result<(String, bool), String> {
    let format = format.trim().to_ascii_lowercase();
    if format.is_empty() || format == source_ext {
        return Ok((source_ext.to_string(), false));
    }
    if AUDIO_OUT.contains(&format.as_str()) || (video && VIDEO_OUT.contains(&format.as_str())) {
        return Ok((format, true));
    }
    Err("trim".into())
}

fn trim_args(input: &Path, output: &Path, start: f64, end: f64, encode: bool) -> Vec<std::ffi::OsString> {
    let mut args: Vec<std::ffi::OsString> = Vec::new();
    for item in ["-v", "error", "-y", "-ss", &format!("{start:.3}"), "-i"] {
        args.push(item.into());
    }
    args.push(input.as_os_str().to_owned());
    args.push("-t".into());
    args.push(format!("{:.3}", end - start).into());
    if !encode {
        for item in ["-map", "0", "-c", "copy", "-avoid_negative_ts", "make_zero"] {
            args.push(item.into());
        }
    } else if AUDIO_EXT.contains(&ext_of(output).as_str()) {
        // Without -vn an mp3 cover or the video track would be written as a picture stream.
        args.push("-vn".into());
    }
    args.push(output.as_os_str().to_owned());
    args
}

fn frame_args(input: &Path, output: &Path, time: f64) -> Vec<std::ffi::OsString> {
    let mut args: Vec<std::ffi::OsString> = Vec::new();
    for item in ["-v", "error", "-y", "-ss", &format!("{time:.3}"), "-i"] {
        args.push(item.into());
    }
    args.push(input.as_os_str().to_owned());
    for item in ["-frames:v", "1", "-update", "1"] {
        args.push(item.into());
    }
    args.push(output.as_os_str().to_owned());
    args
}

/// Runs ffmpeg into temp, then moves temp over dest. err is the code for any failure but a missing ffmpeg.
fn ffmpeg_into(args: Vec<std::ffi::OsString>, temp: &Path, dest: &Path, err: &str) -> Result<(), String> {
    let mut cmd = std::process::Command::new("ffmpeg");
    cmd.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let status = match cmd.status() {
        Ok(status) => status,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Err("ffmpeg".into()),
        Err(_) => return Err(err.into()),
    };
    if !status.success() || fs::metadata(temp).map(|meta| meta.len()).unwrap_or(0) == 0 {
        let _ = fs::remove_file(temp);
        return Err(err.into());
    }
    if dest.exists() && fs::remove_file(dest).is_err() {
        let _ = fs::remove_file(temp);
        return Err(err.into());
    }
    fs::rename(temp, dest).map_err(|_| err.to_string())
}

/// ffmpeg picks the container from the extension, so the temp file keeps it.
fn temp_for(dest: &Path) -> PathBuf {
    let stem = dest.file_stem().and_then(|name| name.to_str()).unwrap_or("media");
    dest.with_file_name(format!("{stem}.part.{}", ext_of(dest)))
}

/// Keeps the part of the video or audio between start and end, in seconds, in the chosen format.
/// A different extension replaces the old file. Returns the path that was written.
pub(crate) fn trim_media(path: &str, start: f64, end: f64, format: &str, copy: bool) -> Result<String, String> {
    if !start.is_finite() || !end.is_finite() || start < 0.0 || end - start < 0.1 {
        return Err("trim".into());
    }
    let file = PathBuf::from(path);
    let video = is_video(&file);
    if !file.is_file() || !(video || is_audio(&file)) {
        return Err(if file.exists() { "bad_type" } else { "not_found" }.into());
    }
    // RMT: el mismo formato copia las pistas sin recodificar, así que el inicio cae en el fotograma clave anterior. Otro formato recodifica con los códecs por defecto de ffmpeg: corte exacto, pero lento en videos largos.
    let (ext, encode) = trim_target(&ext_of(&file), video, format)?;
    let dest = if copy {
        copy_path(&file, &ext)?
    } else {
        let dest = file.with_extension(&ext);
        if dest.exists() && !same_path(&dest, &file) {
            return Err("exists".into());
        }
        dest
    };
    let temp = temp_for(&dest);
    ffmpeg_into(trim_args(&file, &temp, start, end, encode), &temp, &dest, "trim")?;
    if !copy && !same_path(&dest, &file) {
        let _ = fs::remove_file(&file);
    }
    Ok(bare(&dest))
}

/// Writes the video frame at time, in seconds, as a PNG next to the video. Returns its path.
pub(crate) fn save_frame(path: &str, time: f64) -> Result<String, String> {
    if !time.is_finite() || time < 0.0 {
        return Err("frame".into());
    }
    let file = PathBuf::from(path);
    if !file.is_file() || !is_video(&file) {
        return Err(if file.exists() { "bad_type" } else { "not_found" }.into());
    }
    let dest = copy_path(&file, "png")?;
    let temp = temp_for(&dest);
    ffmpeg_into(frame_args(&file, &temp, time), &temp, &dest, "frame")?;
    Ok(bare(&dest))
}

fn copy_path(file: &Path, ext: &str) -> Result<PathBuf, String> {
    let dir = file.parent().ok_or("exists")?;
    let stem = file.file_stem().and_then(|name| name.to_str()).unwrap_or("image");
    for n in 1..10_000 {
        let dest = dir.join(format!("{stem} ({n}).{ext}"));
        if !dest.exists() {
            return Ok(dest);
        }
    }
    Err("exists".into())
}

fn save_over(
    file: &Path,
    dest: &Path,
    image: &image::DynamicImage,
    format: image::ImageFormat,
    err: &str,
    replace_source: bool,
) -> Result<(), String> {
    let temp_name = format!(
        "{}.part",
        dest.file_name().and_then(|name| name.to_str()).unwrap_or("image")
    );
    let temp = dest.with_file_name(temp_name);
    let mut writer = fs::File::create(&temp).map_err(|_| err.to_string())?;
    if image.write_to(&mut writer, format).is_err() {
        let _ = fs::remove_file(&temp);
        return Err(err.into());
    }
    drop(writer);
    if dest.exists() {
        fs::remove_file(dest).map_err(|_| err.to_string())?;
    }
    fs::rename(&temp, dest).map_err(|_| err.to_string())?;
    if replace_source && !same_path(dest, file) {
        let _ = fs::remove_file(file);
    }
    Ok(())
}

/// The album is the chosen picture plus the other images in the same folder.
/// Returns that folder so the caller can allow the webview to read it.
pub(crate) fn open_paths(paths: &[String]) -> Result<(PathBuf, Album), String> {
    let chosen = choose(paths)?;
    let raw = PathBuf::from(chosen);
    if !raw.exists() {
        return Err("not_found".into());
    }
    let full = raw.canonicalize().unwrap_or(raw);
    let (dir, target) = if full.is_dir() {
        (full, None)
    } else if is_media(&full) {
        let dir = full
            .parent()
            .ok_or("read")?
            .to_path_buf();
        (dir, Some(full))
    } else {
        return Err("bad_type".into());
    };
    let mut photos = list_images(&dir)?;
    if let Some(file) = &target {
        let mine = bare(file);
        if !photos
            .iter()
            .any(|photo| photo.path.eq_ignore_ascii_case(&mine))
        {
            let bytes = fs::metadata(file).map(|meta| meta.len()).unwrap_or(0);
            photos.push(Photo {
                name: file_name(file),
                path: mine,
                bytes,
            });
            sort_photos(&mut photos);
        }
    }
    if photos.is_empty() {
        return Err("empty".into());
    }
    let index = target
        .as_ref()
        .and_then(|file| {
            let mine = bare(file);
            photos
                .iter()
                .position(|photo| photo.path.eq_ignore_ascii_case(&mine))
        })
        .unwrap_or(0);
    Ok((dir, Album { index, photos }))
}

pub(crate) fn file_arg(args: &[String]) -> Option<String> {
    let cleaned: Vec<&str> = args
        .iter()
        .map(|arg| arg.trim().trim_matches('"'))
        .filter(|arg| !arg.is_empty() && !arg.starts_with('-'))
        .collect();
    if let Some(path) = cleaned.iter().copied().find(|arg| is_media(Path::new(arg))) {
        return Some(path.to_string());
    }
    cleaned
        .into_iter()
        .find(|arg| Path::new(arg).is_dir())
        .map(str::to_string)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trim_seeks_then_keeps_the_length() {
        let text = |args: Vec<std::ffi::OsString>| -> Vec<String> {
            args.into_iter().map(|item| item.to_string_lossy().into_owned()).collect()
        };
        let args = text(trim_args(Path::new("in.mp4"), Path::new("out.part.mp4"), 2.5, 10.0, false));
        let at = |flag: &str| args[args.iter().position(|item| item == flag).unwrap() + 1].clone();
        assert_eq!(at("-ss"), "2.500");
        assert_eq!(at("-i"), "in.mp4");
        assert_eq!(at("-t"), "7.500");
        assert_eq!(at("-c"), "copy");
        assert_eq!(args.last().unwrap(), "out.part.mp4");
        assert!(args.iter().position(|item| item == "-ss") < args.iter().position(|item| item == "-i"));

        let webm = text(trim_args(Path::new("in.mp4"), Path::new("out.part.webm"), 0.0, 1.0, true));
        assert!(!webm.contains(&"copy".to_string()) && !webm.contains(&"-vn".to_string()));
        let mp3 = text(trim_args(Path::new("in.mp4"), Path::new("out.part.mp3"), 0.0, 1.0, true));
        assert!(mp3.contains(&"-vn".to_string()));

        let frame = text(frame_args(Path::new("in.mp4"), Path::new("f.png"), 3.25));
        assert_eq!(frame[frame.iter().position(|item| item == "-ss").unwrap() + 1], "3.250");
        assert!(frame.contains(&"-frames:v".to_string()));
    }

    #[test]
    fn trim_picks_the_output_format() {
        assert_eq!(trim_target("mp4", true, ""), Ok(("mp4".into(), false)));
        assert_eq!(trim_target("mp4", true, "MP4"), Ok(("mp4".into(), false)));
        assert_eq!(trim_target("mp4", true, "webm"), Ok(("webm".into(), true)));
        assert_eq!(trim_target("mp4", true, "mp3"), Ok(("mp3".into(), true)));
        assert_eq!(trim_target("mp3", false, "wav"), Ok(("wav".into(), true)));
        assert!(trim_target("mp3", false, "mp4").is_err());
        assert!(trim_target("mp4", true, "exe").is_err());
    }

    #[test]
    fn trim_rejects_an_empty_range() {
        assert_eq!(trim_media("x.mp4", 5.0, 5.05, "", false).unwrap_err(), "trim");
        assert_eq!(trim_media("x.mp4", -1.0, 5.0, "", false).unwrap_err(), "trim");
        assert_eq!(save_frame("x.mp4", f64::NAN).unwrap_err(), "frame");
    }

    #[test]
    fn gif_is_an_image_and_video_is_not() {
        assert!(is_image(Path::new("loop.gif")));
        assert!(is_video(Path::new("clip.MP4")));
        assert!(is_media(Path::new("clip.webm")));
        assert!(!is_image(Path::new("clip.mp4")));
        assert!(!is_video(Path::new("loop.gif")));
        assert!(is_audio(Path::new("song.MP3")) && is_media(Path::new("song.flac")));
        assert!(!is_audio(Path::new("clip.mp4")));
    }

    #[test]
    fn numbers_sort_before_the_longer_name() {
        assert_eq!(cmp_name("img2.jpg", "img10.jpg"), Ordering::Less);
        assert_eq!(cmp_name("img10.jpg", "img2.jpg"), Ordering::Greater);
        assert_eq!(cmp_name("B.jpg", "a.jpg"), Ordering::Greater);
        assert_eq!(cmp_name("IMG_1.jpg", "img_1.JPG"), Ordering::Equal);
        assert_eq!(cmp_name("a01.png", "a1.png"), Ordering::Equal);
    }

    #[test]
    fn bare_strips_the_verbatim_prefix() {
        assert_eq!(
            bare(Path::new(r"\\?\C:\Users\a\file.png")),
            r"C:\Users\a\file.png"
        );
        assert_eq!(
            bare(Path::new(r"\\?\UNC\server\share\a.png")),
            r"\\server\share\a.png"
        );
    }

    #[test]
    fn opens_the_folder_in_name_order() {
        let dir = std::env::temp_dir().join(format!("rabids-media-player-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let _keep = Temp(&dir);
        for name in ["b.jpg", "a10.png", "a2.png", "note.txt", "a1.PNG"] {
            fs::write(dir.join(name), b"x").unwrap();
        }
        let empty = dir.join("empty");
        fs::create_dir(&empty).unwrap();

        let (folder, album) =
            open_paths(&[dir.join("a2.png").to_string_lossy().into_owned()]).unwrap();
        assert_eq!(folder, dir.canonicalize().unwrap());
        assert_eq!(
            album
                .photos
                .iter()
                .map(|photo| photo.name.as_str())
                .collect::<Vec<_>>(),
            vec!["a1.PNG", "a2.png", "a10.png", "b.jpg"]
        );
        assert_eq!(album.index, 1);
        assert!(album
            .photos
            .iter()
            .all(|photo| !photo.path.starts_with(r"\\?\")));

        let (_, from_dir) = open_paths(&[dir.to_string_lossy().into_owned()]).unwrap();
        assert_eq!(from_dir.index, 0);
        assert_eq!(from_dir.photos[0].name, "a1.PNG");

        let mixed = vec![
            dir.join("note.txt").to_string_lossy().into_owned(),
            dir.join("a10.png").to_string_lossy().into_owned(),
        ];
        let (_, picked) = open_paths(&mixed).unwrap();
        assert_eq!(picked.photos[picked.index].name, "a10.png");

        assert_eq!(
            open_paths(&[dir.join("note.txt").to_string_lossy().into_owned()]).unwrap_err(),
            "bad_type"
        );
        assert_eq!(
            open_paths(&[dir.join("missing.png").to_string_lossy().into_owned()]).unwrap_err(),
            "not_found"
        );
        assert_eq!(
            open_paths(&[empty.to_string_lossy().into_owned()]).unwrap_err(),
            "empty"
        );
        assert!(album.photos.iter().all(|photo| photo.bytes == 1));

        let resized = dir.join("box.png");
        image::RgbImage::from_pixel(4, 2, image::Rgb([9, 8, 7]))
            .save(&resized)
            .unwrap();
        let tile = dir.join("tile.png");
        image::RgbImage::from_pixel(4, 2, image::Rgb([1, 2, 3]))
            .save(&tile)
            .unwrap();
        let cropped = crop_image(tile.to_str().unwrap(), 1, 0, 2, 1, false).unwrap();
        assert!(cropped.to_ascii_lowercase().ends_with("tile.png"));
        let tile_back = image::open(&tile).unwrap();
        assert_eq!((tile_back.width(), tile_back.height()), (2, 1));
        assert_eq!(crop_image(tile.to_str().unwrap(), 0, 0, 3, 1, false).unwrap_err(), "crop");
        let side = dir.join("side.png");
        image::RgbImage::from_pixel(4, 2, image::Rgb([4, 5, 6]))
            .save(&side)
            .unwrap();
        let copied_crop = crop_image(side.to_str().unwrap(), 0, 0, 2, 2, true).unwrap();
        assert!(copied_crop.contains("(1)"));
        assert_eq!(image::open(&side).unwrap().width(), 4);
        assert_eq!(image::open(&copied_crop).unwrap().width(), 2);

        let copied = resize_image(resized.to_str().unwrap(), 3, 2, "png", true).unwrap();
        assert!(copied.contains("(1)"));
        assert_eq!(image::open(&resized).unwrap().width(), 4);
        assert_eq!(image::open(&copied).unwrap().width(), 3);

        let written = resize_image(resized.to_str().unwrap(), 2, 1, "png", false).unwrap();
        assert!(written.to_ascii_lowercase().ends_with("box.png"));
        assert!(Path::new(&written).exists());
        let back = image::open(&resized).unwrap();
        assert_eq!((back.width(), back.height()), (2, 1));
        assert_eq!(resize_image(resized.to_str().unwrap(), 0, 1, "png", false).unwrap_err(), "resize");
        let jpg = resize_image(resized.to_str().unwrap(), 2, 1, "jpg", false).unwrap();
        assert!(jpg.to_ascii_lowercase().ends_with(".jpg"));
        assert!(!resized.exists());
        assert!(Path::new(&jpg).exists());

        let quoted = format!("\"{}\"", dir.join("b.jpg").display());
        assert!(file_arg(&[quoted]).is_some_and(|path| path.ends_with("b.jpg")));
        assert!(file_arg(&[
            "rabids-media-player.exe".into(),
            dir.to_string_lossy().into_owned()
        ])
        .is_some());
    }

    struct Temp<'a>(&'a Path);

    impl Drop for Temp<'_> {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(self.0);
        }
    }
}
