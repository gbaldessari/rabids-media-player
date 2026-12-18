import {
  actualScale,
  center,
  clampPan,
  fitScale,
  nextScale,
  oriented,
  scaleFloor,
  clock,
  fineClock,
  parseClock,
  moveEdge,
  timeAt,
  dragCrop,
  keepRatio,
  ratioBox,
  fileKind,
  isVideo,
  isAudio,
  isTimed,
  trimFormats,
  fileWeight,
  zoomAt,
  zoomPercent,
} from "./view.ts";

function check(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}

check(actualScale(2) === 0.5, "actual");
check(actualScale(0) === 1, "bad dpr");

const wide = { w: 400, h: 200 };
const view = { w: 200, h: 200 };
check(fitScale(wide, view, 1) === 0.5, "contain");
check(fitScale({ w: 20, h: 10 }, view, 0.5) === 0.5, "no upscale past actual");
check(fitScale({ w: 0, h: 10 }, view, 1) === 1, "empty image");

const fitted = center(wide, view, 0.5);
check(fitted.x === 0 && fitted.y === 50 && fitted.scale === 0.5, "center");

const zoomed = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 50, 50);
check(zoomed.x === -50 && zoomed.y === -50 && zoomed.scale === 2, "zoom at point");

const small = clampPan({ scale: 1, x: 40, y: 40 }, { w: 10, h: 10 }, view);
check(small.x === 95 && small.y === 95, "center small");

const big = clampPan({ scale: 1, x: 20, y: -10 }, { w: 300, h: 300 }, view);
check(big.x === 0 && big.y === -10, "clamp left");

check(oriented({ w: 4, h: 2 }, 1).w === 2 && oriented({ w: 4, h: 2 }, 1).h === 4, "turn");
check(oriented({ w: 4, h: 2 }, 2).w === 4, "half turn");
check(oriented({ w: 4, h: 2 }, -1).h === 4, "negative turn");

check(scaleFloor(0.5) === 0.02, "floor");
check(scaleFloor(0.01) === 0.01, "fit below min");
check(nextScale(1, 0, 0.02, 32) === 1, "still");
check(nextScale(1, 100, 0.02, 32) < 1, "wheel out");
check(nextScale(1, -100, 0.02, 32) > 1, "wheel in");
check(zoomPercent(0.5, 0.5) === 100, "percent");
check(zoomPercent(1, 0.5) === 200, "double");
check(fileWeight(512) === "512 B", "bytes");
check(fileWeight(1536) === "1.5 KB", "kb");
check(fileWeight(10 * 1024) === "10 KB", "ten kb");
check(fileWeight(2.5 * 1024 * 1024) === "2.5 MB", "mb");
check(fileKind("foto.JPEG") === "JPG", "jpeg");
check(fileKind("foto.png") === "PNG", "png");
check(fileKind("sin-extension") === "", "no ext");
check(isVideo("clip.MP4") && isVideo("a.webm"), "video");
check(!isVideo("loop.gif") && !isVideo("foto.png"), "still");
check(isAudio("song.MP3") && !isAudio("clip.mp4") && isTimed("a.flac") && isTimed("b.mov") && !isTimed("c.png"), "audio");
check(trimFormats("a.mp4")[0] === "MP4" && trimFormats("a.mp4").includes("MP3"), "video formats");
check(!trimFormats("a.wav").includes("MP4") && trimFormats("a.opus")[0] === "OPUS", "audio formats");
check(clock(0) === "0:00" && clock(65) === "1:05" && clock(Number.NaN) === "0:00", "clock");
check(fineClock(65.54) === "1:05.5" && fineClock(59.96) === "1:00.0" && fineClock(3) === "0:03.0", "fine clock");
check(parseClock("1:05.5") === 65.5 && parseClock("65") === 65 && parseClock("1:02:03") === 3723, "parse clock");
check(parseClock("") === null && parseClock("1:x") === null && parseClock("-3") === null, "parse clock rejects");
check(parseClock(fineClock(169.26)) === 169.3, "clock round trip");
{
  const span = { start: 10, end: 20 };
  check(moveEdge(span, "start", 25, 60).start === 19.9, "start stops before end");
  check(moveEdge(span, "end", 5, 60).end === 10.1, "end stops after start");
  check(moveEdge(span, "start", -4, 60).start === 0, "start stays in the video");
  check(moveEdge(span, "end", 99, 60).end === 60, "end stays in the video");
  check(moveEdge(span, "end", 30, 60).start === 10, "moving end keeps start");
  check(timeAt(150, 100, 200, 60) === 15 && timeAt(0, 100, 200, 60) === 0 && timeAt(400, 100, 200, 60) === 60, "time at");
}
const photo = { w: 100, h: 80 };
const moved = dragCrop({ x: 10, y: 10, w: 20, h: 20 }, -40, 5, photo, "move");
check(moved.x === 0 && moved.y === 15 && moved.w === 20, "crop move");
const east = dragCrop({ x: 10, y: 10, w: 20, h: 20 }, 5, 0, photo, "e");
check(east.w === 25 && east.x === 10, "crop east");
const drawn = dragCrop({ x: 40, y: 30, w: 0, h: 0 }, -10, 8, photo, "new");
check(drawn.x === 30 && drawn.y === 30 && drawn.w === 10 && drawn.h === 8, "crop new");
const square = ratioBox({ w: 160, h: 90 }, 1);
check(square.w === square.h && square.w === 90 && square.x === 35, "ratio 1:1");
const framed = keepRatio({ x: 0, y: 0, w: 32, h: 10 }, { w: 160, h: 90 }, 16 / 9);
check(framed.w === 32 && framed.h === 18, "ratio 16:9");
