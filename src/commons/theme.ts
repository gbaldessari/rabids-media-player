import { getCurrentWindow } from "@tauri-apps/api/window";
import { inApp } from "./command";

export type ThemePref = "system" | "light" | "dark";

const KEY = "photos-theme";

export function savedTheme(): ThemePref {
  const value = localStorage.getItem(KEY);
  return value === "light" || value === "dark" ? value : "system";
}

let media: MediaQueryList | null = null;
let onScheme: (() => void) | null = null;

function resolved(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(pref: ThemePref) {
  localStorage.setItem(KEY, pref);
  if (media && onScheme) media.removeEventListener("change", onScheme);
  media = null;
  onScheme = null;
  const paint = () => {
    document.documentElement.dataset.theme = resolved(pref);
  };
  paint();
  if (pref === "system") {
    media = window.matchMedia("(prefers-color-scheme: light)");
    onScheme = paint;
    media.addEventListener("change", onScheme);
  }
  if (!inApp()) return Promise.resolve();
  try {
    return getCurrentWindow().setTheme(pref === "system" ? null : pref);
  } catch {
    return Promise.resolve();
  }
}
