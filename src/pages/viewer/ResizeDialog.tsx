import { useEffect, useState } from "react";
import { useI18n } from "../../commons/i18n";

const MAX = 16000;
const FORMATS = ["PNG", "JPG", "WEBP", "BMP", "GIF", "ICO"] as const;

export function ResizeDialog({
  width,
  height,
  format,
  busy,
  onClose,
  onApply,
}: {
  width: number;
  height: number;
  format: string;
  busy: boolean;
  onClose: () => void;
  onApply: (width: number, height: number, format: string, copy: boolean) => void;
}) {
  const { t } = useI18n();
  const ratio = height > 0 ? width / height : 1;
  const current = (FORMATS as readonly string[]).includes(format) ? format : "PNG";
  const [w, setW] = useState(String(width));
  const [h, setH] = useState(String(height));
  const [kind, setKind] = useState(current);
  const [lock, setLock] = useState(true);
  const [copy, setCopy] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function changeW(value: string) {
    setW(value);
    const next = Number(value);
    if (lock && next > 0) setH(String(Math.max(1, Math.round(next / ratio))));
  }

  function changeH(value: string) {
    setH(value);
    const next = Number(value);
    if (lock && next > 0) setW(String(Math.max(1, Math.round(next * ratio))));
  }

  const nw = Number(w);
  const nh = Number(h);
  const ok =
    Number.isInteger(nw) &&
    Number.isInteger(nh) &&
    nw >= 1 &&
    nh >= 1 &&
    nw <= MAX &&
    nh <= MAX &&
    (copy || nw !== width || nh !== height || kind !== current);

  return (
    <div className="shade" onMouseDown={onClose}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={t("resize")}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (ok && !busy) onApply(nw, nh, kind, copy);
        }}
      >
        <h2>{t("resize")}</h2>
        <p>{copy ? t("copyNote") : t("resizeNote")}</p>
        <div className="size-fields">
          <label>
            {t("width")}
            <input type="number" min={1} max={MAX} value={w} onChange={(event) => changeW(event.target.value)} />
          </label>
          <label>
            {t("height")}
            <input type="number" min={1} max={MAX} value={h} onChange={(event) => changeH(event.target.value)} />
          </label>
          <label className="size-format">
            {t("format")}
            <select value={kind} onChange={(event) => setKind(event.target.value)}>
              {FORMATS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="switch">
          <input type="checkbox" checked={lock} onChange={(event) => setLock(event.target.checked)} />
          <span>{t("keepRatio")}</span>
        </label>
        <label className="switch">
          <input type="checkbox" checked={copy} onChange={(event) => setCopy(event.target.checked)} />
          <span>{t("saveCopy")}</span>
        </label>
        <div className="actions">
          <button type="button" onClick={onClose}>
            {t("cancel")}
          </button>
          <button type="submit" className="primary" disabled={!ok || busy}>
            {t("resize")}
          </button>
        </div>
      </form>
    </div>
  );
}
