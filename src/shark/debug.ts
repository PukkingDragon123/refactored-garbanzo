// Mangō: ?gallery=1 lays out the creatures' sprites (at 1x and 3x) for checking the art.

import { PixelBuffer } from '../art/pixel';
import { sharkSprites } from './shark';
import { critterSprites } from './prey';
import { eggCase } from './art/egg';
import { cv } from './ui/overlay';
import { SerpentPainter, makeSpine } from '../art/serpent';
import { KRAIT, MORAY, SERPENT } from './art/snakes';
import type { SerpentLook } from '../art/serpent';
function snake(look: SerpentLook, w: number, h: number, jaw = 0): PixelBuffer {
  const p = new SerpentPainter(look);
  const sp = look.length > 300 ? 3 : 1.5;
  const pts = makeSpine(w * 0.8, h / 2, 1, look.length, sp);
  pts.forEach((q, i) => { q[1] += Math.sin(i * sp / look.length * Math.PI * 3) * look.radius * 2.2; });
  const b = new PixelBuffer(w, h);
  const t0 = performance.now();
  p.paint(b, { pts, facing: 1, jaw, tongue: 0, legPhase: 0, legLift: 0, grounded: false, groundY: () => 1e9, flatten: 0 }, 0, 0, 0);
  console.log('paint', look.length, (performance.now() - t0).toFixed(1));
  return b;
}

export function gallery(which: string) {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 2400;
  c.style.cssText = 'position:absolute;left:0;top:0;image-rendering:pixelated;background:#1d4048';
  document.body.appendChild(c);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a5560'; g.fillRect(0, 0, 1280, 2400);
  let x = 10, y = 10, rowH = 0;
  const put = (b: PixelBuffer, k = 3) => {
    if (x + b.w * k > 1270) { x = 10; y += rowH + 10; rowH = 0; }
    g.drawImage(cv(b), x, y, b.w * k, b.h * k);
    x += b.w * k + 10; rowH = Math.max(rowH, b.h * k);
  };
  if (which === 'snakes') {
    put(snake(KRAIT, 170, 50), 3);
    put(snake(KRAIT, 170, 50, 1), 3);
    put(snake(MORAY, 240, 80, 0.8), 3);
    put(snake(SERPENT, 700, 200, 0.5), 1);
  }
  if (which === 'sharks' || which === '1') {
    const L = [26, 34, 48, 66, 70];
    for (let s = 0; s < 5; s++) put(sharkSprites('mango', s, L[s]).buf({ pitch: 0, phase: 1, gape: 0 }), s < 2 ? 4 : 3);
    for (let s = 0; s < 5; s++) put(sharkSprites('mango', s, L[s]).buf({ pitch: 0, phase: 2, gape: 2 }), 1);
    put(sharkSprites('sister', 0, 24).buf({ pitch: 0, phase: 1, gape: 0 }), 4);
    put(sharkSprites('sister', 3, 70).buf({ pitch: 0, phase: 1, gape: 0 }), 3);
    put(sharkSprites('mate', 3, 62).buf({ pitch: 0, phase: 1, gape: 0 }), 3);
    put(sharkSprites('mango', 3, 66).buf({ pitch: 2, phase: 3, gape: 0 }), 3);
    put(sharkSprites('mango', 3, 66).buf({ pitch: -3, phase: 3, gape: 2 }), 3);
    put(sharkSprites('mango', 3, 66).buf({ pitch: 0, phase: 3, gape: 0, turn: 1 }), 3);
    put(critterSprites('shrimp', 9).buf({ pitch: 0, phase: 1, gape: 0 }), 5);
    put(critterSprites('crab', 16).buf({ pitch: 0, phase: 1, gape: 0 }), 5);
    put(critterSprites('crab', 16).buf({ pitch: 0, phase: 1, gape: 2 }), 5);
    put(critterSprites('crayfish', 30).buf({ pitch: 0, phase: 1, gape: 0 }), 4);
    put(critterSprites('orca', 170).buf({ pitch: 0, phase: 1, gape: 0 }), 2);
    put(eggCase(34, 16).buf, 5);
    put(eggCase(34, 16, true).buf, 5);
  }
}
