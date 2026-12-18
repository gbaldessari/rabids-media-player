import { useEffect, useState } from "react";
import { Languages, Monitor, Moon, MousePointer2, Palette, Sun } from "lucide-react";
import { MAX_CURSOR, MIN_CURSOR, savedCursorSize, setCursorSize, windowsCursorSize } from "../../commons/cursor";
import { LANG_NAMES, LANGS, LangPref, useI18n } from "../../commons/i18n";
import { applyTheme, savedTheme, ThemePref } from "../../commons/theme";
import { setTrailEnabled, trailEnabled } from "../../commons/trail";

const THEME_OPTIONS = [
  ["system", Monitor],
  ["light", Sun],
  ["dark", Moon],
] as const;
const LANG_OPTIONS = ["system", ...LANGS] as const;

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { t, pref, setPref } = useI18n();
  const [theme, setTheme] = useState<ThemePref>(savedTheme);
  const [trail, setTrail] = useState(trailEnabled);
  const [cursor, setCursor] = useState(savedCursorSize);
  const [windowsCursor, setWindowsCursor] = useState(32);
  const themeLabel = { system: t("system"), light: t("light"), dark: t("dark") };
  const langLabel: Record<LangPref, string> = { system: t("system"), ...LANG_NAMES };

  useEffect(() => {
    void windowsCursorSize().then(setWindowsCursor);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const resize = (next: number | null) => {
    setCursor(next);
    void setCursorSize(next);
  };

  return (
    <div className="shade" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={t("settings")}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2>{t("settings")}</h2>
        <h3>
          <Palette />
          {t("appearance")}
        </h3>
        <div className="segmented" role="radiogroup" aria-label={t("theme")}>
          {THEME_OPTIONS.map(([value, Icon]) => (
            <label key={value} className="segment">
              <input
                type="radio"
                name="theme"
                checked={theme === value}
                onChange={() => {
                  setTheme(value);
                  void applyTheme(value);
                }}
              />
              <Icon />
              {themeLabel[value]}
            </label>
          ))}
        </div>
        <h3>
          <Languages />
          {t("language")}
        </h3>
        <div className="segmented" role="radiogroup" aria-label={t("language")}>
          {LANG_OPTIONS.map((value) => (
            <label key={value} className="segment">
              <input type="radio" name="language" checked={pref === value} onChange={() => setPref(value)} />
              {langLabel[value]}
            </label>
          ))}
        </div>
        <h3>
          <MousePointer2 />
          {t("pointer")}
        </h3>
        <label className="switch">
          <input
            type="checkbox"
            checked={trail}
            onChange={(event) => {
              setTrailEnabled(event.target.checked);
              setTrail(event.target.checked);
            }}
          />
          <span>{t("trail")}</span>
        </label>
        <label className="slider">
          <span>{t("cursorSize")}</span>
          <strong>{cursor === null ? t("cursorWindows", { size: windowsCursor }) : `${cursor} px`}</strong>
          <input
            type="range"
            min={MIN_CURSOR}
            max={MAX_CURSOR}
            step={4}
            value={cursor ?? Math.min(MAX_CURSOR, windowsCursor)}
            onChange={(event) => resize(Number(event.target.value))}
          />
        </label>
        <div className="actions">
          <button type="button" disabled={cursor === null} onClick={() => resize(null)}>
            {t("followWindows")}
          </button>
          <button type="button" onClick={onClose}>
            {t("close")}
          </button>
        </div>
      </div>
    </div>
  );
}
