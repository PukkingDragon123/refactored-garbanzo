// Mangō: the lateral line. Threats off screen (and the wounded, with blood scent) show as marks at
// the edge of sight: a hard little chevron pointing at them, pulsing faster the closer they are.

import { G } from '../core';
import { W } from '../world';
import { has } from '../skills';
import { toScreen } from './overlay';

export function drawEdgeMarks() {
  if (!W.pl) return;
  const g = G.ctx, VW = G.r.VW, VH = G.r.VH;
  const marks = has('lateral') ? [...W.threats] : [];
  // blood scent: the wounded, from afar
  if (has('scent')) for (const t of W.targets) if (!t.dead && ((t.bleed ?? 0) > 0 || (t.boss && !t.shielded))) marks.push({ x: t.x, y: t.y, danger: 0, seen: true });
  for (const t of marks) {
    const [sx, sy] = toScreen(t.x, t.y);
    if (sx > 0 && sx < VW && sy > 0 && sy < VH) continue;
    const d = Math.hypot(t.x - W.pl.x, t.y - W.pl.y);
    if (d > 520) continue;
    const cx = VW / 2, cy = VH / 2, a = Math.atan2(sy - cy, sx - cx);
    const k = Math.min((VW / 2 - 12) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - 12) / Math.abs(Math.sin(a) || 1e-6));
    const x = Math.round(cx + Math.cos(a) * k), y = Math.round(cy + Math.sin(a) * k);
    const on = Math.floor(G.time * (4 + (520 - d) / 40)) % 2 === 0;
    g.fillStyle = t.seen ? (on ? '#ff6a4a' : '#a02a1a') : (on ? '#e8d8a0' : '#8a7a50');
    // a chevron of five pixels pointing at it
    const ux = Math.round(Math.cos(a)), uy = Math.round(Math.sin(a)), vx = -uy, vy = ux;
    for (let i = -2; i <= 2; i++) g.fillRect(x + vx * i - ux * Math.abs(i), y + vy * i - uy * Math.abs(i), 2, 2);
  }
}
