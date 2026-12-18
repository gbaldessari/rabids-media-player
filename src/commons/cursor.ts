import { invoke } from "@tauri-apps/api/core";
import { inApp } from "./command";
import arrow from "./cursors/default.svg?raw";
import grab from "./cursors/grab.svg?raw";
import grabbing from "./cursors/grabbing.svg?raw";
import pointer from "./cursors/pointer.svg?raw";

const SIZE = 32;
const KEY = "photos-cursor-size";
export const MIN_CURSOR = 16;
export const MAX_CURSOR = 160;

const CURSORS = [
  ["--cur-default", arrow, 3, 2, "auto"],
  ["--cur-pointer", pointer, 12, 3, "pointer"],
  ["--cur-grab", grab, 15, 15, "grab"],
  ["--cur-grabbing", grabbing, 16, 18, "grabbing"],
] as const;

function inner(file: string) {
  return file.slice(file.indexOf(">") + 1, file.lastIndexOf("</svg>"));
}

function cursorPx(windowsSize: number) {
  return Math.round(Math.min(128, Math.max(12, windowsSize * 0.75)));
}

function paint(windowsSize: number) {
  const px = cursorPx(windowsSize);
  const scale = px / SIZE;
  for (const [name, file, x, y, fallback] of CURSORS) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${SIZE} ${SIZE}">${inner(file)}</svg>`;
    const value = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(x * scale)} ${Math.round(y * scale)}, ${fallback}`;
    document.documentElement.style.setProperty(name, value);
  }
}

export function savedCursorSize(): number | null {
  const value = Number(localStorage.getItem(KEY));
  return value >= MIN_CURSOR && value <= MAX_CURSOR ? value : null;
}

export function windowsCursorSize() {
  if (!inApp()) return Promise.resolve(32);
  return invoke<number>("cursor_size").catch(() => 32);
}

export async function setCursorSize(value: number | null) {
  if (value === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, String(value));
  paint(value ?? (await windowsCursorSize()));
}

export function applyCursorSize() {
  return setCursorSize(savedCursorSize());
}
