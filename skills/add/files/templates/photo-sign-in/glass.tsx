"use client";

import { useEffect, useRef } from "react";

const W = 1200, H = 1500;

/** Frame 0412: a ferry quay in the evening. Drawn once, in the order light would reach the film: sky, hills, water, quay. */
function develop(): HTMLCanvasElement {
  const photo = document.createElement("canvas");
  photo.width = W;
  photo.height = H;
  const c = photo.getContext("2d")!;
  let seed = 412;
  const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const shore = 860;

  const sky = c.createLinearGradient(0, 0, 0, shore);
  for (const [at, color] of [[0, "#4f4a86"], [0.35, "#8076b4"], [0.62, "#c39fc0"], [0.82, "#f0b9a4"], [1, "#fbdcae"]] as const) sky.addColorStop(at, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, W, shore);
  const sun = c.createRadialGradient(430, 700, 10, 430, 700, 420);
  sun.addColorStop(0, "rgba(255,246,214,.95)"); sun.addColorStop(0.1, "rgba(255,236,190,.8)"); sun.addColorStop(1, "rgba(255,220,170,0)");
  c.fillStyle = sun;
  c.fillRect(0, 200, W, shore - 200);
  // long thin clouds, lit from below
  for (let i = 0; i < 26; i++) {
    const y = 90 + i * 21 + dice() * 20, x = dice() * W, w = 160 + dice() * 460, h = 3 + dice() * 9;
    c.fillStyle = i > 13 ? `rgba(255,214,186,${0.16 + dice() * 0.24})` : `rgba(226,205,232,${0.1 + dice() * 0.16})`;
    c.beginPath();
    c.ellipse(x, y, w, h, -0.02, 0, Math.PI * 2);
    c.fill();
  }
  const hill = (base: number, rise: number, wave: number, shift: number, color: string, foot: string) => {
    const g = c.createLinearGradient(0, base - rise * 1.6, 0, shore);
    g.addColorStop(0, color); g.addColorStop(1, foot);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, shore);
    for (let x = 0; x <= W; x += 4) {
      const t = x / wave + shift;
      c.lineTo(x, base - rise * (0.55 * Math.sin(t) + 0.3 * Math.sin(t * 2.3 + 1.3) + 0.12 * Math.sin(t * 5.7 + 0.4) + 0.05 * Math.sin(t * 17 + shift) + 0.03 * Math.sin(t * 41)));
    }
    c.lineTo(W, shore);
    c.fill();
  };
  hill(640, 130, 210, 0.6, "#a08cbc", "#e3b3b4");
  hill(710, 120, 170, 3.9, "#7b6da6", "#b99ab4");
  hill(770, 95, 140, 1.7, "#584f87", "#8c78a2");
  hill(822, 46, 95, 5.1, "#38335f", "#4e4674");
  // a village at the foot of the hills, first lamps on
  for (let i = 0; i < 17; i++) {
    const x = 700 + i * 27 + dice() * 10, w = 15 + dice() * 12, h = 11 + dice() * 9, y = shore - 6 - dice() * 16;
    c.fillStyle = dice() > 0.5 ? "#e6d3d2" : "#6a4a68";
    c.fillRect(x, y - h, w, h);
    c.fillStyle = "#2b2749";
    c.beginPath(); c.moveTo(x - 2, y - h); c.lineTo(x + w / 2, y - h - 9); c.lineTo(x + w + 2, y - h); c.fill();
    if (dice() > 0.35) { c.fillStyle = "#ffd889"; c.fillRect(x + w / 2 - 2, y - h + 4, 4, 4); }
  }

  // the water gives everything back upside down, broken into strips
  for (let y = 0; y < H - shore; y += 3) {
    const deep = y / (H - shore), from = shore - 3 - y * 1.12;
    c.drawImage(photo, 0, Math.max(0, from), W, 3, Math.sin(y * 0.21 + Math.sin(y * 0.05) * 3) * (2 + deep * 20) - 24, shore + y, W + 48, 3);
  }
  const dark = c.createLinearGradient(0, shore, 0, H);
  dark.addColorStop(0, "rgba(58,49,99,.18)"); dark.addColorStop(1, "rgba(28,24,58,.62)");
  c.fillStyle = dark;
  c.fillRect(0, shore, W, H - shore);
  for (let i = 0; i < 420; i++) {
    const d = dice(), y = shore + 4 + d * d * (H - shore), close = (y - shore) / (H - shore), near = Math.abs(430 - dice() * W) < 190;
    c.fillStyle = near ? `rgba(255,226,178,${0.2 + dice() * 0.4})` : `rgba(214,190,226,${0.05 + dice() * 0.14})`;
    c.fillRect(near ? 430 + (dice() - 0.5) * (130 + close * 330) : dice() * W, y, 14 + close * 90 * dice(), 1.2 + close * 2.6);
  }

  // the quay, running out from the lower right
  const ink = "#1b1735";
  c.fillStyle = "#2a2449";
  c.beginPath(); c.moveTo(1200, 1290); c.lineTo(560, 1010); c.lineTo(520, 1010); c.lineTo(520, 1022); c.lineTo(860, 1500); c.lineTo(1200, 1500); c.fill();
  c.strokeStyle = "rgba(233,199,196,.32)";
  c.lineWidth = 2.5;
  for (let i = 0; i < 19; i++) {
    const t = (i / 19) ** 1.9, y = 1018 + t * 482;
    c.lineWidth = 1 + t * 5;
    c.beginPath(); c.moveTo(524 + t * 338, y); c.lineTo(570 + t * 800, y - t * 34); c.stroke();
  }
  c.strokeStyle = "rgba(255,214,170,.55)"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(520, 1010); c.lineTo(560, 1010); c.lineTo(1200, 1290); c.stroke();
  c.fillStyle = ink;
  for (const [x, y, w, h] of [[512, 978, 11, 84], [596, 994, 12, 34], [592, 1108, 18, 120], [742, 1050, 17, 50], [696, 1248, 27, 190], [946, 1130, 25, 82]] as const) { c.fillRect(x, y, w, h); c.beginPath(); c.ellipse(x + w / 2, y, w / 2, w / 5, 0, 0, 7); c.fill(); }
  // someone waiting, with a suitcase
  c.beginPath(); c.arc(668, 916, 13, 0, 7); c.fill();
  c.fillRect(650, 902, 36, 5); c.beginPath(); c.roundRect(657, 889, 22, 15, 4); c.fill();
  c.beginPath(); c.moveTo(656, 932); c.quadraticCurveTo(668, 924, 682, 932); c.lineTo(692, 1008); c.lineTo(684, 1010); c.lineTo(682, 1052); c.lineTo(672, 1052); c.lineTo(669, 1012); c.lineTo(664, 1050); c.lineTo(654, 1050); c.lineTo(653, 1010); c.lineTo(646, 1008); c.fill();
  c.beginPath(); c.roundRect(698, 1026, 44, 32, 3); c.fill();
  c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.arc(720, 1026, 8, Math.PI, 0); c.stroke();
  // the ferry, still far out
  c.fillStyle = "#e9dbe0"; c.beginPath(); c.moveTo(236, 884); c.lineTo(392, 884); c.lineTo(378, 906); c.lineTo(250, 906); c.fill();
  c.fillStyle = "#453b69"; c.fillRect(250, 895, 130, 11);
  c.fillStyle = "#f3e8e4"; c.fillRect(268, 866, 92, 18); c.fillRect(288, 852, 44, 14);
  c.fillStyle = "#b34f55"; c.fillRect(312, 832, 13, 20);
  c.fillStyle = "#ffd889"; for (let i = 0; i < 7; i++) c.fillRect(274 + i * 12, 871, 6, 6);
  c.fillStyle = "rgba(233,219,224,.28)"; c.fillRect(232, 908, 170, 5); c.fillRect(252, 920, 130, 4); c.fillRect(270, 934, 90, 3);

  // darker corners, then the grain of the film
  const edge = c.createRadialGradient(W / 2, H * 0.48, H * 0.32, W / 2, H * 0.5, H * 0.82);
  edge.addColorStop(0, "rgba(20,14,40,0)"); edge.addColorStop(1, "rgba(20,14,40,.5)");
  c.fillStyle = edge;
  c.fillRect(0, 0, W, H);
  const grain = document.createElement("canvas");
  grain.width = grain.height = 220;
  const g = grain.getContext("2d")!, dots = g.createImageData(220, 220);
  for (let i = 0; i < dots.data.length; i += 4) { const v = dice() * 255; dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = v; dots.data[i + 3] = 26; }
  g.putImageData(dots, 0, 0);
  c.fillStyle = c.createPattern(grain, "repeat")!;
  c.fillRect(0, 0, W, H);
  return photo;
}

/** The photo behind ribbed glass. Every rib is a lens that shows a wide slice of what is behind it; `clear` flattens them, 0 to 1. */
export function Glass({ clear, label }: { clear: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(clear);
  const wake = useRef<() => void>(() => {});
  target.current = clear;

  useEffect(() => {
    const el = ref.current!, c = el.getContext("2d")!;
    const photo = develop();
    // Out of focus: down to 40 by 50 pixels, then up again so that no single pixel shows.
    const blur = (from: HTMLCanvasElement, w: number, h: number) => {
      const to = Object.assign(document.createElement("canvas"), { width: w, height: h }), s = to.getContext("2d")!;
      s.imageSmoothingQuality = "high";
      s.drawImage(from, 0, 0, w, h);
      return to;
    };
    const soft = blur(blur(photo, 40, 50), 600, 750);
    let frost = 1 - target.current, frame = 0, last = 0;

    const draw = () => {
      const w = el.width, h = el.height, scale = Math.max(w / W, h / H), sw = w / scale, sh = h / scale;
      const sx = (W - sw) * 0.42, sy = (H - sh) * 0.62;
      c.globalAlpha = 1;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      if (frost < 0.004) { c.drawImage(photo, sx, sy, sw, sh, 0, 0, w, h); return; }
      const rib = Math.max(26, w / 24), wide = 1 + frost * 6.5;
      const pass = (from: HTMLCanvasElement, fx: number, fy: number) => {
        for (let x = 0; x < w; x++) {
          const n = Math.floor(x / rib), u = (x + 0.5) / rib - n - 0.5;
          const bent = (n + 0.5) * rib + (u + frost * 0.55 * u * u * u * 4) * rib * wide;
          // a strip of glass takes in as much of the photo as it bends towards you, so steep hills stay smooth
          const takes = Math.max(0.05 / fx, (1 / scale) * (1 + (wide - 1) * (1 + frost * 6.6 * u * u)));
          const at = Math.min(W - takes, Math.max(0, sx + bent / scale - takes / 2));
          c.drawImage(from, at * fx, sy * fy, takes * fx, sh * fy, x, 0, 1, h);
        }
      };
      pass(photo, 1, 1);
      c.globalAlpha = Math.min(0.94, frost * 1.1);
      pass(soft, 0.5, 0.5);
      // light along one side of each rib, shade along the other
      for (let x = 0; x < w; x += rib) {
        const g = c.createLinearGradient(x, 0, x + rib, 0);
        g.addColorStop(0, "rgba(255,255,255,.5)"); g.addColorStop(0.12, "rgba(255,255,255,.12)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(0.88, "rgba(24,16,52,.16)"); g.addColorStop(1, "rgba(24,16,52,.42)");
        c.globalAlpha = Math.min(1, frost * 1.3) * 0.8;
        c.fillStyle = g;
        c.fillRect(x, 0, rib, h);
      }
    };
    const step = (now: number) => {
      const by = Math.min(60, now - last || 16);
      last = now;
      const to = 1 - target.current;
      frost += (to - frost) * (1 - Math.exp(-by / 240));
      if (Math.abs(to - frost) < 0.003) { frost = to; frame = 0; } else frame = requestAnimationFrame(step);
      draw();
    };
    wake.current = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { frost = 1 - target.current; draw(); return; }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    };
    const watch = new ResizeObserver(([e]) => {
      const ratio = Math.min(1.5, devicePixelRatio);
      el.width = Math.round(e!.contentRect.width * ratio);
      el.height = Math.round(e!.contentRect.height * ratio);
      if (el.width && el.height) draw();
    });
    watch.observe(el);
    return () => { watch.disconnect(); cancelAnimationFrame(frame); wake.current = () => {}; };
  }, []);
  useEffect(() => wake.current(), [clear]);

  return <canvas ref={ref} className="glass" role="img" aria-label={label} />;
}
