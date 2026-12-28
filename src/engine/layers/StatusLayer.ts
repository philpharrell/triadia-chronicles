import type { BuildingState } from '../../core/contracts';
import { STATURE } from '../../assets/figures/bodies';
import type { StatusKind } from '../../assets/symbols';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import { topOf } from './buildingArt';
import type { Frame, Layers } from './scene';
import { fogAlpha } from './scene';

/** Höhe des Schilds auf dem Bildschirm bleibt gleich, nur ganz nah wächst es leicht mit. */
const sizeAt = (zoom: number): number => Math.max(0.95 / zoom, 0.62);

/** Darunter droht der Einsturz. */
const RUINOUS = 0.3;

/** Genau ein Hinweis je Gebäude: Überfall vor Pause vor dem größten Hindernis. */
export function statusOf({ status, issue, paused, construction, hp, maxHp }: BuildingState): StatusKind | null {
  if (issue === 'raided') return issue;
  if (construction >= 1 && hp < maxHp * RUINOUS) return 'decay';
  if (paused || status === 'paused') return 'paused';
  return issue;
}

/** Kleine Pergamentschilder über Gebäuden, die Aufmerksamkeit brauchen. */
export class StatusLayer {
  private readonly pool: SpritePool;

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.overlay);
  }

  update(frame: Frame): void {
    const { state: { cities, map }, view, store, fog, time } = frame;
    this.pool.begin();
    const scale = sizeAt(view.zoom);
    for (const { buildings } of cities) for (const building of buildings) {
      const kind = statusOf(building);
      if (!kind) continue;
      const centerX = building.x + building.size / 2;
      const centerY = building.y + building.size / 2;
      const alpha = fogAlpha(Math.max(fog.level(centerX, centerY), fog.level(building.door.x, building.door.y)));
      const art = store.get(`status/${kind}`);
      if (!art || alpha < 0.01) continue;
      const top = topOf(store, building) ?? building.size * 40;
      const lively = kind === 'raided' ? 2.4 : 1;
      const bob = Math.sin(time * 2.1 * lively + building.id) * 1.6 * lively * scale;
      forEachImage(map, centerX, centerY, view, 320, (x, y) => {
        const icon = this.pool.frame(art, 0, x, y - top - 3 * scale - Math.abs(bob), scale, 0);
        if (icon) icon.alpha = alpha;
      });
    }
    this.thefts(frame, scale);
    this.pool.end();
  }

  /** Kleines Zeichen über Kriminellen bei der Tat, nur wo man sie sieht. */
  private thefts({ state, view, store, fog, time }: Frame, scale: number): void {
    for (const { id, nation, x: tileX, y: tileY, activity } of state.criminals) {
      if ((activity !== 'steal' && activity !== 'vandalize') || !fog.isVisible(tileX, tileY)) continue;
      const art = store.get('status/theft');
      if (!art) return;
      forEachImage(state.map, tileX, tileY, view, 80, (x, y) => {
        this.pool.frame(art, 0, x, y - STATURE[nation].top - 4 - Math.abs(Math.sin(time * 4 + id)) * 2 * scale, scale * 0.66, 0);
      });
    }
  }
}
