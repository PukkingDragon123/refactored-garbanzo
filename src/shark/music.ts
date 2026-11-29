// Mangō: the two CC0 tracks (src/assets/trailer/CREDITS.md): "Town Theme RPG" (cynicmusic) under the
// title, "Next to You" (Joth) under the ending. The stages use the engine's own generated music.

import townTheme from '../assets/trailer/town-theme.mp3';
import nextToYou from '../assets/trailer/next-to-you.mp3';
import { audio } from '../core/audio';

const tracks: Record<string, HTMLAudioElement> = {};
let playing: HTMLAudioElement | null = null;
function track(id: 'town' | 'next') {
  return tracks[id] ??= Object.assign(new Audio(id === 'town' ? townTheme : nextToYou), { preload: 'auto', volume: 0, loop: true });
}
function fade(a: HTMLAudioElement, to: number, secs: number) {
  const from = a.volume, t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / (secs * 1000));
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step); else if (to === 0) a.pause();
  };
  requestAnimationFrame(step);
}
export function playTrack(id: 'town' | 'next', vol = 0.5) {
  const a = track(id);
  if (playing === a) return;
  stopTrack();
  playing = a;
  const v = vol * (audio.masterVolume > 0 ? 1 : 0);
  try { a.currentTime = 0; void a.play().catch(() => { /* needs a gesture */ }); } catch { /* */ }
  fade(a, v, 2);
}
export function stopTrack() {
  if (playing) fade(playing, 0, 1.5);
  playing = null;
}
