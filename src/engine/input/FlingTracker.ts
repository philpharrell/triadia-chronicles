import type { Camera } from '../Camera';

interface Sample { time: number; x: number; y: number }

const WINDOW = 90;
const MAX_SPEED = 3200;
const MIN_SPEED = 60;

/** Misst das Tempo der letzten Zeigerbewegung und gibt es beim Loslassen als Schwung an die Kamera. */
export class FlingTracker {
  private readonly samples: Sample[] = [];

  clear(): void { this.samples.length = 0; }

  add(time: number, x: number, y: number): void {
    this.samples.push({ time, x, y });
    if (this.samples.length > 12) this.samples.shift();
  }

  release(now: number, camera: Camera): void {
    const recent = this.samples.filter((sample) => now - sample.time < WINDOW);
    const first = recent[0];
    const last = recent[recent.length - 1];
    this.clear();
    if (!first || !last || last.time - first.time < 8) return;
    const seconds = (last.time - first.time) / 1000;
    const vx = (last.x - first.x) / seconds;
    const vy = (last.y - first.y) / seconds;
    const speed = Math.hypot(vx, vy);
    if (speed < MIN_SPEED) return;
    const limit = Math.min(1, MAX_SPEED / speed);
    camera.fling(vx * limit, vy * limit);
  }
}
