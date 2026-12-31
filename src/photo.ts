export const initial = {
  corners: [0, 0, 100, 0, 100, 100, 0, 100],
  angle: 0,
  light: 0,
  contrast: 0,
  sharp: 0,
  threshold: 0,
  invert: false,
};
export type Adjust = typeof initial;
// Project the unit square onto the four selected source corners.
export function warp(image: ImageData, p: Adjust) {
  const { width: w, height: h, data: input } = image;
  const { W, H, pad, map } = geometry(w, h, p);
  const out = new ImageData(W + 2 * pad, H + 2 * pad);
  out.data.fill(255);
  function gray(i: number) {
    return input[i] * 0.299 + input[i + 1] * 0.587 + input[i + 2] * 0.114;
  }
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const pt = map(i, j);
      const x = Math.floor(pt.x),
        y = Math.floor(pt.y);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const idx = (y * w + x) * 4,
        k = ((j + pad) * out.width + i + pad) * 4;
      let a = gray(idx);
      if (p.sharp && x && x < w - 1 && y && y < h - 1)
        a +=
          ((a -
            (gray(idx - 4) +
              gray(idx + 4) +
              gray(idx - 4 * w) +
              gray(idx + 4 * w)) /
              4) *
            p.sharp) /
          20;
      a = (a - 128) * (1 + p.contrast / 100) + 128 + p.light;
      if (p.threshold) a = a > p.threshold ? 255 : 0;
      out.data[k] = out.data[k + 1] = out.data[k + 2] = p.invert ? 255 - a : a;
    }
  return out;
}

export function geometry(w: number, h: number, p: Adjust) {
  const a = p.corners;
  for (let k = 0; k < 8; k += 2) {
    const b = (k + 2) % 8,
      c = (k + 4) % 8;
    if (
      (a[b] - a[k]) * (a[c + 1] - a[b + 1]) -
        (a[b + 1] - a[k + 1]) * (a[c] - a[b]) <=
      0
    )
      throw Error();
  }
  const [x0, y0, x1, y1, x2, y2, x3, y3] = p.corners.map(
    (n, i) => (n * (i % 2 ? h : w)) / 100,
  );
  const dx = x0 - x1 + x2 - x3,
    dy = y0 - y1 + y2 - y3;
  const det = (x1 - x2) * (y3 - y2) - (x3 - x2) * (y1 - y2);
  if (!det) throw Error();
  const g = (dx * (y3 - y2) - dy * (x3 - x2)) / det,
    b = ((x1 - x2) * dy - (y1 - y2) * dx) / det;
  const width = Math.hypot(x1 - x0, y1 - y0),
    height = Math.hypot(x3 - x0, y3 - y0);
  const scale = Math.min(1.8, 1600 / Math.max(width, height));
  const W = Math.round(width * scale),
    H = Math.round(height * scale),
    pad = 48;
  if (W < 12 || H < 12) throw Error();

  const angle = (p.angle * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);

  function map(i: number, j: number) {
    const u = ((i - W / 2) * c + (j - H / 2) * s) / W + 0.5,
      v = ((j - H / 2) * c - (i - W / 2) * s) / H + 0.5,
      z = g * u + b * v + 1;
    const x = ((x1 - x0 + g * x1) * u + (x3 - x0 + b * x3) * v + x0) / z,
      y = ((y1 - y0 + g * y1) * u + (y3 - y0 + b * y3) * v + y0) / z;

    return { x, y };
  }
  return { W, H, pad, map };
}
export function project(
  w: number,
  h: number,
  p: Adjust,
  r: { x: number; y: number; w: number; h: number },
) {
  const { W, H, pad, map } = geometry(w, h, p);
  const pts = [r.x, r.x + r.w].flatMap((x) =>
    [r.y, r.y + r.h].map((y) =>
      map(x * (W + 2 * pad) - pad, y * (H + 2 * pad) - pad),
    ),
  );
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const xs = pts.map((a) => clamp(a.x / w)),
    ys = pts.map((a) => clamp(a.y / h));
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
