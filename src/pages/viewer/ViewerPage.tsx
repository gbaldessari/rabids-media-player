import { useEffect, useRef, useState, type MouseEvent as MouseEvt, type PointerEvent as PointerEvt } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Camera, ChevronLeft, ChevronRight, Copy, Crop, Ellipsis, Expand, FolderOpen, Image, Link, Lock, Music, Pause, Play, Proportions, RotateCcw, RotateCw, Scissors, Trash2, Volume2, VolumeX, Wallpaper, ZoomIn, ZoomOut } from "lucide-react";
import { TitleBar } from "../../commons/components/TitleBar";
import { inApp } from "../../commons/command";
import { explain, useI18n } from "../../commons/i18n";
import { copyImage, copyPath, cropImage, deleteImage, imageSrc, openImage, pickImage, resizeImage, saveFrame, setLockScreen, setWallpaper, startupImage, trimMedia, type Album, type Photo } from "../../services/photos/photos";
import {
  ZOOM_MAX,
  actualScale,
  center,
  clampPan,
  clampScale,
  clock,
  fileKind,
  isAudio,
  isTimed,
  isVideo,
  trimFormats,
  fileWeight,
  fitScale,
  nextScale,
  oriented,
  scaleFloor,
  zoomAt,
  zoomPercent,
  type Frame,
  type Size,
} from "../../services/photos/view";
import { CropDialog } from "./CropDialog";
import { ResizeDialog } from "./ResizeDialog";
import { TrimDialog } from "./TrimDialog";
import { SettingsDialog } from "./SettingsDialog";
import mark from "../../../src-tauri/icons/128x128.png";

type Shot = Size & { path: string };
type Mode = "fit" | "free";
type Drag = { id: number; x: number; y: number; ox: number; oy: number; scale: number; moved: boolean };
type Live = {
  path: string;
  frame: Frame;
  view: Size;
  shot: Shot | null;
  turns: number;
  mode: Mode;
  busy: boolean;
};

const APP = "R.A.B.I.D.S Media Player";

function sameFrame(a: Frame, b: Frame) {
  return a.scale === b.scale && a.x === b.x && a.y === b.y;
}

function goIndex(current: Album, index: number): Album {
  const next = Math.min(current.photos.length - 1, Math.max(0, index));
  return next === current.index ? current : { ...current, index: next };
}

export function ViewerPage() {
  const { t } = useI18n();
  const [album, setAlbum] = useState<Album | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const [turns, setTurns] = useState(0);
  const [mode, setMode] = useState<Mode>("fit");
  const [frame, setFrame] = useState<Frame>({ scale: 1, x: 0, y: 0 });
  const [view, setView] = useState<Size>({ w: 0, h: 0 });
  const [dpr, setDpr] = useState(() => window.devicePixelRatio || 1);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [hover, setHover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [panning, setPanning] = useState(false);
  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [resizeOpen, setResizeOpen] = useState(false);
  const [trimOpen, setTrimOpen] = useState(false);
  const [cropOpen, setCropOpen] = useState(false);
  const [rev, setRev] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const mediaRef = useRef<HTMLVideoElement>(null);
  const [context, setContext] = useState<{ x: number; y: number; side: "left" | "right" } | null>(null);
  const [setAsOpen, setSetAsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const contextRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const drag = useRef<Drag | null>(null);
  const gestureMoved = useRef(false);
  const ticket = useRef(0);
  const photo: Photo | null = album ? (album.photos[album.index] ?? null) : null;
  const path = photo?.path ?? "";
  const ready = shot !== null && shot.path === path && path !== "";
  const image = ready && shot ? oriented(shot, turns) : null;
  const actual = actualScale(dpr);
  const display =
    image && view.w > 0
      ? mode === "fit"
        ? center(image, view, fitScale(image, view, actual))
        : clampPan(frame, image, view)
      : null;
  const canPan = !!display && !!image && (image.w * display.scale > view.w + 1 || image.h * display.scale > view.h + 1);
  const live = useRef<Live>({ path, frame, view, shot, turns, mode, busy });
  live.current = { path, frame: display && mode === "fit" ? display : frame, view, shot, turns, mode, busy };

  const pathRef = useRef(path);
  pathRef.current = path;

  function pictureOf(box: Live) {
    if (!box.shot || box.shot.path !== box.path || box.view.w < 1 || box.view.h < 1) return null;
    return { image: oriented(box.shot, box.turns), view: box.view, shot: box.shot };
  }

  function applyFrame(next: Frame, nextMode: Mode) {
    live.current.frame = next;
    live.current.mode = nextMode;
    setMode(nextMode);
    setFrame((prev) => (sameFrame(prev, next) ? prev : next));
  }

  function goTo(index: number) {
    setAlbum((current) => (current ? goIndex(current, index) : current));
  }

  function go(delta: number) {
    setAlbum((current) => (current ? goIndex(current, current.index + delta) : current));
  }

  async function load(target: string | string[]) {
    const mine = ++ticket.current;
    const paths = Array.isArray(target) ? target : [target];
    try {
      const next = await openImage(paths);
      if (mine !== ticket.current) return;
      setAlbum(next);
      setError(null);
    } catch (err) {
      if (mine !== ticket.current) return;
      setError(explain(err, t));
    }
  }

  async function browse() {
    if (live.current.busy) return;
    setBusy(true);
    live.current.busy = true;
    try {
      const picked = await pickImage();
      if (picked) await load(picked);
    } catch (err) {
      setError(explain(err, t));
    } finally {
      live.current.busy = false;
      setBusy(false);
    }
  }

  function fit() {
    setMode("fit");
    live.current.mode = "fit";
  }

  function showActual() {
    const box = pictureOf(live.current);
    if (!box) return;
    const scale = actualScale(window.devicePixelRatio || 1);
    applyFrame(clampPan(center(box.image, box.view, scale), box.image, box.view), "free");
  }

  function zoomTo(scale: number, px: number, py: number) {
    const box = pictureOf(live.current);
    if (!box) return;
    const zoomed = clampPan(zoomAt(live.current.frame, scale, px, py), box.image, box.view);
    applyFrame(zoomed, "free");
  }

  function zoomBy(factor: number) {
    const box = pictureOf(live.current);
    if (!box) return;
    const pixel = actualScale(window.devicePixelRatio || 1);
    const min = scaleFloor(fitScale(box.image, box.view, pixel));
    zoomTo(clampScale(live.current.frame.scale * factor, min, ZOOM_MAX), box.view.w / 2, box.view.h / 2);
  }

  function rotate(delta: number) {
    setTurns((value) => (value + delta + 4) % 4);
    fit();
  }

  function closeTop() {
    if (askDelete) {
      setAskDelete(false);
      return true;
    }
    if (cropOpen) {
      setCropOpen(false);
      return true;
    }
    if (resizeOpen) {
      setResizeOpen(false);
      return true;
    }
    if (trimOpen) {
      setTrimOpen(false);
      return true;
    }
    if (settings) {
      setSettings(false);
      return true;
    }
    if (menu) {
      setMenu(false);
      return true;
    }
    if (context) {
      setContext(null);
      return true;
    }
    return false;
  }

  async function confirmDelete() {
    if (!photo) return;
    const gone = photo.path;
    try {
      await deleteImage(gone);
      setAlbum((current) => {
        if (!current) return current;
        const photos = current.photos.filter((item) => item.path !== gone);
        if (photos.length === 0) return null;
        return { photos, index: Math.min(current.index, photos.length - 1) };
      });
      setAskDelete(false);
      setError(null);
    } catch (err) {
      setError(explain(err, t));
    }
  }

  function askRemove() {
    if (photo) setAskDelete(true);
  }

  function togglePlay() {
    const node = mediaRef.current;
    if (!node) return;
    if (node.paused) void node.play();
    else node.pause();
  }

  function seek(value: number) {
    const node = mediaRef.current;
    if (!node) return;
    node.currentTime = value;
    setTime(value);
  }

  function changeVolume(value: number) {
    const node = mediaRef.current;
    setVolume(value);
    if (!node) return;
    node.volume = value;
    node.muted = value === 0;
  }

  async function applyResize(width: number, height: number, format: string, copy: boolean) {
    if (!photo) return;
    setBusy(true);
    try {
      const saved = await resizeImage(photo.path, width, height, format.toLowerCase(), copy);
      setRev((value) => value + 1);
      await load(saved);
      setResizeOpen(false);
    } catch (err) {
      setError(explain(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function grabFrame() {
    const node = mediaRef.current;
    if (!photo || !node) return;
    node.pause();
    setBusy(true);
    try {
      const saved = await saveFrame(photo.path, node.currentTime);
      await load(photo.path);
      setStatus(t("frameSaved", { name: saved.slice(saved.lastIndexOf("\\") + 1) }));
    } catch (err) {
      setError(explain(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function applyTrim(start: number, end: number, format: string, copy: boolean) {
    if (!photo) return;
    mediaRef.current?.pause();
    setBusy(true);
    try {
      const saved = await trimMedia(photo.path, start, end, format, copy);
      setRev((value) => value + 1);
      await load(saved);
      setTrimOpen(false);
    } catch (err) {
      setError(explain(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function applyCrop(x: number, y: number, width: number, height: number, copy: boolean) {
    if (!photo) return;
    setBusy(true);
    try {
      const saved = await cropImage(photo.path, x, y, width, height, copy);
      setRev((value) => value + 1);
      await load(saved);
      setCropOpen(false);
    } catch (err) {
      setError(explain(err, t));
    } finally {
      setBusy(false);
    }
  }

  function openContext(event: MouseEvt<HTMLElement>) {
    event.preventDefault();
    if (!photo || (event.target as HTMLElement).closest("button, .menu, .context")) return;
    setMenu(false);
    setSetAsOpen(false);
    const side = event.clientX > window.innerWidth - 460 ? "left" : "right";
    const x = Math.max(8, Math.min(event.clientX, window.innerWidth - 248));
    const y = Math.max(8, Math.min(event.clientY, window.innerHeight - 196));
    setContext({ x, y, side });
  }

  async function runContext(action: () => Promise<void>) {
    setContext(null);
    try {
      await action();
    } catch (err) {
      setError(explain(err, t));
    }
  }

  const act = useRef({ go, goTo, zoomBy, zoomTo, fit, showActual, browse, closeTop, askRemove, togglePlay });
  act.current = { go, goTo, zoomBy, zoomTo, fit, showActual, browse, closeTop, askRemove, togglePlay };

  useEffect(() => {
    setTurns(0);
    setMode("fit");
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setError(null);
    if (isTimed(path)) {
      setResizeOpen(false);
      setCropOpen(false);
    } else {
      setTrimOpen(false);
    }
  }, [path]);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(null), 3500);
    return () => window.clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    const title = photo?.name ?? APP;
    document.title = title;
    if (!inApp()) return;
    void getCurrentWindow().setTitle(title);
  }, [photo?.name]);

  useEffect(() => {
    document.documentElement.dataset.panning = panning ? "yes" : "no";
    return () => {
      delete document.documentElement.dataset.panning;
    };
  }, [panning]);

  useEffect(() => {
    const sync = () => {
      const next = window.devicePixelRatio || 1;
      setDpr((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const read = () => {
      const next = { w: node.clientWidth, h: node.clientHeight };
      setView((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (isTimed(live.current.path)) return;
      const box = pictureOf(live.current);
      if (!box) return;
      const pixel = actualScale(window.devicePixelRatio || 1);
      const min = scaleFloor(fitScale(box.image, box.view, pixel));
      const rect = node.getBoundingClientRect();
      const scale = nextScale(live.current.frame.scale, event.deltaY, min, ZOOM_MAX);
      act.current.zoomTo(scale, event.clientX - rect.left, event.clientY - rect.top);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      node.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    if (!shot || shot.path !== path || view.w < 1 || view.h < 1) return;
    const picture = oriented(shot, turns);
    const next =
      mode === "fit"
        ? center(picture, view, fitScale(picture, view, actualScale(dpr)))
        : clampPan(live.current.frame, picture, view);
    live.current.frame = next;
    setFrame((prev) => (sameFrame(prev, next) ? prev : next));
  }, [mode, shot, path, view, turns, dpr]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || event.altKey || event.metaKey) return;
      const key = event.key;
      if (key !== "Escape" && document.querySelector(".shade")) return;
      if (key === "ArrowLeft" || key === "PageUp") {
        event.preventDefault();
        act.current.go(-1);
        return;
      }
      if (key === " " && !event.shiftKey && isTimed(live.current.path)) {
        event.preventDefault();
        act.current.togglePlay();
        return;
      }
      if (key === "ArrowRight" || key === "PageDown" || (key === " " && !event.shiftKey)) {
        event.preventDefault();
        act.current.go(1);
        return;
      }
      if (key === " " && event.shiftKey) {
        event.preventDefault();
        act.current.go(-1);
        return;
      }
      if (key === "Home") {
        event.preventDefault();
        act.current.goTo(0);
        return;
      }
      if (key === "End") {
        event.preventDefault();
        act.current.goTo(Number.MAX_SAFE_INTEGER);
        return;
      }
      if (event.ctrlKey && key.toLowerCase() === "o") {
        event.preventDefault();
        if (!event.repeat) void act.current.browse();
        return;
      }
      if (key === "+" || key === "=" || event.code === "NumpadAdd") {
        event.preventDefault();
        act.current.zoomBy(1.25);
        return;
      }
      if (key === "-" || key === "_" || event.code === "NumpadSubtract") {
        event.preventDefault();
        act.current.zoomBy(1 / 1.25);
        return;
      }
      if (key === "0" || event.code === "Numpad0") {
        event.preventDefault();
        act.current.fit();
        return;
      }
      if (key === "1" || event.code === "Numpad1") {
        event.preventDefault();
        act.current.showActual();
        return;
      }
      if (key === "Delete") {
        event.preventDefault();
        act.current.askRemove();
        return;
      }
      if (key === "Escape") {
        if (act.current.closeTop()) return;
        if (!inApp()) return;
        const win = getCurrentWindow();
        void win.isFullscreen().then((full) => {
          if (full) void win.setFullscreen(false);
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      setMenu(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [menu]);

  useEffect(() => {
    if (!context) return;
    const close = (event: PointerEvent) => {
      if (event.button === 2) return;
      if (contextRef.current?.contains(event.target as Node)) return;
      setContext(null);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [context]);

  useEffect(() => {
    let dead = false;
    void startupImage().then((opened) => {
      if (!dead && opened) void load(opened);
    });
    if (!inApp()) {
      return () => {
        dead = true;
      };
    }
    let unlisten = () => {};
    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === "enter" || event.payload.type === "over") setHover(true);
        if (event.payload.type === "leave") setHover(false);
        if (event.payload.type === "drop") {
          setHover(false);
          if (event.payload.paths.length) void load(event.payload.paths);
        }
      })
      .then((fn) => {
        if (dead) fn();
        else unlisten = fn;
      })
      .catch(() => {});
    return () => {
      dead = true;
      unlisten();
    };
  }, []);

  function showMedia(opened: string | undefined, w: number, h: number) {
    if (!opened || opened !== pathRef.current) return;
    if (w < 1 || h < 1) {
      setShot(null);
      setError(t("showFailed"));
      return;
    }
    setError(null);
    setShot({ path: opened, w, h });
  }

  /** Audio has no picture, so a 0 × 0 shot marks it ready. */
  function showAudio(opened: string | undefined) {
    if (!opened || opened !== pathRef.current) return;
    setError(null);
    setShot({ path: opened, w: 0, h: 0 });
  }

  function failMedia(opened: string | undefined) {
    if (opened !== pathRef.current) return;
    setShot(null);
    setError(t("showFailed"));
  }

  function onPointerDown(event: PointerEvt<HTMLElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, video")) return;
    const current = live.current.frame;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ox: current.x,
      oy: current.y,
      scale: current.scale,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvt<HTMLElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved && Math.hypot(dx, dy) < 4) return;
    current.moved = true;
    const box = pictureOf(live.current);
    if (!box) return;
    if (box.image.w * current.scale <= box.view.w && box.image.h * current.scale <= box.view.h) return;
    setPanning(true);
    const zoomed = clampPan({ scale: current.scale, x: current.ox + dx, y: current.oy + dy }, box.image, box.view);
    applyFrame(zoomed, "free");
  }

  function endDrag(event: PointerEvt<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return;
    gestureMoved.current = drag.current.moved;
    drag.current = null;
    setPanning(false);
  }

  function onDoubleClick(event: MouseEvt<HTMLElement>) {
    if (isTimed(live.current.path)) return;
    if ((event.target as HTMLElement).closest("button")) return;
    if (gestureMoved.current) {
      gestureMoved.current = false;
      return;
    }
    if (live.current.mode === "fit") showActual();
    else fit();
  }

  const atActual = !!display && Math.abs(display.scale - actual) / actual < 0.02;
  const frameStyle =
    display && image
      ? {
          width: image.w,
          height: image.h,
          transform: `translate(${Math.round(display.x)}px, ${Math.round(display.y)}px) scale(${display.scale})`,
        }
      : undefined;
  const imgStyle =
    image && shot
      ? {
          width: shot.w,
          height: shot.h,
          left: (image.w - shot.w) / 2,
          top: (image.h - shot.h) / 2,
          transform: turns ? `rotate(${turns * 90}deg)` : undefined,
        }
      : undefined;

  return (
    <>
      <TitleBar
        title={photo?.name ?? APP}
        meta={
          ready && shot && photo
            ? [shot.w ? `${shot.w} × ${shot.h}` : "", fileKind(photo.name), fileWeight(photo.bytes)].filter(Boolean).join(" · ")
            : ""
        }
      />
      <main
        className="stage"
        ref={stageRef}
        data-pan={canPan ? "yes" : "no"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={onDoubleClick}
        onContextMenu={openContext}
      >
        {photo && isTimed(photo.name) && (
          <video
            ref={mediaRef}
            className="player"
            key={`${photo.path}:${rev}`}
            src={rev ? `${imageSrc(photo.path)}?v=${rev}` : imageSrc(photo.path)}
            autoPlay
            playsInline
            hidden={isAudio(photo.name)}
            data-path={photo.path}
            onLoadedMetadata={(event) => {
              const node = event.currentTarget;
              node.volume = volume;
              if (isAudio(photo.name)) showAudio(node.dataset.path);
              else if (node.videoWidth > 0 && node.videoHeight > 0) showMedia(node.dataset.path, node.videoWidth, node.videoHeight);
              setDuration(Number.isFinite(node.duration) ? node.duration : 0);
            }}
            onResize={(event) => {
              const node = event.currentTarget;
              if (node.videoWidth > 0 && node.videoHeight > 0) showMedia(node.dataset.path, node.videoWidth, node.videoHeight);
            }}
            onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={(event) => {
              const node = event.currentTarget;
              if (node.dataset.path !== pathRef.current || node.error?.code === 1) return;
              setShot(null);
              setError(t("playFailed"));
            }}
          />
        )}
        {photo && isAudio(photo.name) && (
          <div className="audio-card" data-playing={playing ? "yes" : "no"}>
            <Music aria-hidden="true" />
            <span>{photo.name}</span>
          </div>
        )}
        {photo && !isTimed(photo.name) && (
          <div className="frame" style={frameStyle} data-ready={display ? "yes" : "no"}>
            <img
              key={`${photo.path}:${rev}`}
              src={rev ? `${imageSrc(photo.path)}?v=${rev}` : imageSrc(photo.path)}
              alt={photo.name}
              draggable={false}
              data-path={photo.path}
              style={imgStyle}
              onLoad={(event) => showMedia(event.currentTarget.dataset.path, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
              onError={(event) => failMedia(event.currentTarget.dataset.path)}
            />
          </div>
        )}
        <div className="crt" aria-hidden="true" />
        {!photo && (
          <div className="empty">
            <img className="mark" src={mark} alt="" width={112} height={112} draggable={false} />
            <h1>{t("drag")}</h1>
          </div>
        )}
        {photo && !ready && !error && <p className="loading">{t("loading")}</p>}
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        {status && !error && (
          <p className="notice ok" role="status">
            {status}
          </p>
        )}
        {hover && <div className="drop">{t("drop")}</div>}
        <div className="bar" role="toolbar" aria-label={t("viewer")}>
          <button type="button" className="tool" aria-label={t("open")} title={`${t("open")} (Ctrl+O)`} onClick={() => void browse()} disabled={busy}>
            <FolderOpen />
          </button>
          <span className="sep" aria-hidden="true" />
          <button type="button" className="tool" aria-label={t("prev")} title={t("prev")} onClick={() => go(-1)} disabled={!album || album.index <= 0}>
            <ChevronLeft />
          </button>
          <span className="count">{album ? `${album.index + 1} / ${album.photos.length}` : "—"}</span>
          <button
            type="button"
            className="tool"
            aria-label={t("next")}
            title={t("next")}
            onClick={() => go(1)}
            disabled={!album || album.index >= album.photos.length - 1}
          >
            <ChevronRight />
          </button>
          <span className="sep" aria-hidden="true" />
          {photo && isTimed(photo.name) ? (
            <>
              <button type="button" className="tool" aria-label={playing ? t("pause") : t("play")} title={playing ? t("pause") : t("play")} onClick={togglePlay} disabled={!ready}>
                {playing ? <Pause /> : <Play />}
              </button>
              <span className="time">
                {clock(time)} / {clock(duration)}
              </span>
              <input
                className="seek"
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(time, duration || 0)}
                aria-label={t("play")}
                disabled={!ready || duration === 0}
                onChange={(event) => seek(Number(event.target.value))}
              />
              <button type="button" className="tool" aria-label={volume === 0 ? t("unmute") : t("mute")} title={volume === 0 ? t("unmute") : t("mute")} onClick={() => changeVolume(volume === 0 ? 1 : 0)}>
                {volume === 0 ? <VolumeX /> : <Volume2 />}
              </button>
              <input
                className="vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label={t("unmute")}
                onChange={(event) => changeVolume(Number(event.target.value))}
              />
            </>
          ) : (
            <>
              <button type="button" className="tool" aria-label={t("zoomOut")} title={`${t("zoomOut")} (−)`} onClick={() => zoomBy(1 / 1.25)} disabled={!ready}>
                <ZoomOut />
              </button>
              <button
                type="button"
                className="tool pct"
                data-on={atActual ? "true" : "false"}
                aria-label={t("actual")}
                title={`${t("actual")} (1)`}
                onClick={showActual}
                disabled={!ready}
              >
                {display ? `${zoomPercent(display.scale, actual)}%` : "—"}
              </button>
              <button type="button" className="tool" aria-label={t("zoomIn")} title={`${t("zoomIn")} (+)`} onClick={() => zoomBy(1.25)} disabled={!ready}>
                <ZoomIn />
              </button>
              <button type="button" className="tool" data-on={mode === "fit" ? "true" : "false"} aria-label={t("fit")} title={`${t("fit")} (0)`} onClick={fit} disabled={!ready}>
                <Expand />
              </button>
              <span className="sep" aria-hidden="true" />
              <button type="button" className="tool" aria-label={t("rotLeft")} title={t("rotLeft")} onClick={() => rotate(-1)} disabled={!ready}>
                <RotateCcw />
              </button>
              <button type="button" className="tool" aria-label={t("rotRight")} title={t("rotRight")} onClick={() => rotate(1)} disabled={!ready}>
                <RotateCw />
              </button>
            </>
          )}
          <span className="sep" aria-hidden="true" />
          <div className="more" ref={menuRef}>
            <button
              type="button"
              className="tool"
              aria-label={t("more")}
              title={t("more")}
              aria-expanded={menu}
              onClick={() => setMenu((open) => !open)}
            >
              <Ellipsis />
            </button>
            {menu && (
              <div className="menu" role="menu">
                <button
                  type="button"
                  className="danger"
                  role="menuitem"
                  disabled={!photo}
                  onClick={() => {
                    setMenu(false);
                    setAskDelete(true);
                  }}
                >
                  <Trash2 />
                  {t("remove")}
                </button>
                {!(photo && isTimed(photo.name)) && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!ready}
                    onClick={() => {
                      setMenu(false);
                      setResizeOpen(true);
                    }}
                  >
                    <Proportions />
                    {t("resize")}
                  </button>
                )}
                {!(photo && isTimed(photo.name)) && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!ready}
                    onClick={() => {
                      setMenu(false);
                      setCropOpen(true);
                    }}
                  >
                    <Crop />
                    {t("crop")}
                  </button>
                )}
                {photo && isTimed(photo.name) && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!ready || duration <= 0}
                    onClick={() => {
                      setMenu(false);
                      mediaRef.current?.pause();
                      setTrimOpen(true);
                    }}
                  >
                    <Scissors />
                    {isAudio(photo.name) ? t("trimAudio") : t("trim")}
                  </button>
                )}
                {photo && isVideo(photo.name) && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!ready || busy}
                    onClick={() => {
                      setMenu(false);
                      void grabFrame();
                    }}
                  >
                    <Camera />
                    {t("saveFrame")}
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    setSettings(true);
                  }}
                >
                  {t("settings")}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
      {context && photo && (
        <div
          ref={contextRef}
          className="context"
          data-side={context.side}
          role="menu"
          style={{ left: context.x, top: context.y }}
          onContextMenu={(event) => event.preventDefault()}
        >
          <button type="button" role="menuitem" onClick={() => void runContext(() => copyImage(photo.path))}>
            <Copy />
            {t("copy")}
          </button>
          <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => {
              setContext(null);
              setAskDelete(true);
            }}
          >
            <Trash2 />
            {t("remove")}
          </button>
          <button type="button" role="menuitem" onClick={() => void runContext(() => copyPath(photo.path))}>
            <Link />
            {t("copyPath")}
          </button>
          {!isTimed(photo.name) && (
            <div
              className="context-branch"
              onMouseEnter={() => setSetAsOpen(true)}
              onMouseLeave={() => setSetAsOpen(false)}
            >
              <button type="button" role="menuitem" aria-expanded={setAsOpen} onClick={() => setSetAsOpen((open) => !open)}>
                <Image />
                {t("setAs")}
                <ChevronRight className="context-chevron" size={14} />
              </button>
              {setAsOpen && (
                <div className="context-sub" role="menu">
                  <button type="button" role="menuitem" onClick={() => void runContext(() => setLockScreen(photo.path))}>
                    <Lock />
                    {t("lockScreen")}
                  </button>
                  <button type="button" role="menuitem" onClick={() => void runContext(() => setWallpaper(photo.path))}>
                    <Wallpaper />
                    {t("wallpaper")}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {askDelete && photo && (
        <div className="shade" onMouseDown={() => setAskDelete(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={t("removeAsk", { name: photo.name })} onMouseDown={(event) => event.stopPropagation()}>
            <h2>{t("removeAsk", { name: photo.name })}</h2>
            <p>{t("removeBody")}</p>
            <div className="actions">
              <button type="button" onClick={() => setAskDelete(false)}>
                {t("cancel")}
              </button>
              <button type="button" className="danger" onClick={() => void confirmDelete()}>
                {t("remove")}
              </button>
            </div>
          </div>
        </div>
      )}
      {cropOpen && ready && shot && photo && (
        <CropDialog
          src={rev ? `${imageSrc(photo.path)}?v=${rev}` : imageSrc(photo.path)}
          width={shot.w}
          height={shot.h}
          busy={busy}
          onClose={() => setCropOpen(false)}
          onApply={(x, y, width, height, copy) => void applyCrop(x, y, width, height, copy)}
        />
      )}
      {resizeOpen && ready && shot && photo && (
        <ResizeDialog
          width={shot.w}
          height={shot.h}
          format={fileKind(photo.name)}
          busy={busy}
          onClose={() => setResizeOpen(false)}
          onApply={(width, height, format, copy) => void applyResize(width, height, format, copy)}
        />
      )}
      {trimOpen && ready && photo && isTimed(photo.name) && duration > 0 && (
        <TrimDialog
          src={rev ? `${imageSrc(photo.path)}?v=${rev}` : imageSrc(photo.path)}
          audio={isAudio(photo.name)}
          formats={trimFormats(photo.name)}
          duration={duration}
          startAt={mediaRef.current?.currentTime ?? 0}
          busy={busy}
          onClose={() => setTrimOpen(false)}
          onApply={(start, end, format, copy) => void applyTrim(start, end, format, copy)}
        />
      )}
      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    </>
  );
}
