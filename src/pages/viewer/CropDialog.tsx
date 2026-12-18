import { useEffect, useRef, useState, type PointerEvent as PointerEvt } from "react";
import { useI18n } from "../../commons/i18n";
import { dragCrop, keepRatio, ratioBox, type Crop } from "../../services/photos/view";

const RATIOS = [
  { id: "free", label: "ratioFree", value: 0 },
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "3:4", label: "3:4", value: 3 / 4 },
  { id: "3:2", label: "3:2", value: 3 / 2 },
  { id: "16:9", label: "16:9", value: 16 / 9 },
  { id: "9:16", label: "9:16", value: 9 / 16 },
] as const;

const CURSOR: Record<string, string> = {
  move: "move",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  new: "crosshair",
};

function edgeAt(px: number, py: number, box: Crop, slack: number) {
  const nearL = Math.abs(px - box.x) <= slack;
  const nearR = Math.abs(px - (box.x + box.w)) <= slack;
  const nearT = Math.abs(py - box.y) <= slack;
  const nearB = Math.abs(py - (box.y + box.h)) <= slack;
  const overX = px >= box.x - slack && px <= box.x + box.w + slack;
  const overY = py >= box.y - slack && py <= box.y + box.h + slack;
  if ((nearL || nearR) && (nearT || nearB)) return `${nearT ? "n" : "s"}${nearL ? "w" : "e"}`;
  if (nearT && overX) return "n";
  if (nearB && overX) return "s";
  if (nearL && overY) return "w";
  if (nearR && overY) return "e";
  if (px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h) return "move";
  return "new";
}

export function CropDialog({
  src,
  width,
  height,
  busy,
  onClose,
  onApply,
}: {
  src: string;
  width: number;
  height: number;
  busy: boolean;
  onClose: () => void;
  onApply: (x: number, y: number, width: number, height: number, copy: boolean) => void;
}) {
  const { t } = useI18n();
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ edge: string; x: number; y: number; box: Crop; previous: Crop } | null>(null);
  const [box, setBox] = useState<Crop>({ x: 0, y: 0, w: width, h: height });
  const [cursor, setCursor] = useState("crosshair");
  const [ratio, setRatio] = useState(0);
  const [copy, setCopy] = useState(false);
  const image = { w: width, h: height };
  const whole = box.x === 0 && box.y === 0 && box.w === width && box.h === height;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function point(event: PointerEvt<HTMLElement>) {
    const frame = frameRef.current?.getBoundingClientRect();
    if (!frame || frame.width < 1 || frame.height < 1) return null;
    return {
      x: ((event.clientX - frame.left) / frame.width) * width,
      y: ((event.clientY - frame.top) / frame.height) * height,
      slack: (10 / frame.width) * width,
    };
  }

  function onPointerDown(event: PointerEvt<HTMLElement>) {
    const at = point(event);
    if (!at) return;
    const edge = edgeAt(at.x, at.y, box, at.slack);
    drag.current = {
      edge,
      x: at.x,
      y: at.y,
      box: edge === "new" ? { x: at.x, y: at.y, w: 0, h: 0 } : box,
      previous: box,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvt<HTMLElement>) {
    const at = point(event);
    if (!at) return;
    const live = drag.current;
    if (!live) {
      setCursor(CURSOR[edgeAt(at.x, at.y, box, at.slack)] ?? "crosshair");
      return;
    }
    let next = dragCrop(live.box, at.x - live.x, at.y - live.y, image, live.edge);
    if (ratio > 0 && live.edge !== "move") next = keepRatio(next, image, ratio);
    setBox(next);
  }

  function onPointerUp(event: PointerEvt<HTMLElement>) {
    const live = drag.current;
    drag.current = null;
    if (!live || live.edge !== "new") return;
    const at = point(event);
    if (!at) return;
    const drawn = dragCrop(live.box, at.x - live.x, at.y - live.y, { w: width, h: height }, "new");
    if (drawn.w < 4 && drawn.h < 4) setBox(live.previous);
  }

  return (
    <div className="shade" onMouseDown={onClose}>
      <form
        className="modal crop"
        role="dialog"
        aria-modal="true"
        aria-label={t("crop")}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if ((!whole || copy) && !busy) onApply(box.x, box.y, box.w, box.h, copy);
        }}
      >
        <h2>{t("crop")}</h2>
        <p>{copy ? t("copyNote") : t("cropNote")}</p>
        <div
          className="crop-stage"
          ref={frameRef}
          style={{ cursor }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          <img src={src} alt="" draggable={false} />
          <div
            className="crop-rect"
            style={{
              left: `${(box.x / width) * 100}%`,
              top: `${(box.y / height) * 100}%`,
              width: `${(box.w / width) * 100}%`,
              height: `${(box.h / height) * 100}%`,
            }}
          />
        </div>
        <p className="crop-size">
          {box.w} × {box.h}
        </p>
        <div className="segmented" role="radiogroup" aria-label={t("ratio")}>
          {RATIOS.map((item) => (
            <label key={item.id} className="segment">
              <input
                type="radio"
                name="crop-ratio"
                checked={ratio === item.value}
                onChange={() => {
                  setRatio(item.value);
                  if (item.value > 0) setBox(ratioBox(image, item.value));
                }}
              />
              {item.label === "ratioFree" ? t("ratioFree") : item.label}
            </label>
          ))}
        </div>
        <label className="switch">
          <input type="checkbox" checked={copy} onChange={(event) => setCopy(event.target.checked)} />
          <span>{t("saveCopy")}</span>
        </label>
        <div className="actions">
          <button type="button" onClick={onClose}>
            {t("cancel")}
          </button>
          <button type="submit" className="primary" disabled={(whole && !copy) || busy}>
            {t("crop")}
          </button>
        </div>
      </form>
    </div>
  );
}
