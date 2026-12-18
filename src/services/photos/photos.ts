import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { inApp } from "../../commons/command";

export type Photo = { path: string; name: string; bytes: number };
export type Album = { index: number; photos: Photo[] };

const OUTSIDE = "desktop";

export function imageSrc(path: string) {
  return inApp() ? convertFileSrc(path) : path;
}

export async function openImage(paths: string[]): Promise<Album> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke<Album>("open_image", { paths });
}

export async function copyImage(path: string): Promise<void> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke("copy_image", { path });
}

export async function copyPath(path: string): Promise<void> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke("copy_path", { path });
}

export async function setWallpaper(path: string): Promise<void> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke("set_wallpaper", { path });
}

export async function setLockScreen(path: string): Promise<void> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke("set_lock_screen", { path });
}

export async function cropImage(path: string, x: number, y: number, width: number, height: number, copy: boolean): Promise<string> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke<string>("crop_image", { path, x, y, width, height, copy });
}

export async function trimMedia(path: string, start: number, end: number, format: string, copy: boolean): Promise<string> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke<string>("trim_media", { path, start, end, format, copy });
}

export async function saveFrame(path: string, time: number): Promise<string> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke<string>("save_frame", { path, time });
}

export async function resizeImage(path: string, width: number, height: number, format: string, copy: boolean): Promise<string> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke<string>("resize_image", { path, width, height, format, copy });
}

export async function deleteImage(path: string): Promise<void> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke("delete_image", { path });
}

export async function pickImage(): Promise<string | null> {
  if (!inApp()) throw new Error(OUTSIDE);
  return invoke<string | null>("pick_image");
}

let startup: Promise<string | null> | null = null;

export function startupImage(): Promise<string | null> {
  if (!inApp()) return Promise.resolve(null);
  startup ??= invoke<string | null>("startup_image");
  return startup;
}
