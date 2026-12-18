import { useEffect, useRef, useState, type KeyboardEvent as KeyEvt, type PointerEvent as PointerEvt } from "react";
import { Pause, Play } from "lucide-react";
import { useI18n } from "../../commons/i18n";
import { fineClock, moveEdge, parseClock, timeAt, type Span } from "../../services/photos/view";

const THUMBS = 12;
const THUMB_W = 160;
const THUMB_H = 90;

type Edge = "start" | "end";

/** Draws THUMBS frames side by side. A second video seeks through the file so the preview keeps its place. */
function useFilmstrip(src: string, duration: number) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !src || duration <= 0) return;
    let dead = false;
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.src = src;
    const seek = (t: number) =>
      new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error("thumb"));
        video.currentTime = t;
      });
    video.onloadeddata = async () => {
      for (let i = 0; i < THUMBS && !dead; i++) {
        try {
          await seek(((i + 0.5) * duration) / THUMBS);
        } catch {
          return;
        }
        if (dead) return;
        const vw = video.videoWidth || THUMB_W;
        const vh = video.videoHeight || THUMB_H;
        const scale = Math.max(THUMB_W / vw, THUMB_H / vh);
        const sw = THUMB_W / scale;
        const sh = THUMB_H / scale;
        ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, i * THUMB_W, 0, THUMB_W, THUMB_H);
      }
    };
    return () => {
      dead = true;
      video.removeAttribute("src");
      video.load();
    };
  }, [src, duration]);

  return canvasRef;
}

export function TrimDialog({
  src,
  audio,
  formats,
  duration,
  startAt,
  busy,
  onClose,
  onApply,
}: {
  src: string;
  audio: boolean;
  formats: string[];
  duration: number;
  startAt: number;
  busy: boolean;
  onClose: () => void;
  onApply: (start: number, end: number, format: string, copy: boolean) => void;
}) {
  const { t } = useI18n();
  const previewRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; kind: Edge | "seek" } | null>(null);
  const filmRef = useFilmstrip(audio ? "" : src, duration);
  const [span, setSpan] = useState<Span>({ start: 0, end: duration });
  const [now, setNow] = useState(Math.min(Math.max(0, startAt), duration));
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState<{ edge: Edge; text: string } | null>(null);
  const [format, setFormat] = useState(formats[0] ?? "");
  const [copy, setCopy] = useState(true);
  const live = useRef({ span, now });
  live.current = { span, now };

  const title = audio ? t("trimAudio") : t("trim");
  const same = format === formats[0];
  const whole = span.start <= 0.05 && span.end >= duration - 0.05;
  const ok = !busy && (copy || !whole || !same);
  const note = [copy ? t("copyNote") : t("trimNote"), !same ? t("trimEncode") : audio ? "" : t("trimKeyframe")].filter(Boolean).join(" ");

  function seekTo(time: number) {
    const node = previewRef.current;
    const at = Math.min(duration, Math.max(0, time));
    if (node) node.currentTime = at;
    setNow(at);
  }

  function setEdge(edge: Edge, time: number) {
    const next = moveEdge(live.current.span, edge, time, duration);
    setSpan(next);
    seekTo(edge === "start" ? next.start : next.end);
  }

  function togglePreview() {
    const node = previewRef.current;
    if (!node) return;
    if (!node.paused) {
      node.pause();
      return;
    }
    const { start, end } = live.current.span;
    if (node.currentTime < start || node.currentTime >= end - 0.05) node.currentTime = start;
    void node.play();
  }

  useEffect(() => {
    const node = previewRef.current;
    if (node) node.currentTime = now;
    // Only the first frame comes from the main player. After that the dialog owns the position.
  }, []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const node = previewRef.current;
      if (node) {
        const { end } = live.current.span;
        if (node.currentTime >= end) {
          node.pause();
          node.currentTime = end;
        }
        setNow(node.currentTime);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "BUTTON" || event.ctrlKey || event.altKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === " ") {
        event.preventDefault();
        togglePreview();
      } else if (key === "i") {
        setEdge("start", live.current.now);
      } else if (key === "o") {
        setEdge("end", live.current.now);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // setEdge and togglePreview read live refs, so the listener stays valid.
  }, [onClose]);

  function pointerTime(event: PointerEvt<HTMLElement>) {
    const box = trackRef.current?.getBoundingClientRect();
    return box ? timeAt(event.clientX, box.left, box.width, duration) : 0;
  }

  function onTrackDown(event: PointerEvt<HTMLDivElement>) {
    if (event.button !== 0) return;
    const handle = (event.target as HTMLElement).closest<HTMLElement>("[data-edge]");
    const kind = (handle?.dataset.edge as Edge | undefined) ?? "seek";
    drag.current = { id: event.pointerId, kind };
    event.currentTarget.dataset.drag = "yes";
    event.currentTarget.setPointerCapture(event.pointerId);
    previewRef.current?.pause();
    if (kind === "seek") seekTo(pointerTime(event));
    else handle?.focus();
  }

  function onTrackMove(event: PointerEvt<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const time = pointerTime(event);
    if (current.kind === "seek") seekTo(time);
    else setEdge(current.kind, time);
  }

  function onTrackUp(event: PointerEvt<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.drag;
  }

  function onHandleKey(edge: Edge, event: KeyEvt<HTMLDivElement>) {
    const step = event.shiftKey ? 1 : 0.1;
    const value = span[edge];
    let next: number | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = value - step;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") next = value + step;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = duration;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    setEdge(edge, next);
  }

  function commitDraft() {
    if (!draft) return;
    const value = parseClock(draft.text);
    if (value !== null) setEdge(draft.edge, value);
    setDraft(null);
  }

  const pct = (time: number) => `${(duration > 0 ? time / duration : 0) * 100}%`;

  function field(edge: Edge, label: string) {
    const text = draft?.edge === edge ? draft.text : fineClock(span[edge]);
    return (
      <label>
        {label}
        <input
          value={text}
          inputMode="decimal"
          aria-invalid={draft?.edge === edge && parseClock(draft.text) === null}
          onChange={(event) => setDraft({ edge, text: event.target.value })}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitDraft();
            }
          }}
        />
      </label>
    );
  }

  function handle(edge: Edge, label: string) {
    return (
      <div
        className="trim-handle"
        data-edge={edge}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration * 10) / 10}
        aria-valuenow={Math.round(span[edge] * 10) / 10}
        aria-valuetext={fineClock(span[edge])}
        style={{ left: pct(span[edge]) }}
        onKeyDown={(event) => onHandleKey(edge, event)}
      />
    );
  }

  return (
    <div className="shade" onMouseDown={onClose}>
      <form
        className="modal trim"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (ok) onApply(span.start, span.end, same ? "" : format.toLowerCase(), copy);
        }}
      >
        <h2>{title}</h2>
        <video
          ref={previewRef}
          className="trim-preview"
          hidden={audio}
          src={src}
          playsInline
          preload="auto"
          onClick={togglePreview}
          onPlay={() => setPlaying(true)}
          onPause={() => {
            setPlaying(false);
            if (previewRef.current) setNow(previewRef.current.currentTime);
          }}
          onSeeked={(event) => setNow(event.currentTarget.currentTime)}
        />
        <div className="trim-transport">
          <button type="button" className="tool" aria-label={playing ? t("pause") : t("play")} title={`${playing ? t("pause") : t("play")} (Espacio)`} onClick={togglePreview}>
            {playing ? <Pause /> : <Play />}
          </button>
          <span className="trim-clock">
            {fineClock(now)} / {fineClock(duration)}
          </span>
          <span className="trim-length">{fineClock(span.end - span.start)}</span>
        </div>
        <div
          ref={trackRef}
          className="trim-track"
          data-audio={audio ? "yes" : undefined}
          onPointerDown={onTrackDown}
          onPointerMove={onTrackMove}
          onPointerUp={onTrackUp}
          onPointerCancel={onTrackUp}
        >
          <canvas ref={filmRef} className="trim-film" width={THUMBS * THUMB_W} height={THUMB_H} aria-hidden="true" />
          <div className="trim-cut" style={{ left: 0, width: pct(span.start) }} />
          <div className="trim-cut" style={{ left: pct(span.end), right: 0 }} />
          <div className="trim-keep" style={{ left: pct(span.start), width: pct(span.end - span.start) }} />
          <div className="trim-head" style={{ left: pct(now) }} />
          {handle("start", t("trimStart"))}
          {handle("end", t("trimEnd"))}
        </div>
        <div className="size-fields">
          {field("start", t("trimStart"))}
          {field("end", t("trimEnd"))}
          <button type="button" title={`${t("markStart")} (I)`} onClick={() => setEdge("start", now)}>
            {t("markStart")}
          </button>
          <button type="button" title={`${t("markEnd")} (O)`} onClick={() => setEdge("end", now)}>
            {t("markEnd")}
          </button>
          <label className="size-format">
            {t("format")}
            <select value={format} onChange={(event) => setFormat(event.target.value)}>
              {formats.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>{note}</p>
        <label className="switch">
          <input type="checkbox" checked={copy} onChange={(event) => setCopy(event.target.checked)} />
          <span>{t("saveCopy")}</span>
        </label>
        <div className="actions">
          <button type="button" onClick={onClose}>
            {t("cancel")}
          </button>
          <button type="submit" className="primary" disabled={!ok}>
            {title}
          </button>
        </div>
      </form>
    </div>
  );
}
