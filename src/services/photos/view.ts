export type Size = { w: number; h: number };
export type Frame = { scale: number; x: number; y: number };

export const ZOOM_MIN = 0.02;
export const ZOOM_MAX = 32;

export function actualScale(dpr: number) {
  return dpr > 0 ? 1 / dpr : 1;
}

export function quarter(turns: number) {
  return ((turns % 4) + 4) % 4;
}

export function oriented(size: Size, turns: number): Size {
  return quarter(turns) % 2 === 0 ? size : { w: size.h, h: size.w };
}

/** Largest scale that fits the view, and never past one image pixel per screen pixel. */
export function fitScale(image: Size, view: Size, actual: number) {
  if (image.w <= 0 || image.h <= 0 || view.w <= 0 || view.h <= 0) return actual;
  return Math.min(view.w / image.w, view.h / image.h, actual);
}

export function center(image: Size, view: Size, scale: number): Frame {
  return {
    scale,
    x: (view.w - image.w * scale) / 2,
    y: (view.h - image.h * scale) / 2,
  };
}

export function clampScale(scale: number, min: number, max: number) {
  if (!Number.isFinite(scale)) return min;
  return Math.min(max, Math.max(min, scale));
}

export function scaleFloor(fit: number) {
  return Math.min(ZOOM_MIN, fit > 0 ? fit : ZOOM_MIN);
}

export function nextScale(scale: number, deltaY: number, min: number, max: number) {
  return clampScale(scale * Math.exp(-deltaY * 0.0025), min, max);
}

/** Keeps the viewport point (px, py) on the same image pixel. */
export function zoomAt(frame: Frame, next: number, px: number, py: number): Frame {
  if (frame.scale === 0) return { scale: next, x: frame.x, y: frame.y };
  const k = next / frame.scale;
  return { scale: next, x: px - (px - frame.x) * k, y: py - (py - frame.y) * k };
}

export function clampPan(frame: Frame, image: Size, view: Size): Frame {
  const w = image.w * frame.scale;
  const h = image.h * frame.scale;
  const x = w <= view.w ? (view.w - w) / 2 : Math.min(0, Math.max(view.w - w, frame.x));
  const y = h <= view.h ? (view.h - h) / 2 : Math.min(0, Math.max(view.h - h, frame.y));
  return { scale: frame.scale, x, y };
}

export function zoomPercent(scale: number, actual: number) {
  if (actual <= 0) return 100;
  return Math.round((scale / actual) * 100);
}

const VIDEO = new Set(["mp4", "m4v", "webm", "mov"]);

const AUDIO = new Set(["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus"]);

export function isVideo(name: string) {
  return VIDEO.has(fileKind(name).toLowerCase());
}

export function isAudio(name: string) {
  return AUDIO.has(fileKind(name).toLowerCase());
}

/** Video or audio: anything with a timeline. */
export function isTimed(name: string) {
  return isVideo(name) || isAudio(name);
}

/** Containers the trim can write. Mirrors VIDEO_OUT and AUDIO_OUT in photos.rs. */
export const VIDEO_OUT = ["MP4", "WEBM", "MOV"] as const;
export const AUDIO_OUT = ["MP3", "M4A", "WAV", "FLAC", "OGG"] as const;

export function trimFormats(name: string): string[] {
  const own = fileKind(name);
  const list: string[] = isVideo(name) ? [...VIDEO_OUT, ...AUDIO_OUT] : [...AUDIO_OUT];
  return list.includes(own) ? list : [own, ...list];
}

export type Crop = { x: number; y: number; w: number; h: number };

function placeCrop(box: Crop, image: Size): Crop {
  let { x, y, w, h } = box;
  if (w < 0) {
    x += w;
    w = -w;
  }
  if (h < 0) {
    y += h;
    h = -h;
  }
  x = Math.round(x);
  y = Math.round(y);
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  if (x < 0) {
    w += x;
    x = 0;
  }
  if (y < 0) {
    h += y;
    y = 0;
  }
  w = Math.max(1, Math.min(w, image.w - Math.max(0, x)));
  h = Math.max(1, Math.min(h, image.h - Math.max(0, y)));
  x = Math.max(0, Math.min(x, image.w - w));
  y = Math.max(0, Math.min(y, image.h - h));
  return { x, y, w, h };
}

export function ratioBox(image: Size, ratio: number): Crop {
  let w = image.w;
  let h = Math.max(1, Math.round(w / ratio));
  if (h > image.h) {
    h = image.h;
    w = Math.max(1, Math.round(h * ratio));
  }
  w = Math.min(w, image.w);
  h = Math.min(h, image.h);
  return { x: Math.floor((image.w - w) / 2), y: Math.floor((image.h - h) / 2), w, h };
}

export function keepRatio(box: Crop, image: Size, ratio: number): Crop {
  let w = Math.max(1, box.w);
  let h = Math.max(1, Math.round(w / ratio));
  if (h > image.h) {
    h = image.h;
    w = Math.max(1, Math.round(h * ratio));
  }
  if (w > image.w) {
    w = image.w;
    h = Math.max(1, Math.round(w / ratio));
  }
  const x = Math.round(box.x + box.w / 2 - w / 2);
  const y = Math.round(box.y + box.h / 2 - h / 2);
  return {
    x: Math.max(0, Math.min(x, image.w - w)),
    y: Math.max(0, Math.min(y, image.h - h)),
    w,
    h,
  };
}

export function dragCrop(start: Crop, dx: number, dy: number, image: Size, edge: string): Crop {
  if (edge === "new") {
    return placeCrop(
      { x: Math.min(start.x, start.x + dx), y: Math.min(start.y, start.y + dy), w: Math.abs(dx), h: Math.abs(dy) },
      image,
    );
  }
  if (edge === "move") {
    return {
      x: Math.max(0, Math.min(Math.round(start.x + dx), image.w - start.w)),
      y: Math.max(0, Math.min(Math.round(start.y + dy), image.h - start.h)),
      w: start.w,
      h: start.h,
    };
  }
  let { x, y, w, h } = start;
  if (edge.includes("w")) {
    x += dx;
    w -= dx;
  }
  if (edge.includes("e")) w += dx;
  if (edge.includes("n")) {
    y += dy;
    h -= dy;
  }
  if (edge.includes("s")) h += dy;
  return placeCrop({ x, y, w, h }, image);
}

export function fileKind(name: string) {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  const ext = name.slice(dot + 1).toLowerCase();
  if (ext === "jpeg" || ext === "jpg" || ext === "jpe" || ext === "jfif") return "JPG";
  return ext.toUpperCase();
}

export function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export type Span = { start: number; end: number };

/** Shortest piece the trim keeps, in seconds. */
export const TRIM_GAP = 0.1;

/** Moves one edge of the kept piece to t. The edges never cross and stay inside the video. */
export function moveEdge(span: Span, edge: "start" | "end", t: number, duration: number): Span {
  const at = Math.min(duration, Math.max(0, Number.isFinite(t) ? t : 0));
  if (edge === "start") return { start: Math.max(0, Math.min(at, span.end - TRIM_GAP)), end: span.end };
  return { start: span.start, end: Math.min(duration, Math.max(at, span.start + TRIM_GAP)) };
}

/** Time under clientX on a timeline drawn from left with the given width. */
export function timeAt(clientX: number, left: number, width: number, duration: number) {
  if (width <= 0) return 0;
  return Math.min(duration, Math.max(0, ((clientX - left) / width) * duration));
}

/** m:ss.s, the text the trim fields show. */
export function fineClock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00.0";
  const tenths = Math.round(seconds * 10);
  const mins = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  return `${mins}:${rest.toFixed(1).padStart(4, "0")}`;
}

/** Reads "1:05.5", "65.5" or "1:02:03" into seconds. Returns null for anything else. */
export function parseClock(text: string) {
  const parts = text.trim().replace(",", ".").split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

export function fileWeight(bytes: number) {
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = unit === 0 || value >= 10 ? String(Math.round(value)) : value.toFixed(1);
  return `${text} ${units[unit]}`;
}
