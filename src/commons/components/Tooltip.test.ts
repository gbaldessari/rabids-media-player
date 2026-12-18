import { place } from "./Tooltip.tsx";

function check(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

const below = place(rect(100, 100, 40, 20), 60, 24, 800, 600);
check(below.left === 90 && below.top === 126, "centered below");
check(place(rect(780, 100, 20, 20), 60, 24, 800, 600).left === 734, "kept inside the right edge");
check(place(rect(0, 100, 20, 20), 60, 24, 800, 600).left === 6, "kept inside the left edge");
check(place(rect(100, 570, 40, 20), 60, 24, 800, 600).top === 540, "flipped above at the bottom");
